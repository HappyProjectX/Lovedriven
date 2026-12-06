import React, { useState } from 'react';
import { Check, Copy, RotateCcw, Share2, Trophy } from 'lucide-react';
import { TRACK_CONFIGS } from '../data/gameData';
import { RunSummary } from '../types/game';
import { buildChallengeShareUrl, shareViaTelegram } from '../utils/telegram';

interface PostRunModalProps {
  summary: RunSummary;
  onRaceAgain: () => void;
  onCloseToMenu: () => void;
  onShareSuccess: () => void;
}

export const PostRunModal: React.FC<PostRunModalProps> = ({
  summary,
  onRaceAgain,
  onCloseToMenu,
  onShareSuccess,
}) => {
  const [copied, setCopied] = useState(false);
  const trackName = TRACK_CONFIGS[summary.trackId].name;

  const challengeUrl = buildChallengeShareUrl(summary.recordedGhost);
  const shareText = `Я пролетел «${trackName}» за ${summary.finishTime.toFixed(2)}с (${summary.maxSpeedKmh} км/ч)! Жми на ссылку и попробуй обогнать моего призрака в Telegram.`;

  const handleShareTelegram = () => {
    onShareSuccess();
    shareViaTelegram(challengeUrl, shareText);
  };

  const handleCopyLink = () => {
    onShareSuccess();
    navigator.clipboard?.writeText(`${shareText}\n${challengeUrl}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="absolute inset-0 z-30 flex items-end sm:items-center justify-center bg-slate-950/75 p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0b1528] border border-white/15 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-sky-400">
              {trackName} · {summary.isNewBest ? 'Новый рекорд' : 'Финиш'}
            </div>
            <div className="font-mono-num text-4xl font-extrabold text-white mt-1">
              {summary.finishTime.toFixed(2)}с
            </div>
          </div>

          <div className="text-right">
            <div className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-400">
              <Trophy className="w-4 h-4" />
              {summary.rankPosition} место из {summary.totalRacers}
            </div>
            {summary.beatFriendName && (
              <div className="text-xs font-semibold text-emerald-400 mt-1">
                Вы обогнали {summary.beatFriendName}!
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3">
            <div className="text-slate-400">Макс. скорость</div>
            <div className="font-mono-num text-base font-bold text-white mt-0.5">
              {summary.maxSpeedKmh} км/ч
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3">
            <div className="text-slate-400">Пик комбо и колея</div>
            <div className="font-mono-num text-base font-bold text-sky-300 mt-0.5">
              ×{summary.peakCombo} · {summary.iceRutMeters} м
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3">
            <div className="text-slate-400">Обгоны и трюки</div>
            <div className="font-mono-num text-base font-bold text-white mt-0.5">
              {summary.overtakes} обг. · {summary.tricksDone} трюк.
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3">
            <div className="text-slate-400">Заработано в Лиге</div>
            <div className="font-mono-num text-base font-bold text-amber-400 mt-0.5">
              +{summary.frostTotal} FROST
            </div>
            {summary.frostSquadBonus > 0 && (
              <div className="text-[11px] text-emerald-400 font-mono-num">
                вкл. +{summary.frostSquadBonus} от упряжки
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={handleShareTelegram}
            className="min-h-[48px] w-full rounded-xl bg-sky-400 hover:bg-sky-300 active:scale-[0.98] text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 transition-transform"
          >
            <Share2 className="w-4 h-4" />
            Вызвать друзей на моего призрака в Telegram
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="min-h-[44px] rounded-xl bg-slate-900 border border-white/10 hover:bg-slate-800 text-xs font-semibold text-white flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Готово' : 'Ссылка'}
            </button>

            <button
              type="button"
              onClick={onRaceAgain}
              className="min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Реванш
            </button>

            <button
              type="button"
              onClick={onCloseToMenu}
              className="min-h-[44px] rounded-xl bg-slate-900 border border-white/10 hover:bg-slate-800 text-xs font-semibold text-slate-300 hover:text-white whitespace-nowrap"
            >
              В гараж
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
