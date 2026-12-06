import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Flag,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { BottomPanels } from './components/BottomPanels';
import { PostRunModal } from './components/PostRunModal';
import { RaceHud } from './components/RaceHud';
import { SledViewport } from './components/SledViewport';
import {
  SLED_SKINS,
  TRACK_CONFIGS,
  buildClubGhosts,
  createDefaultProfile,
  getTodaySeed,
  getUpgradeCost,
} from './data/gameData';
import {
  ActiveTab,
  GamePhase,
  GhostRun,
  LiveTelemetry,
  PlayerProfile,
  RunSummary,
  SledSkinId,
  TrackModeId,
  UpgradeLevels,
} from './types/game';
import { soundEngine } from './utils/sound';
import {
  decodeChallengeToken,
  getTelegramUserIdentity,
  hapticImpact,
  hapticNotify,
  hapticSelection,
  initTelegramApp,
} from './utils/telegram';

const STORAGE_KEY = 'ice_chute_tg_profile_v1';

function buildInitialTelemetry(trackId: TrackModeId): LiveTelemetry {
  return {
    speedKmh: 0,
    distance: 0,
    totalDistance: TRACK_CONFIGS[trackId].length,
    elapsedTime: 0,
    nitroCharge: 45,
    nitroActive: false,
    onIceRut: false,
    inSlipstream: false,
    slipstreamTargetName: null,
    airborne: false,
    tricksDone: 0,
    overtakes: 0,
    frostEarned: 0,
    crystalsEarned: 0,
    comboCount: 1,
    countdown: 3,
    bannerEvent: null,
    rankPosition: 1,
    totalRacers: 4,
    gapMeters: 0,
  };
}

export default function App() {
  const trackSeed = useMemo(() => getTodaySeed(), []);
  const identity = useMemo(() => getTelegramUserIdentity(), []);

  const [challengedGhost, setChallengedGhost] = useState<GhostRun | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('challenge');
    return token ? decodeChallengeToken(token) : null;
  });

  const [profile, setProfile] = useState<PlayerProfile>(() => {
    const defaults = createDefaultProfile(identity);
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as PlayerProfile;
        return {
          ...defaults,
          ...parsed,
          bestTimes: {
            ...defaults.bestTimes,
            ...(parsed.bestTimes || {}),
          },
          selectedTrack: challengedGhost?.trackId || parsed.selectedTrack || 'glacier',
          name: identity.isTelegram ? identity.name : parsed.name || identity.name,
          handle: identity.isTelegram ? identity.handle : parsed.handle || identity.handle,
        };
      }
    } catch {
      // Fallback to fresh profile
    }
    return {
      ...defaults,
      selectedTrack: challengedGhost?.trackId || 'glacier',
    };
  });

  const [phase, setPhase] = useState<GamePhase>('menu');
  const [runKey, setRunKey] = useState(1);
  const [activeTab, setActiveTab] = useState<ActiveTab>('race');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [telemetry, setTelemetry] = useState<LiveTelemetry>(() =>
    buildInitialTelemetry(profile.selectedTrack)
  );
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const triggerActionRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    initTelegramApp();
    soundEngine.setMuted(profile.muted);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore quota errors
    }
  }, [profile]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const activeGhosts = useMemo(() => {
    const club = buildClubGhosts(trackSeed, profile.selectedTrack);
    const list: GhostRun[] = [];
    if (challengedGhost && (!challengedGhost.trackId || challengedGhost.trackId === profile.selectedTrack)) {
      list.push(challengedGhost);
    } else if (
      profile.bestGhost &&
      profile.bestGhost.seed === trackSeed &&
      (profile.bestGhost.trackId || 'glacier') === profile.selectedTrack
    ) {
      list.push({ ...profile.bestGhost, racerName: 'Твой рекорд' });
    }
    list.push(...club);
    return list.slice(0, 4);
  }, [trackSeed, profile.selectedTrack, challengedGhost, profile.bestGhost]);

  const handleSelectTrack = useCallback((trackId: TrackModeId) => {
    soundEngine.unlock();
    soundEngine.playClick();
    hapticSelection();
    setProfile((prev) => ({ ...prev, selectedTrack: trackId }));
  }, []);

  const handleStartRace = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
    hapticImpact('medium');
    setSummary(null);
    setTelemetry(buildInitialTelemetry(profile.selectedTrack));
    setRunKey((k) => k + 1);
    setPhase('racing');
  }, [profile.selectedTrack]);

  const handleAbortRace = useCallback(() => {
    soundEngine.playClick();
    setPhase('menu');
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    setProfile((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      return { ...prev, muted: nextMuted };
    });
  }, []);

  const handleFinishRace = useCallback((runSummary: RunSummary) => {
    setSummary(runSummary);
    setPhase('finished');

    setProfile((prev) => {
      const updatedQuests = prev.quests.map((q) => {
        if (q.type === 'ice_meters') {
          return { ...q, progress: q.progress + runSummary.iceRutMeters };
        }
        if (q.type === 'tricks') {
          return { ...q, progress: q.progress + runSummary.tricksDone };
        }
        if (q.type === 'overtakes') {
          return { ...q, progress: q.progress + runSummary.overtakes };
        }
        return q;
      });

      const prevTrackBest = prev.bestTimes?.[runSummary.trackId] ?? null;
      const nextTrackBest =
        prevTrackBest === null || runSummary.finishTime < prevTrackBest
          ? runSummary.finishTime
          : prevTrackBest;

      const isGlobalOrGlacierBest =
        runSummary.trackId === 'glacier' &&
        (prev.bestTime === null || runSummary.finishTime < prev.bestTime);

      return {
        ...prev,
        frostBalance: prev.frostBalance + runSummary.frostTotal,
        crystalsBalance: prev.crystalsBalance + runSummary.crystalsEarned,
        bestTime: isGlobalOrGlacierBest ? runSummary.finishTime : prev.bestTime,
        bestTimes: {
          ...prev.bestTimes,
          [runSummary.trackId]: nextTrackBest,
        },
        bestGhost: runSummary.isNewBest ? runSummary.recordedGhost : prev.bestGhost,
        totalRuns: prev.totalRuns + 1,
        ticketsLeft: Math.max(0, prev.ticketsLeft - 1),
        quests: updatedQuests,
      };
    });
  }, []);

  const handleSelectSkin = useCallback((skinId: SledSkinId) => {
    soundEngine.unlock();
    soundEngine.playClick();
    hapticSelection();
    setProfile((prev) => ({ ...prev, selectedSkin: skinId }));
  }, []);

  const handleBuySkin = useCallback(
    (skinId: SledSkinId) => {
      soundEngine.unlock();
      const skin = SLED_SKINS[skinId];
      setProfile((prev) => {
        if (prev.unlockedSkins.includes(skinId) || prev.frostBalance < skin.priceFrost) {
          return prev;
        }
        soundEngine.playCoin();
        hapticNotify('success');
        showToast(`Куплены сани «${skin.name}»`);
        return {
          ...prev,
          frostBalance: prev.frostBalance - skin.priceFrost,
          unlockedSkins: [...prev.unlockedSkins, skinId],
          selectedSkin: skinId,
        };
      });
    },
    [showToast]
  );

  const handleUpgrade = useCallback(
    (stat: keyof UpgradeLevels) => {
      soundEngine.unlock();
      setProfile((prev) => {
        const curLvl = prev.upgrades[stat];
        const cost = getUpgradeCost(curLvl);
        if (curLvl >= 5 || prev.frostBalance < cost) return prev;
        soundEngine.playCrystal();
        hapticNotify('success');
        showToast(`Улучшено до уровня ${curLvl + 1}`);
        return {
          ...prev,
          frostBalance: prev.frostBalance - cost,
          upgrades: {
            ...prev.upgrades,
            [stat]: curLvl + 1,
          },
        };
      });
    },
    [showToast]
  );

  const handleClaimQuest = useCallback(
    (questId: string) => {
      soundEngine.unlock();
      setProfile((prev) => {
        const target = prev.quests.find((q) => q.id === questId);
        if (!target || target.claimed || target.progress < target.target) return prev;
        soundEngine.playFinish();
        hapticNotify('success');
        showToast(`+${target.rewardFrost} FROST и +${target.rewardCrystals} крист.`);
        return {
          ...prev,
          frostBalance: prev.frostBalance + target.rewardFrost,
          crystalsBalance: prev.crystalsBalance + target.rewardCrystals,
          quests: prev.quests.map((q) => (q.id === questId ? { ...q, claimed: true } : q)),
        };
      });
    },
    [showToast]
  );

  const handleBuyStarsPack = useCallback(
    (packId: 'pass' | 'frost_box' | 'tickets') => {
      soundEngine.unlock();
      soundEngine.playFinish();
      hapticNotify('success');

      setProfile((prev) => {
        if (packId === 'pass') {
          showToast('Stars Pass активирован: ×1.5 к доходу FROST');
          return { ...prev, starsPassActive: true, ticketsLeft: prev.ticketsLeft + 10 };
        }
        if (packId === 'frost_box') {
          showToast('+1 000 FROST и +10 кристаллов зачислены');
          return {
            ...prev,
            frostBalance: prev.frostBalance + 1000,
            crystalsBalance: prev.crystalsBalance + 10,
          };
        }
        showToast('+10 билетов Лиги добавлены');
        return { ...prev, ticketsLeft: prev.ticketsLeft + 10 };
      });
    },
    [showToast]
  );

  const handleShareAction = useCallback(() => {
    setProfile((prev) => ({
      ...prev,
      quests: prev.quests.map((q) =>
        q.type === 'share' ? { ...q, progress: Math.max(q.progress, 1) } : q
      ),
    }));
  }, []);

  const handleSimulateInviteFriend = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playOvertake();
    hapticNotify('success');
    const names = ['Влад Буран', 'Соня Сноу', 'Игорь Лёд', 'Лена Трасса', 'Ник Фрост'];
    setProfile((prev) => {
      const nextIdx = prev.squad.length;
      const pick = names[nextIdx % names.length];
      showToast(`${pick} присоединился к упряжке (+10% FROST)`);
      return {
        ...prev,
        frostBalance: prev.frostBalance + 100,
        ticketsLeft: prev.ticketsLeft + 1,
        squad: [
          ...prev.squad,
          {
            id: `sq_${Date.now()}`,
            name: pick,
            handle: `@rider_${nextIdx + 10}`,
            bestTime: Number((39.5 + (nextIdx % 4) * 1.4).toFixed(2)),
            earnedForYou: 100,
            joinedToday: true,
          },
        ],
      };
    });
  }, [showToast]);

  const handleClearChallenge = useCallback(() => {
    setChallengedGhost(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('challenge');
    window.history.replaceState({}, '', url.toString());
  }, []);

  const navTabs: Array<{ id: ActiveTab; label: string; icon: typeof Flag }> = [
    { id: 'race', label: 'Спуск', icon: Flag },
    { id: 'garage', label: 'Гараж', icon: Wrench },
    { id: 'league', label: 'Лига', icon: Trophy },
    { id: 'squad', label: 'Упряжка', icon: Users },
  ];

  const currentTrackBest = profile.bestTimes?.[profile.selectedTrack] ?? null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950 select-none">
      <SledViewport
        phase={phase}
        runKey={runKey}
        trackSeed={trackSeed}
        trackId={profile.selectedTrack}
        skinId={profile.selectedSkin}
        upgrades={profile.upgrades}
        ghosts={activeGhosts}
        playerName={profile.name}
        playerHandle={profile.handle}
        playerId={profile.id}
        previousBest={currentTrackBest}
        squadCount={profile.squad.length}
        starsPassActive={profile.starsPassActive}
        triggerActionRef={triggerActionRef}
        onTelemetry={setTelemetry}
        onFinish={handleFinishRace}
      />

      {toast && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-40 rounded-xl bg-slate-950/92 border border-sky-400/40 px-4 py-2 text-xs font-semibold text-white shadow-xl whitespace-nowrap">
          {toast}
        </div>
      )}

      {phase === 'menu' && (
        <>
          <header className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between gap-4 px-4 sm:px-6 py-3 bg-slate-950/85 border-b border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-display text-base sm:text-lg font-extrabold text-white tracking-tight whitespace-nowrap shrink-0">
                Ледяной Желоб
              </span>
              <span className="hidden sm:inline text-xs text-slate-400 truncate">
                {profile.name} · {profile.handle}
              </span>
            </div>

            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <div className="flex items-center gap-2.5 text-xs font-mono-num">
                <span className="font-bold text-amber-400 whitespace-nowrap">
                  {profile.frostBalance} FROST
                </span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="font-bold text-sky-300 whitespace-nowrap">
                  {profile.crystalsBalance} крист.
                </span>
                {currentTrackBest !== null && (
                  <>
                    <span className="hidden md:inline text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="hidden md:inline text-slate-200 whitespace-nowrap">
                      Рекорд {currentTrackBest.toFixed(2)}с
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={profile.muted ? 'Включить звук' : 'Выключить звук'}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-slate-900 border border-white/10 text-slate-200 hover:bg-slate-800 shrink-0"
              >
                {profile.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </header>

          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-24px)] max-w-[920px] flex flex-col items-center">
            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="mb-1.5 min-h-[32px] px-3.5 py-1 rounded-t-xl bg-slate-950/90 border border-b-0 border-white/10 text-[11px] font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 whitespace-nowrap"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  Открыть панель
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  Скрыть панель
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div className="w-full rounded-2xl bg-slate-950/92 border border-white/12 p-4 sm:p-5 shadow-2xl">
                <BottomPanels
                  activeTab={activeTab}
                  profile={profile}
                  challengedGhost={challengedGhost}
                  onStartRace={handleStartRace}
                  onSelectTrack={handleSelectTrack}
                  onClearChallenge={handleClearChallenge}
                  onSelectSkin={handleSelectSkin}
                  onBuySkin={handleBuySkin}
                  onUpgrade={handleUpgrade}
                  onClaimQuest={handleClaimQuest}
                  onBuyStarsPack={handleBuyStarsPack}
                  onSimulateInviteFriend={handleSimulateInviteFriend}
                  onShareAction={handleShareAction}
                />

                <nav
                  aria-label="Основные разделы"
                  className="mt-4 pt-3 border-t border-white/10 grid grid-cols-4 gap-1.5"
                >
                  {navTabs.map((t) => {
                    const Icon = t.icon;
                    const active = activeTab === t.id;
                    const unclaimedQuests =
                      t.id === 'league'
                        ? profile.quests.filter((q) => !q.claimed && q.progress >= q.target).length
                        : 0;

                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playClick();
                          hapticSelection();
                          setActiveTab(t.id);
                        }}
                        className={`min-h-[44px] px-2 py-2 rounded-xl flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-sky-400 text-slate-950'
                            : 'bg-slate-900/70 text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{t.label}</span>
                        {unclaimedQuests > 0 && (
                          <span
                            className={`font-mono-num text-[11px] font-bold ${
                              active ? 'text-slate-900' : 'text-amber-400'
                            }`}
                          >
                            +{unclaimedQuests}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>
            )}
          </div>
        </>
      )}

      {phase === 'racing' && (
        <RaceHud
          telemetry={telemetry}
          muted={profile.muted}
          onToggleMute={handleToggleMute}
          onTriggerAction={() => triggerActionRef.current?.()}
          onAbortRace={handleAbortRace}
        />
      )}

      {phase === 'finished' && summary && (
        <PostRunModal
          summary={summary}
          onRaceAgain={handleStartRace}
          onCloseToMenu={() => setPhase('menu')}
          onShareSuccess={handleShareAction}
        />
      )}
    </div>
  );
}
