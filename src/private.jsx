import React, { useEffect, useState } from 'react';
import './private.css';
import './curtain.css';

// Private pages (/admin/ and /contract/) are prerendered as this small shell. Their code, including
// the Supabase library, is downloaded only in the browser and only on these pages, so the public
// site's bundle does not grow.
const loaders = {
  admin: () => import('./admin/AdminApp.jsx'),
  contract: () => import('./contract/ContractApp.jsx'),
};

export function PrivateApp({ kind }) {
  const [App, setApp] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    loaders[kind]().then((m) => { if (live) setApp(() => m.default); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [kind]);
  if (App) return <App />;
  // The contract page opens on closed curtains from the very first paint, so phones on a slow
  // connection never see a blank white page while the code downloads.
  if (kind === 'contract') return (
    <div className="reveal-tb"><i /><i />
      <div><img src="/treasure-booths-logo.webp" alt="Treasure Booths" width="639" height="216" />
        <p role="status" aria-live="polite">{failed ? 'This page could not load. Please refresh, or call 240-601-9451.' : 'Welcome'}</p></div>
    </div>
  );
  return (
    <div className="pv-shell" role="status" aria-live="polite">
      <img src="/treasure-booths-logo.webp" alt="Treasure Booths" width="639" height="216" />
      <p>{failed ? 'This page could not load. Please refresh, or call 240-601-9451.' : 'Loading…'}</p>
    </div>
  );
}
