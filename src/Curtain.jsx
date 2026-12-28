import React, { useEffect, useState } from "react";
import "./curtain.css";

export function Curtain({ opening, onSkip }) {
  return (
    <div className={opening ? "reveal-tb enter" : "reveal-tb"}>
      <i aria-hidden="true" />
      <i aria-hidden="true" />
      <div>
        <img width="856" height="351" fetchPriority="high" src="/hub-logo.png" alt="Treasure Booths" />
        <p role="status">Welcome</p>
      </div>
      {onSkip && <button type="button" onClick={onSkip}>Skip intro</button>}
    </div>
  );
}

// Prerender the closed curtain so the first HTML paint and hydration agree.
export function HomeCurtain() {
  const [phase, setPhase] = useState('closed');
  const active = phase !== 'done';

  useEffect(() => {
    if (!active) return;
    document.documentElement.dataset.curtain = 'opening';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer;
    const frame = requestAnimationFrame(() => {
      if (!reduced) setPhase('opening');
      timer = setTimeout(() => setPhase('done'), reduced ? 300 : 2850);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      delete document.documentElement.dataset.curtain;
      window.dispatchEvent(new Event('curtain-ended'));
    };
  }, [active]);

  return active && <Curtain opening={phase === 'opening'} onSkip={() => setPhase('done')} />;
}
