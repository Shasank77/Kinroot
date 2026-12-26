import { useEffect } from 'react';

import { showNotice } from './notice';

/** Keeps the web app on the device, so it opens at once and offline, and says when a new version is ready. */
export function useWebApp() {
  useEffect(() => {
    const workers = navigator.serviceWorker;
    if (__DEV__ || !workers) return;
    // Without one yet, the first version taking over is no news.
    let updating = !!workers.controller;
    const onChange = () => {
      if (updating) showNotice('Kinroot has been updated.', { label: 'Reload', onPress: () => window.location.reload() });
      updating = true;
    };
    workers.addEventListener('controllerchange', onChange);
    workers.register('/sw.js', { updateViaCache: 'none' }).catch(() => undefined);
    // An app on the Home Screen can stay open for days, so look again when it comes back to the front.
    const onShow = () => {
      if (document.visibilityState === 'visible') workers.ready.then((registration) => registration.update()).catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onShow);
    return () => {
      workers.removeEventListener('controllerchange', onChange);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, []);
}
