import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../lib/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#084E53] hover:bg-[#0B666C] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
      >
        {isInstallable ? (
          <>
            <Download className="w-4 h-4" />
            Install Phone App
          </>
        ) : (
          <>
            <Smartphone className="w-4 h-4" />
            Add App to Phone
          </>
        )}
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full rounded-2xl bg-white dark:bg-[#1E1F21] text-slate-900 dark:text-white border border-slate-200 dark:border-neutral-700 p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="pwa-install-guide-title"
                className="font-display text-base font-bold"
              >
                {isIOS ? 'Install on iPhone' : 'Install on Your Phone'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-neutral-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                1. Open this app in Safari and tap the <strong>Share</strong> icon.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
            ) : (
              <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                1. Open the browser menu (<strong>⋮</strong> or Share icon).
                <br />
                2. Tap <strong>Install app</strong> or{' '}
                <strong>Add to Home screen</strong> to launch full-screen offline.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#084E53] text-white text-xs font-semibold"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="shrink-0 mx-4 mt-2 rounded-xl bg-amber-500/20 border border-amber-500/40 px-3 py-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 flex items-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline mode — local streak &amp; workouts cached.</span>
    </div>
  );
}
