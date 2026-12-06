import React, { useState } from 'react';
import {
  Check,
  Copy,
  Gift,
  Lock,
  Share2,
  ShieldCheck,
  Star,
  Trophy,
  UserPlus,
  Wrench,
  Zap,
} from 'lucide-react';
import { SLED_SKINS, TRACK_CONFIGS, buildDailyLeaderboard, getUpgradeCost } from '../data/gameData';
import {
  ActiveTab,
  GhostRun,
  PlayerProfile,
  SledSkinId,
  TrackModeId,
  UpgradeLevels,
} from '../types/game';
import { buildChallengeShareUrl, buildInviteUrl, shareViaTelegram } from '../utils/telegram';

interface BottomPanelsProps {
  activeTab: ActiveTab;
  profile: PlayerProfile;
  challengedGhost: GhostRun | null;
  onStartRace: () => void;
  onSelectTrack: (trackId: TrackModeId) => void;
  onClearChallenge: () => void;
  onSelectSkin: (skinId: SledSkinId) => void;
  onBuySkin: (skinId: SledSkinId) => void;
  onUpgrade: (stat: keyof UpgradeLevels) => void;
  onClaimQuest: (questId: string) => void;
  onBuyStarsPack: (packId: 'pass' | 'frost_box' | 'tickets') => void;
  onSimulateInviteFriend: () => void;
  onShareAction: () => void;
}

export const BottomPanels: React.FC<BottomPanelsProps> = ({
  activeTab,
  profile,
  challengedGhost,
  onStartRace,
  onSelectTrack,
  onClearChallenge,
  onSelectSkin,
  onBuySkin,
  onUpgrade,
  onClaimQuest,
  onBuyStarsPack,
  onSimulateInviteFriend,
  onShareAction,
}) => {
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [leagueSubTab, setLeagueSubTab] = useState<'leaders' | 'quests' | 'shop'>('leaders');

  if (activeTab === 'race') {
    const activeTrack = TRACK_CONFIGS[profile.selectedTrack];
    const trackBest = profile.bestTimes?.[profile.selectedTrack] ?? null;

    return (
      <div className="space-y-3.5">
        {challengedGhost && (
          <div className="rounded-xl bg-orange-500/15 border border-orange-400/35 px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-orange-300">
                Прямой вызов из Telegram
              </div>
              <div className="text-sm font-semibold text-white truncate">
                {challengedGhost.racerName} · {challengedGhost.finishTime.toFixed(2)}с
              </div>
            </div>
            <button
              type="button"
              onClick={onClearChallenge}
              className="min-h-[36px] px-3 rounded-lg bg-slate-900 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0"
            >
              Сбросить
            </button>
          </div>
        )}

        {/* 3 Alpine Slopes Selector */}
        <div className="grid grid-cols-3 gap-2">
          {(Object.values(TRACK_CONFIGS)).map((t) => {
            const selected = profile.selectedTrack === t.id;
            const rec = profile.bestTimes?.[t.id];
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTrack(t.id)}
                className={`text-left rounded-xl p-2.5 sm:p-3 border transition-colors ${
                  selected
                    ? 'bg-sky-400/15 border-sky-400 text-white'
                    : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="text-xs sm:text-sm font-bold truncate">{t.name}</div>
                <div className="text-[11px] text-amber-400 font-mono-num mt-0.5 truncate">
                  ×{t.frostMultiplier.toFixed(2)} FROST
                </div>
                <div className="text-[11px] text-slate-400 font-mono-num mt-0.5 truncate">
                  {rec !== null && rec !== undefined ? `${rec.toFixed(2)}с` : `${t.length} м`}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight">
              {activeTrack.name}
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-300">
              {activeTrack.subtitle}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>{activeTrack.length} м</span>
              <span aria-hidden="true">·</span>
              <span>{activeTrack.difficultyLabel}</span>
              {trackBest !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-300 font-mono-num">Рекорд {trackBest.toFixed(2)}с</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>Упряжка +{profile.squad.length * 10}%</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartRace}
            className="min-h-[52px] px-8 py-3 rounded-xl bg-sky-400 hover:bg-sky-300 active:scale-[0.98] text-slate-950 font-display font-extrabold text-base transition-transform whitespace-nowrap shrink-0 shadow-lg"
          >
            {challengedGhost ? 'Принять вызов' : 'Начать спуск'}
          </button>
        </div>
      </div>
    );
  }

  if (activeTab === 'garage') {
    const upgradeRows: Array<{
      key: keyof UpgradeLevels;
      title: string;
      desc: string;
    }> = [
      { key: 'runners', title: 'Стальные полозья', desc: 'Макс. скорость на ледяной колее' },
      { key: 'edges', title: 'Канты карвинга', desc: 'Точность входа в крутые виражи' },
      { key: 'booster', title: 'Термо-бустер', desc: 'Длительность и мощь нитро' },
    ];

    return (
      <div className="space-y-5 max-h-[54vh] overflow-y-auto sheet-scroll pr-1">
        {/* Upgrades */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Wrench className="w-4 h-4 text-sky-400" />
              Тюнинг саней
            </h3>
            <span className="text-xs font-mono-num text-amber-400 font-semibold">
              {profile.frostBalance} FROST
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {upgradeRows.map((u) => {
              const lvl = profile.upgrades[u.key];
              const isMax = lvl >= 5;
              const cost = getUpgradeCost(lvl);
              const canAfford = profile.frostBalance >= cost;

              return (
                <div
                  key={u.key}
                  className="rounded-xl bg-slate-900/90 border border-white/10 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{u.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{u.desc}</div>
                    <div className="mt-2 flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((step) => (
                        <span
                          key={step}
                          className={`h-1.5 w-4 rounded-sm ${
                            step <= lvl ? 'bg-sky-400' : 'bg-slate-700'
                          }`}
                        />
                      ))}
                      <span className="ml-1.5 text-[11px] font-mono-num text-slate-300">
                        Ур. {lvl}/5
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isMax || !canAfford}
                    onClick={() => onUpgrade(u.key)}
                    className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-bold font-mono-num whitespace-nowrap shrink-0 transition-colors ${
                      isMax
                        ? 'bg-slate-800 text-slate-500'
                        : canAfford
                          ? 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                          : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {isMax ? 'МАКС' : `${cost} F`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3D Skins */}
        <div>
          <h3 className="font-display text-lg font-bold text-white mb-2.5">
            Модели саней (предпросмотр в 3D)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {Object.values(SLED_SKINS).map((skin) => {
              const unlocked = profile.unlockedSkins.includes(skin.id);
              const selected = profile.selectedSkin === skin.id;
              const canBuy = profile.frostBalance >= skin.priceFrost;

              return (
                <div
                  key={skin.id}
                  className={`rounded-xl p-3 border flex flex-col justify-between gap-2.5 ${
                    selected
                      ? 'bg-sky-950/60 border-sky-400'
                      : 'bg-slate-900/90 border-white/10'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white truncate">{skin.name}</span>
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/20"
                        style={{ backgroundColor: `#${skin.hullColor.toString(16).padStart(6, '0')}` }}
                      />
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{skin.subtitle}</p>
                    <p className="text-xs font-semibold text-sky-300 mt-1.5">{skin.bonusLabel}</p>
                  </div>

                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onSelectSkin(skin.id)}
                      className={`min-h-[38px] w-full rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                        selected
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-white hover:bg-slate-700'
                      }`}
                    >
                      {selected ? 'Выбраны' : 'Надеть'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => onBuySkin(skin.id)}
                      className={`min-h-[38px] w-full rounded-lg text-xs font-bold font-mono-num flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        canBuy
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      {skin.priceFrost} FROST
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'league') {
    const leaderboard = buildDailyLeaderboard(profile);

    return (
      <div className="space-y-4 max-h-[54vh] overflow-y-auto sheet-scroll pr-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              Лига дня · Фонд 3 400 FROST и 85 ★
            </h3>
            <p className="text-xs text-slate-400">
              Выплаты каждый день в 21:00 МСК · Топ-3 получают Telegram Stars
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => setLeagueSubTab('leaders')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                leagueSubTab === 'leaders' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Таблица
            </button>
            <button
              type="button"
              onClick={() => setLeagueSubTab('quests')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                leagueSubTab === 'quests' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Контракты
            </button>
            <button
              type="button"
              onClick={() => setLeagueSubTab('shop')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                leagueSubTab === 'shop' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Stars Магазин
            </button>
          </div>
        </div>

        {leagueSubTab === 'leaders' && (
          <div className="divide-y divide-white/10 rounded-xl bg-slate-900/90 border border-white/10 overflow-hidden">
            {leaderboard.map((entry, idx) => (
              <div
                key={entry.id}
                className={`flex items-center justify-between gap-3 px-4 py-2.5 ${
                  entry.isPlayer ? 'bg-sky-500/15' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`font-mono-num text-sm font-bold w-6 text-center ${
                      idx === 0
                        ? 'text-amber-400'
                        : idx === 1
                          ? 'text-slate-200'
                          : idx === 2
                            ? 'text-orange-400'
                            : 'text-slate-500'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {entry.name} {entry.isPlayer ? '(Вы)' : ''}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {entry.handle} · {SLED_SKINS[entry.skinId].name}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono-num text-sm font-bold text-white">
                    {entry.bestTime.toFixed(2)}с
                  </div>
                  <div className="text-[11px] font-mono-num text-amber-400">{entry.prizeHint}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {leagueSubTab === 'quests' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {profile.quests.map((q) => {
              const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
              const ready = q.progress >= q.target && !q.claimed;

              return (
                <div
                  key={q.id}
                  className="rounded-xl bg-slate-900/90 border border-white/10 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-white">{q.title}</div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-400 font-mono-num">
                      <span>
                        {Math.min(q.progress, q.target)} / {q.target}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-400">+{q.rewardFrost} FROST</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-sky-400">+{q.rewardCrystals} крист.</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-sky-400" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => onClaimQuest(q.id)}
                    className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                      q.claimed
                        ? 'bg-slate-800 text-slate-500'
                        : ready
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                          : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {q.claimed ? 'Забрано' : ready ? 'Забрать' : `${pct}%`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {leagueSubTab === 'shop' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-slate-900/90 border border-amber-400/30 p-3.5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Star className="w-4 h-4 text-amber-400" />
                  Сезонный Stars Pass
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  ×1.5 к доходу FROST в каждом заезде, безлимит билетов в Лигу и доступ к призам.
                </p>
              </div>
              <button
                type="button"
                disabled={profile.starsPassActive}
                onClick={() => onBuyStarsPack('pass')}
                className={`min-h-[40px] w-full rounded-lg text-xs font-bold whitespace-nowrap ${
                  profile.starsPassActive
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                }`}
              >
                {profile.starsPassActive ? 'Активен' : 'Активировать за 99 ★'}
              </button>
            </div>

            <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3.5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Gift className="w-4 h-4 text-sky-400" />
                  Сундук Спринтера
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Мгновенно +1 000 FROST и +10 кристаллов для быстрой прокачки полозьев.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onBuyStarsPack('frost_box')}
                className="min-h-[40px] w-full rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold whitespace-nowrap"
              >
                Купить за 49 ★
              </button>
            </div>

            <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3.5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Zap className="w-4 h-4 text-sky-400" />
                  Пакет 10 Турнирных Билетов
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Дополнительные попытки побить рекорд Лиги дня и ворваться в топ-3.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onBuyStarsPack('tickets')}
                className="min-h-[40px] w-full rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold whitespace-nowrap"
              >
                Пополнить за 25 ★
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // activeTab === 'squad' (Viral Telegram Invite & Referral Multiplier)
  const inviteUrl = buildInviteUrl(profile.id);
  const challengeReadyUrl = profile.bestGhost ? buildChallengeShareUrl(profile.bestGhost) : inviteUrl;

  const handleCopyInvite = () => {
    navigator.clipboard?.writeText(inviteUrl);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  const handleInviteTelegram = () => {
    onShareAction();
    const text = profile.bestTime
      ? `Я пролетел «Ледяной Желоб» за ${profile.bestTime.toFixed(2)}с! Присоединяйся к моей упряжке в Telegram — получишь +10% к фарму FROST и поборешься за призы Лиги.`
      : `Залетай в 3D-спуск на санях прямо в Telegram! Соревнуемся на живой ледяной колее за призы дня.`;
    shareViaTelegram(challengeReadyUrl, text);
  };

  return (
    <div className="space-y-4 max-h-[54vh] overflow-y-auto sheet-scroll pr-1">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-sky-400" />
            Упряжка и реферальный буст
          </h3>
          <p className="text-xs text-slate-300 mt-0.5">
            Каждый приглашённый друг даёт <span className="text-amber-400 font-semibold">+10% к доходу FROST</span> навсегда и 15% от его наград.
          </p>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <div className="text-xs text-slate-400">Текущий бонус упряжки</div>
          <div className="font-mono-num text-xl font-bold text-amber-400">
            +{profile.squad.length * 10}% FROST
          </div>
        </div>
      </div>

      {/* Viral Action Bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleInviteTelegram}
          className="min-h-[44px] flex-1 px-4 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <Share2 className="w-4 h-4" />
          Пригласить или вызвать в Telegram
        </button>

        <button
          type="button"
          onClick={handleCopyInvite}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 border border-white/10 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          {copiedInvite ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          {copiedInvite ? 'Скопировано' : 'Ссылка'}
        </button>

        <button
          type="button"
          onClick={onSimulateInviteFriend}
          className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 hover:bg-slate-800 text-slate-300 text-xs font-medium whitespace-nowrap shrink-0"
        >
          Тест: +1 друг
        </button>
      </div>

      {/* Squad Roster */}
      <div className="divide-y divide-white/10 rounded-xl bg-slate-900/90 border border-white/10 overflow-hidden">
        {profile.squad.map((m) => (
          <div key={m.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
                {m.name}
                <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              </div>
              <div className="text-xs text-slate-400">
                {m.handle} · {m.bestTime ? `Рекорд ${m.bestTime.toFixed(2)}с` : 'Готовится к спуску'}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono-num text-xs font-bold text-amber-400">
                +{m.earnedForYou} FROST
              </div>
              <div className="text-[11px] text-slate-400">ваш кэшбэк</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
