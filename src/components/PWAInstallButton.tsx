import React, { useState } from 'react';
import { Download, Monitor, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Monitor className="w-3.5 h-3.5 text-[#0067C0] dark:text-[#60A5FA]" />
        <span>Namesti v Windows</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Download className="w-5 h-5 text-[#0067C0]" />
                <h3 id="pwa-guide-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {isIOS ? 'Namestitev na iPhone / iPad' : 'Namestitev aplikacije za Windows'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Zapri okno za namestitev"
                onClick={() => setShowGuide(false)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                1. Dotaknite se gumba <strong>Deli (Share)</strong> v brskalniku Safari.
                <br />
                2. Izberite možnost <strong>Dodaj na začetni zaslon</strong>.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>
                  To aplikacijo lahko namestite kot samostojno namizno aplikacijo za Windows (deluje tudi brez povezave in se odpira v lastnem oknu):
                </p>
                <ol className="list-decimal pl-5 space-y-1">
                  <li>V brskalniku <strong>Microsoft Edge</strong> ali <strong>Google Chrome</strong> kliknite ikono za namestitev na desni strani naslovne vrstice.</li>
                  <li>Izberite <strong>Namesti</strong>, da dodate FakturaPro na namizje in v meni Start.</li>
                </ol>
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg bg-[#0067C0] px-4 py-2 text-xs font-medium text-white hover:bg-[#005A9E] transition-colors cursor-pointer"
              >
                Razumem
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
