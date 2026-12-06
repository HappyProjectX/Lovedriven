import { GhostRun, GhostSample, SledSkinId } from '../types/game';

interface TelegramUserRaw {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface TelegramWebApp {
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
  switchInlineQuery?: (query: string, chooseChatTypes?: string[]) => void;
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
  };
  initDataUnsafe?: {
    user?: TelegramUserRaw;
    start_param?: string;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp ?? null;
}

export function initTelegramApp(): void {
  const tg = getTelegramWebApp();
  if (!tg) return;
  try {
    tg.ready?.();
    tg.expand?.();
    tg.setHeaderColor?.('#060b16');
    tg.setBackgroundColor?.('#060b16');
  } catch {
    // Graceful fallback outside Telegram container
  }
}

export function getTelegramUserIdentity(): { id: string; name: string; handle: string; isTelegram: boolean } {
  const tgUser = getTelegramWebApp()?.initDataUnsafe?.user;
  if (tgUser) {
    const fullName = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ').trim() || 'Райдер';
    const handle = tgUser.username ? `@${tgUser.username}` : `@id${tgUser.id}`;
    return {
      id: `tg_${tgUser.id}`,
      name: fullName,
      handle,
      isTelegram: true,
    };
  }
  return {
    id: 'local_rider',
    name: 'Алекс Мороз',
    handle: '@alex_sled',
    isTelegram: false,
  };
}

export function hapticImpact(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft' = 'light'): void {
  try {
    getTelegramWebApp()?.HapticFeedback?.impactOccurred(style);
  } catch {
    // Ignore outside TG
  }
}

export function hapticNotify(type: 'error' | 'success' | 'warning'): void {
  try {
    getTelegramWebApp()?.HapticFeedback?.notificationOccurred(type);
  } catch {
    // Ignore outside TG
  }
}

export function hapticSelection(): void {
  try {
    getTelegramWebApp()?.HapticFeedback?.selectionChanged();
  } catch {
    // Ignore outside TG
  }
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Compresses a ghost trajectory into a compact URL-safe token so players
 * can challenge friends directly in Telegram chats and race their exact ghost.
 */
export function encodeChallengeToken(ghost: GhostRun): string {
  const step = Math.max(1, Math.floor(ghost.samples.length / 42));
  const compactSamples: number[] = [];
  for (let i = 0; i < ghost.samples.length; i += step) {
    const s = ghost.samples[i];
    compactSamples.push(
      Math.round(s.t * 100),
      Math.round(s.z * 10),
      Math.round(s.x * 100),
      Math.round(s.roll * 100)
    );
  }
  const last = ghost.samples[ghost.samples.length - 1];
  if (last) {
    compactSamples.push(
      Math.round(last.t * 100),
      Math.round(last.z * 10),
      Math.round(last.x * 100),
      Math.round(last.roll * 100)
    );
  }

  const payload = {
    n: ghost.racerName.slice(0, 18),
    h: ghost.handle.slice(0, 20),
    k: ghost.skinId,
    f: Math.round(ghost.finishTime * 100),
    d: ghost.seed,
    m: ghost.trackId || 'glacier',
    p: compactSamples,
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeChallengeToken(token: string): GhostRun | null {
  try {
    const raw = JSON.parse(fromBase64Url(token));
    if (!raw || !Array.isArray(raw.p) || raw.p.length < 8) return null;
    const samples: GhostSample[] = [];
    for (let i = 0; i + 3 < raw.p.length; i += 4) {
      samples.push({
        t: raw.p[i] / 100,
        z: raw.p[i + 1] / 10,
        x: raw.p[i + 2] / 100,
        roll: raw.p[i + 3] / 100,
      });
    }
    return {
      id: `challenge_${raw.f}`,
      racerName: String(raw.n || 'Соперник'),
      handle: String(raw.h || '@challenger'),
      skinId: (raw.k as SledSkinId) || 'arctic_carbon',
      finishTime: Number(raw.f) / 100,
      seed: String(raw.d || ''),
      trackId: raw.m === 'aurora' || raw.m === 'peak' ? raw.m : 'glacier',
      isChallengedFriend: true,
      samples,
    };
  } catch {
    return null;
  }
}

export function buildChallengeShareUrl(ghost: GhostRun): string {
  const token = encodeChallengeToken(ghost);
  const url = new URL(window.location.href);
  url.searchParams.set('challenge', token);
  return url.toString();
}

export function buildInviteUrl(playerId: string): string {
  const url = new URL(window.location.href);
  url.searchParams.delete('challenge');
  url.searchParams.set('ref', playerId);
  return url.toString();
}

export function shareViaTelegram(shareUrl: string, text: string): void {
  const tgShareUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`;
  const tg = getTelegramWebApp();
  if (tg?.openTelegramLink) {
    tg.openTelegramLink(tgShareUrl);
    return;
  }
  if (navigator.share) {
    navigator.share({ title: 'Ледяной Желоб', text, url: shareUrl }).catch(() => {
      navigator.clipboard?.writeText(`${text}\n${shareUrl}`);
    });
    return;
  }
  navigator.clipboard?.writeText(`${text}\n${shareUrl}`);
}
