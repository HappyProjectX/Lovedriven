import {
  GhostRun,
  GhostSample,
  LeaderboardEntry,
  PlayerProfile,
  QuestItem,
  SledSkin,
  SledSkinId,
  TrackConfig,
  TrackModeId,
} from '../types/game';

export const TRACK_LENGTH = 2600;
export const TRACK_HALF_WIDTH = 14.5;

export const TRACK_CONFIGS: Record<TrackModeId, TrackConfig> = {
  glacier: {
    id: 'glacier',
    name: 'Золотой ледник',
    subtitle: 'Дневная трасса Лиги · Баланс скорости и виражей',
    length: 2600,
    slope: 0.23,
    rockCount: 54,
    rampSpacing: 310,
    frostMultiplier: 1.0,
    difficultyLabel: 'Стандарт · ×1.0 FROST',
    fogColor: 0xd6e6fa,
    fogDensity: 0.0044,
    sunColor: 0xffe8c2,
    sunIntensity: 2.55,
    hemiSky: 0xdbeafe,
    hemiGround: 0x334155,
    snowCenterColor: 0xf4f8ff,
    snowBankColor: 0xc5dcf8,
    snowRidgeColor: 0x475c7a,
    skyMode: 0,
  },
  aurora: {
    id: 'aurora',
    name: 'Северное сияние',
    subtitle: 'Ночной спуск под авророй с фарой на носу',
    length: 2700,
    slope: 0.25,
    rockCount: 68,
    rampSpacing: 280,
    frostMultiplier: 1.35,
    difficultyLabel: 'Хард · ×1.35 FROST',
    fogColor: 0x0b1730,
    fogDensity: 0.0052,
    sunColor: 0x99f6e4,
    sunIntensity: 1.55,
    hemiSky: 0x2dd4bf,
    hemiGround: 0x0f172a,
    snowCenterColor: 0xcbe4ff,
    snowBankColor: 0x6086b8,
    snowRidgeColor: 0x1e293b,
    skyMode: 1,
  },
  peak: {
    id: 'peak',
    name: 'Адреналин-Пик',
    subtitle: 'Крутой склон, серия трамплинов и бешенный темп',
    length: 2850,
    slope: 0.28,
    rockCount: 74,
    rampSpacing: 235,
    frostMultiplier: 1.65,
    difficultyLabel: 'Экстрим · ×1.65 FROST',
    fogColor: 0xeadcf2,
    fogDensity: 0.0046,
    sunColor: 0xfdba74,
    sunIntensity: 2.75,
    hemiSky: 0xfde68a,
    hemiGround: 0x3b2f4a,
    snowCenterColor: 0xfff5f5,
    snowBankColor: 0xd8c3e8,
    snowRidgeColor: 0x4c3a5c,
    skyMode: 2,
  },
};

export function getTodaySeed(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function hashSeed(seedStr: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seedNum: number): () => number {
  let a = seedNum >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTrackCurveParams(seedStr: string, trackId: TrackModeId = 'glacier') {
  const rng = createRng(hashSeed(`${seedStr}_${trackId}`));
  const curveScale = trackId === 'peak' ? 1.22 : trackId === 'aurora' ? 1.12 : 1.0;
  return {
    amp1: (12 + rng() * 10) * curveScale,
    freq1: 0.0042 + rng() * 0.0014,
    amp2: (6 + rng() * 6) * curveScale,
    freq2: 0.0095 + rng() * 0.0025,
    phase: rng() * Math.PI * 2,
    rutAmp: 4.8 + rng() * 2.4,
    rutFreq: 0.015 + rng() * 0.006,
    rutPhase: rng() * Math.PI * 2,
    slope: TRACK_CONFIGS[trackId].slope,
  };
}

export type TrackCurveParams = ReturnType<typeof getTrackCurveParams>;

export function trackCenterX(z: number, p: TrackCurveParams): number {
  const fade = Math.min(1, z / 140);
  return (
    fade *
    (Math.sin(z * p.freq1 + p.phase) * p.amp1 +
      Math.cos(z * p.freq2 + p.phase * 0.7) * p.amp2)
  );
}

export function trackElevationY(z: number, p: TrackCurveParams): number {
  return (
    -z * p.slope +
    Math.sin(z * 0.012 + p.phase) * 3.6 +
    Math.cos(z * 0.029) * 1.4
  );
}

export function iceRutOffsetX(z: number, p: TrackCurveParams): number {
  const fade = Math.min(1, z / 90);
  return fade * Math.sin(z * p.rutFreq + p.rutPhase) * p.rutAmp;
}

export const SLED_SKINS: Record<SledSkinId, SledSkin> = {
  classic_wood: {
    id: 'classic_wood',
    name: 'Кедровый Боб',
    subtitle: 'Классические лакированные сани',
    priceFrost: 0,
    hullColor: 0x9a4e26,
    accentColor: 0xe11d48,
    runnerColor: 0xdbeafe,
    parkaColor: 0xdc2626,
    scarfColor: 0xfef08a,
    hullRoughness: 0.35,
    hullMetalness: 0.08,
    bonusLabel: 'Стандарт',
    speedBonus: 0,
  },
  arctic_carbon: {
    id: 'arctic_carbon',
    name: 'Арктик Карбон',
    subtitle: 'Карбоновый обтекатель для льда',
    priceFrost: 450,
    hullColor: 0x1e293b,
    accentColor: 0x38bdf8,
    runnerColor: 0xf8fafc,
    parkaColor: 0x0284c7,
    scarfColor: 0x7dd3fc,
    hullRoughness: 0.28,
    hullMetalness: 0.55,
    bonusLabel: '+4% к скорости',
    speedBonus: 0.04,
  },
  olympic_gold: {
    id: 'olympic_gold',
    name: 'Золотой Олимпиец',
    subtitle: 'Сплав лиги чемпионов',
    priceFrost: 1400,
    hullColor: 0xd97706,
    accentColor: 0xfef08a,
    runnerColor: 0xffffff,
    parkaColor: 0x111827,
    scarfColor: 0xfbbf24,
    hullRoughness: 0.16,
    hullMetalness: 0.88,
    bonusLabel: '+8% к скорости',
    speedBonus: 0.08,
  },
  cyber_skiff: {
    id: 'cyber_skiff',
    name: 'Ледяной Валькирия',
    subtitle: 'Титан + ледовые полозья',
    priceFrost: 2800,
    priceStars: 150,
    hullColor: 0x0f172a,
    accentColor: 0x22d3ee,
    runnerColor: 0x67e8f9,
    parkaColor: 0xf8fafc,
    scarfColor: 0x06b6d4,
    hullRoughness: 0.14,
    hullMetalness: 0.92,
    bonusLabel: '+12% к скорости',
    speedBonus: 0.12,
  },
};

export function getUpgradeCost(level: number): number {
  const costs = [0, 120, 260, 480, 820, 0];
  return costs[level] ?? 999;
}

export function buildClubGhosts(seedStr: string, trackId: TrackModeId = 'glacier'): GhostRun[] {
  const cfg = TRACK_CONFIGS[trackId];
  const p = getTrackCurveParams(seedStr, trackId);
  const timeScale = cfg.length / 2600;
  const specs: Array<{
    id: string;
    name: string;
    handle: string;
    skinId: SledSkinId;
    finishTime: number;
    rutFollow: number;
    phaseOffset: number;
  }> = [
    {
      id: 'ghost_club_1',
      name: 'Макс Ледокол',
      handle: '@max_ice',
      skinId: 'olympic_gold',
      finishTime: Number((36.8 * timeScale).toFixed(2)),
      rutFollow: 0.92,
      phaseOffset: 0.2,
    },
    {
      id: 'ghost_club_2',
      name: 'Кира Вьюга',
      handle: '@kira_snow',
      skinId: 'arctic_carbon',
      finishTime: Number((39.9 * timeScale).toFixed(2)),
      rutFollow: 0.72,
      phaseOffset: 1.4,
    },
    {
      id: 'ghost_club_3',
      name: 'Дэн Карвинг',
      handle: '@den_carve',
      skinId: 'classic_wood',
      finishTime: Number((43.5 * timeScale).toFixed(2)),
      rutFollow: 0.55,
      phaseOffset: 2.6,
    },
  ];

  return specs.map((sp) => {
    const samples: GhostSample[] = [];
    const steps = 90;
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const t = frac * sp.finishTime;
      const zFrac = Math.pow(frac, 1.03);
      const z = zFrac * cfg.length;
      const rutX = iceRutOffsetX(z, p);
      const wobble = Math.sin(frac * 18 + sp.phaseOffset) * (1.8 * (1 - sp.rutFollow * 0.7));
      const x = rutX * sp.rutFollow + wobble;
      const nextRut = iceRutOffsetX(z + 10, p);
      const roll = Math.max(-0.45, Math.min(0.45, (nextRut - rutX) * 0.14));
      samples.push({ t, z, x, roll });
    }
    return {
      id: sp.id,
      racerName: sp.name,
      handle: sp.handle,
      skinId: sp.skinId,
      finishTime: sp.finishTime,
      seed: seedStr,
      trackId,
      samples,
    };
  });
}

export function createInitialQuests(): QuestItem[] {
  return [
    {
      id: 'q_ice',
      title: 'Пролети 900 м по ледяной колее',
      target: 900,
      progress: 0,
      rewardFrost: 180,
      rewardCrystals: 2,
      claimed: false,
      type: 'ice_meters',
    },
    {
      id: 'q_tricks',
      title: 'Выполни 4 трюка с трамплина',
      target: 4,
      progress: 0,
      rewardFrost: 150,
      rewardCrystals: 2,
      claimed: false,
      type: 'tricks',
    },
    {
      id: 'q_overtake',
      title: 'Обгони 3 призраков в слипстриме',
      target: 3,
      progress: 0,
      rewardFrost: 240,
      rewardCrystals: 3,
      claimed: false,
      type: 'overtakes',
    },
    {
      id: 'q_share',
      title: 'Брось вызов другу в Telegram',
      target: 1,
      progress: 0,
      rewardFrost: 300,
      rewardCrystals: 5,
      claimed: false,
      type: 'share',
    },
  ];
}

export function createDefaultProfile(identity: { id: string; name: string; handle: string }): PlayerProfile {
  return {
    id: identity.id,
    name: identity.name,
    handle: identity.handle,
    frostBalance: 320,
    crystalsBalance: 4,
    starsPassActive: false,
    bestTime: null,
    bestTimes: {
      glacier: null,
      aurora: null,
      peak: null,
    },
    selectedTrack: 'glacier',
    bestGhost: null,
    totalRuns: 0,
    selectedSkin: 'classic_wood',
    unlockedSkins: ['classic_wood'],
    upgrades: {
      runners: 1,
      edges: 1,
      booster: 1,
    },
    quests: createInitialQuests(),
    squad: [
      {
        id: 'sq_1',
        name: 'Тёма Скользкий',
        handle: '@tema_go',
        bestTime: 41.82,
        earnedForYou: 85,
        joinedToday: false,
      },
    ],
    ticketsLeft: 5,
    muted: false,
  };
}

export function buildDailyLeaderboard(profile: PlayerProfile): LeaderboardEntry[] {
  const entries: LeaderboardEntry[] = [
    {
      id: 'lb_1',
      name: 'Макс Ледокол',
      handle: '@max_ice',
      bestTime: 36.8,
      skinId: 'olympic_gold',
      prizeHint: '1 500 FROST · 50 ★',
    },
    {
      id: 'lb_2',
      name: 'Кира Вьюга',
      handle: '@kira_snow',
      bestTime: 39.9,
      skinId: 'arctic_carbon',
      prizeHint: '900 FROST · 25 ★',
    },
    {
      id: 'lb_3',
      name: 'Тёма Скользкий',
      handle: '@tema_go',
      bestTime: 41.82,
      skinId: 'classic_wood',
      isFriend: true,
      prizeHint: '500 FROST · 10 ★',
    },
    {
      id: 'lb_4',
      name: 'Дэн Карвинг',
      handle: '@den_carve',
      bestTime: 43.5,
      skinId: 'classic_wood',
      prizeHint: '250 FROST',
    },
    {
      id: 'lb_5',
      name: 'Алина Пик',
      handle: '@alina_alp',
      bestTime: 46.15,
      skinId: 'arctic_carbon',
      prizeHint: '150 FROST',
    },
  ];

  const glacierBest = profile.bestTimes?.glacier ?? profile.bestTime;
  if (glacierBest !== null) {
    entries.push({
      id: profile.id,
      name: profile.name,
      handle: profile.handle,
      bestTime: glacierBest,
      skinId: profile.selectedSkin,
      isPlayer: true,
    });
  }

  entries.sort((a, b) => a.bestTime - b.bestTime);
  const prizeSlots = ['1 500 FROST · 50 ★', '900 FROST · 25 ★', '500 FROST · 10 ★', '250 FROST', '150 FROST', '100 FROST'];
  return entries.map((e, idx) => ({
    ...e,
    prizeHint: prizeSlots[idx] ?? 'Участие',
  }));
}
