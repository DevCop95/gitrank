import React, { useEffect, useRef } from 'react';
import { X, Swords, GitCommit, Activity, Star, FolderGit2, Users, ExternalLink } from 'lucide-react';
import { cleanText } from '../utils/cleanText';
import { useFocusTrap } from '../utils/useFocusTrap';
import { useI18n } from '../i18n/I18nContext';

export default function DeveloperCompareModal({ devA, devB, onClose }) {
  const { t, formatNumber } = useI18n();
  const dialogRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useFocusTrap(dialogRef);

  if (!devA || !devB) return null;

  const metrics = [
    {
      label: t('compare.liveContributions'),
      icon: Activity,
      valA: devA.live_contributions,
      valB: devB.live_contributions
    },
    {
      label: t('compare.publicCommits'),
      icon: GitCommit,
      valA: devA.estimated_commits || 0,
      valB: devB.estimated_commits || 0
    },
    {
      label: t('compare.starsReceived'),
      icon: Star,
      valA: devA.stars_received || 0,
      valB: devB.stars_received || 0
    },
    {
      label: t('compare.followers'),
      icon: Users,
      valA: devA.followers || 0,
      valB: devB.followers || 0
    },
    {
      label: t('compare.publicRepos'),
      icon: FolderGit2,
      valA: devA.public_repos || 0,
      valB: devB.public_repos || 0
    }
  ];

  let scoreA = 0;
  let scoreB = 0;
  metrics.forEach((m) => {
    if (m.valA == null || m.valB == null) return;
    if (m.valA > m.valB) scoreA += 1;
    else if (m.valB > m.valA) scoreB += 1;
  });

  const langsA = new Set(devA.languages || []);
  const langsB = new Set(devB.languages || []);
  const sharedLangs = [...langsA].filter((l) => langsB.has(l));
  const uniqueA = [...langsA].filter((l) => !langsB.has(l));
  const uniqueB = [...langsB].filter((l) => !langsA.has(l));

  return (
    <div
      className="fixed inset-x-0 top-0 z-50 h-dvh flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-modal-title"
        className="relative w-full max-w-3xl min-w-0 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-full sm:max-h-[92dvh]"
      >

        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 p-3 sm:p-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-xl">
              <Swords className="w-5 h-5" />
            </div>
            <div>
              <h2 id="compare-modal-title" className="text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <span>{t('compare.title')}</span>
                <span className="px-2 py-0.2 bg-black text-white dark:bg-white dark:text-black text-[10px] font-mono rounded uppercase font-bold">
                  VS
                </span>
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                {t('compare.subtitle')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="shrink-0 p-2 text-neutral-500 hover:text-black dark:text-neutral-400 dark:hover:text-white bg-white dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 transition-all shadow-2xs cursor-pointer"
            aria-label={t('compare.close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="min-h-0 min-w-0 p-3 sm:p-6 overflow-y-auto overscroll-contain wrap-anywhere space-y-6">

          {/* Dual Profile Matchup Cards */}
          <div className="grid grid-cols-2 gap-3 sm:gap-6 relative">

            {/* Dev A Card */}
            <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 text-center flex flex-col items-center justify-between">
              {scoreA > scoreB && (
                <div className="mb-2 inline-flex items-center gap-1 px-2.5 py-0.5 bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100 rounded-full text-[10px] font-bold font-mono">
                  {t('compare.leader', { n: scoreA })}
                </div>
              )}
              <div className="relative mb-2.5">
                <img
                  src={devA.avatar_url}
                  alt={devA.login}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-neutral-200 dark:border-neutral-700 shadow-2xs"
                />
                <span className="absolute -bottom-1 -right-1 px-1.5 py-0.2 bg-black text-white dark:bg-white dark:text-black text-[10px] font-mono font-bold rounded">
                  #{devA.rank}
                </span>
              </div>
              <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white truncate max-w-full">
                {cleanText(devA.name || devA.login)}
              </h3>
              <p className="max-w-full text-xs font-mono text-neutral-500 dark:text-neutral-400 truncate">@{devA.login}</p>
            </div>

            {/* VS Badge Center */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black text-white dark:bg-white dark:text-black font-mono text-xs font-bold flex items-center justify-center shadow-lg border-2 border-white dark:border-neutral-900">
              VS
            </div>

            {/* Dev B Card */}
            <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 text-center flex flex-col items-center justify-between">
              {scoreB > scoreA && (
                <div className="mb-2 inline-flex items-center gap-1 px-2.5 py-0.5 bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100 rounded-full text-[10px] font-bold font-mono">
                  {t('compare.leader', { n: scoreB })}
                </div>
              )}
              <div className="relative mb-2.5">
                <img
                  src={devB.avatar_url}
                  alt={devB.login}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-neutral-200 dark:border-neutral-700 shadow-2xs"
                />
                <span className="absolute -bottom-1 -right-1 px-1.5 py-0.2 bg-black text-white dark:bg-white dark:text-black text-[10px] font-mono font-bold rounded">
                  #{devB.rank}
                </span>
              </div>
              <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white truncate max-w-full">
                {cleanText(devB.name || devB.login)}
              </h3>
              <p className="max-w-full text-xs font-mono text-neutral-500 dark:text-neutral-400 truncate">@{devB.login}</p>
            </div>

          </div>

          {/* Metric Comparison Rows */}
          <div className="space-y-3 bg-neutral-50 dark:bg-neutral-800/40 p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800">
            <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-500 font-bold mb-2">
              {t('compare.metrics')}
            </h3>

            {metrics.map((m) => {
              const Icon = m.icon;
              const comparable = m.valA != null && m.valB != null;
              const total = comparable ? m.valA + m.valB : 0;
              const pctA = total > 0 ? Math.round((m.valA / total) * 100) : 0;
              const pctB = total > 0 ? 100 - pctA : 0;
              const aWins = comparable && m.valA > m.valB;
              const bWins = comparable && m.valB > m.valA;

              return (
                <div key={m.label} className="bg-white dark:bg-neutral-900 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1 font-mono text-xs">
                      <strong className={`text-sm ${aWins ? 'font-bold text-black dark:text-white' : 'text-neutral-500'}`}>
                        {formatNumber(m.valA)}
                      </strong>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400">
                      <Icon className="w-3.5 h-3.5" />
                      <span>{m.label}</span>
                    </div>

                    <div className="flex items-center gap-1 font-mono text-xs">
                      <strong className={`text-sm ${bWins ? 'font-bold text-black dark:text-white' : 'text-neutral-500'}`}>
                        {formatNumber(m.valB)}
                      </strong>
                    </div>
                  </div>

                  {/* Split Bar */}
                  <div className="w-full h-2 rounded-full overflow-hidden bg-neutral-200 dark:bg-neutral-800 flex gap-0.5">
                    <div
                      className={`h-full transition-all ${aWins ? 'bg-black dark:bg-white' : 'bg-neutral-400 dark:bg-neutral-600'}`}
                      style={{ width: `${pctA}%` }}
                    />
                    <div
                      className={`h-full transition-all ${bWins ? 'bg-black dark:bg-white' : 'bg-neutral-400 dark:bg-neutral-600'}`}
                      style={{ width: `${pctB}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tech Stack Overlap & Comparison */}
          <div className="bg-neutral-50 dark:bg-neutral-800/40 p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800">
            <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-500 font-bold mb-3">
              {t('compare.technologies')}
            </h3>

            <div className="space-y-3">
              <div>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono block mb-1.5">
                  {t('compare.shared', { n: sharedLangs.length })}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {sharedLangs.length > 0 ? (
                    sharedLangs.map((lang) => (
                      <span
                        key={lang}
                        className="px-2.5 py-0.5 bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100 text-xs font-mono rounded font-medium"
                      >
                        ✓ {lang}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-neutral-400 italic">{t('compare.noShared')}</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <div>
                  <span className="text-[11px] text-neutral-500 font-mono block mb-1">
                    {t('compare.uniqueTo', { login: devA.login })}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {uniqueA.length > 0 ? (
                      uniqueA.map((l) => (
                        <span key={l} className="px-2 py-0.5 bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[11px] font-mono rounded">
                          {l}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-neutral-400 italic">{t('compare.none')}</span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] text-neutral-500 font-mono block mb-1">
                    {t('compare.uniqueTo', { login: devB.login })}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {uniqueB.length > 0 ? (
                      uniqueB.map((l) => (
                        <span key={l} className="px-2 py-0.5 bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[11px] font-mono rounded">
                          {l}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-neutral-400 italic">{t('compare.none')}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="shrink-0 p-3 sm:p-4 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 grid grid-cols-2 items-stretch gap-2 sm:gap-3 wrap-anywhere">
          <a
            href={devA.html_url || `https://github.com/${devA.login}`}
            target="_blank"
            rel="noreferrer"
            className="min-w-0 min-h-10 px-2 sm:px-3 py-2 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-900 dark:text-neutral-100 text-xs font-semibold rounded-xl transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{t('compare.visit', { login: devA.login })}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>

          <a
            href={devB.html_url || `https://github.com/${devB.login}`}
            target="_blank"
            rel="noreferrer"
            className="min-w-0 min-h-10 px-2 sm:px-3 py-2 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-900 dark:text-neutral-100 text-xs font-semibold rounded-xl transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{t('compare.visit', { login: devB.login })}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>
        </div>

      </div>
    </div>
  );
}
