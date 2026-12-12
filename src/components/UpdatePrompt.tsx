import { useEffect, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

/** Offers a new version when one has been downloaded; never reloads unasked. */
export function UpdatePrompt() {
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, value) => {
      registration.current = value;
    },
  });

  // An installed app can stay open for days, so look again when it comes back into view.
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'visible' && navigator.onLine)
        registration.current?.update().catch(() => {});
    };
    const timer = window.setInterval(check, 60 * 60 * 1000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  if (!needRefresh) return null;
  return (
    <div role="status" className="border-line bg-tint rounded-soft mb-6 flex flex-wrap items-center gap-2 border p-3">
      <p className="mr-auto pl-1 text-sm font-semibold">A new version of Tiny Wins is ready.</p>
      <button type="button" className="btn-quiet" onClick={() => setNeedRefresh(false)}>
        Later
      </button>
      <button type="button" className="btn-primary" onClick={() => void updateServiceWorker(true)}>
        Refresh
      </button>
    </div>
  );
}
