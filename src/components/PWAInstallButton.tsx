import React, { useState } from 'react';
import { Smartphone, Download, Check, Copy, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled && variant !== 'settings') {
    return null;
  }

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const handleAction = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    if (!appUrl) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  const buttonNode = (() => {
    if (variant === 'sidebar') {
      return (
        <button
          type="button"
          id="sidebar-install-app-btn"
          onClick={handleAction}
          className="w-full min-h-[44px] flex items-center gap-4 p-3 rounded-xl hover:bg-purple-50 dark:hover:bg-purple-950/30 text-zinc-700 dark:text-zinc-300 hover:text-purple-600 dark:hover:text-purple-400 transition-colors group cursor-pointer"
        >
          <Smartphone className="h-6 w-6 shrink-0 transition-transform duration-200 group-hover:scale-110" />
          <span className="hidden xl:block text-sm font-medium">
            {isInstallable ? 'Install Android App' : 'Android App'}
          </span>
        </button>
      );
    }

    if (variant === 'settings') {
      return (
        <button
          type="button"
          id="settings-android-install-btn"
          disabled={isInstalled}
          onClick={handleAction}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer text-left disabled:cursor-default disabled:hover:bg-transparent"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-9 w-9 rounded-full bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center shrink-0">
              <Smartphone className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <span className="text-sm font-semibold text-zinc-950 dark:text-white block">
                {isInstalled ? 'Installed on device' : 'Install Chatmat Android App'}
              </span>
              <span className="text-xs text-zinc-500 block">
                {isInstalled
                  ? 'Running in standalone mobile app mode'
                  : isInstallable
                    ? 'Tap to add Chatmat directly to your Android home screen'
                    : 'Install on Android Chrome or iOS Safari as a standalone app'}
              </span>
            </div>
          </div>
          <span className="shrink-0 inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-purple-600 text-white">
            {isInstalled ? (
              <>
                <Check className="h-3.5 w-3.5" /> Installed
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" /> {isInstallable ? 'Install' : 'Get App'}
              </>
            )}
          </span>
        </button>
      );
    }

    return (
      <button
        type="button"
        id="mobile-install-app-btn"
        onClick={handleAction}
        aria-label="Get Android App"
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-bold cursor-pointer transition-colors shrink-0"
      >
        <Download className="h-3.5 w-3.5" />
        <span>{isInstallable ? 'Install' : 'App'}</span>
      </button>
    );
  })();

  return (
    <>
      {buttonNode}

      {showGuide && (
        <div
          id="pwa-install-guide-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-purple-600 via-pink-500 to-orange-500 flex items-center justify-center text-white">
                  <Smartphone className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  {isIOS ? 'Install on iPhone / iPad' : 'Get Chatmat Android App'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close install guide"
                onClick={() => setShowGuide(false)}
                className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {isIOS ? (
                <ol className="space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300 list-decimal pl-4">
                  <li>
                    Open Chatmat in <strong>Safari</strong> on your iPhone or iPad.
                  </li>
                  <li>
                    Tap the <strong>Share</strong> icon in the Safari toolbar.
                  </li>
                  <li>
                    Scroll down and tap <strong>Add to Home Screen</strong>, then tap{' '}
                    <strong>Add</strong>.
                  </li>
                </ol>
              ) : (
                <ol className="space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300 list-decimal pl-4">
                  <li>
                    Open this Chatmat link directly in <strong>Google Chrome</strong> on your
                    Android phone (outside any preview frame).
                  </li>
                  <li>
                    Tap Chrome&apos;s <strong>⋮ menu</strong> in the top-right corner (or the
                    install banner at the bottom).
                  </li>
                  <li>
                    Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>) to
                    install Chatmat with its app icon and full-screen view.
                  </li>
                </ol>
              )}

              {!isAndroid && !isIOS && (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
                  Tip: On desktop Chrome or Edge, you can also click the install icon in the
                  browser address bar when opened directly in a standalone tab.
                </p>
              )}

              {appUrl && (
                <div className="flex items-center gap-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-2.5">
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-300 truncate flex-1">
                    {appUrl}
                  </span>
                  <button
                    type="button"
                    id="pwa-copy-app-url-btn"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy Link
                      </>
                    )}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[42px] rounded-xl bg-zinc-100 dark:bg-zinc-900 text-xs font-bold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
