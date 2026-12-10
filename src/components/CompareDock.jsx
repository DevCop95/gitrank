import React from 'react';
import { Swords, X, UserPlus, ArrowRight } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

export default function CompareDock({
  compareList = [],
  onRemoveFromCompare,
  onClearCompare,
  onOpenCompareModal
}) {
  const { t } = useI18n();

  if (!compareList || compareList.length === 0) return null;

  return (
    <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] inset-x-0 z-40 mx-auto w-full max-w-xl px-3 sm:px-4 animate-slide-up">
      <div className="bg-black/90 dark:bg-neutral-900/90 backdrop-blur-md text-white border border-neutral-800 rounded-2xl p-2.5 sm:p-3.5 shadow-2xl flex items-center justify-between gap-2 sm:gap-3">

        {/* Left info & Avatars */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="hidden sm:block p-2 bg-neutral-800 rounded-xl text-white shrink-0">
            <Swords className="w-4 h-4" />
          </div>

          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            {compareList.map((dev) => (
              <div
                key={dev.login}
                className="flex min-w-0 items-center gap-0.5 sm:gap-1.5 bg-neutral-900 dark:bg-neutral-800 border border-neutral-800 rounded-xl px-1 py-1"
                title={`@${dev.login}`}
              >
                <img
                  src={dev.avatar_url}
                  alt=""
                  className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 rounded-lg object-cover"
                />
                <span className="hidden min-[400px]:block min-w-0 max-w-[110px] text-xs font-mono font-medium truncate">
                  @{dev.login}
                </span>
                <button
                  onClick={() => onRemoveFromCompare(dev.login)}
                  className="shrink-0 text-neutral-400 hover:text-white p-1.5 rounded transition-colors cursor-pointer"
                  aria-label={t('dock.remove', { login: dev.login })}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}

            {compareList.length === 1 && (
              <div className="hidden sm:flex items-center gap-1.5 border border-dashed border-neutral-700 rounded-xl px-2.5 py-1 text-neutral-400 text-xs font-mono">
                <UserPlus className="w-3.5 h-3.5" />
                <span>{t('dock.second')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onClearCompare}
            className="text-neutral-400 hover:text-white text-xs font-medium px-2 py-1 transition-colors hidden sm:block cursor-pointer"
          >
            {t('dock.clear')}
          </button>

          <button
            onClick={onOpenCompareModal}
            disabled={compareList.length < 2}
            className={`min-h-10 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs ${
              compareList.length >= 2
                ? 'bg-white text-black dark:bg-white dark:text-black cursor-pointer active:scale-95'
                : 'bg-neutral-800 text-neutral-500 cursor-not-allowed border border-neutral-700'
            }`}
          >
            <span>{t('dock.compare', { n: compareList.length })}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

      </div>
    </div>
  );
}
