import React, { useEffect, useState } from "react";
import "./curtain.css";

export function Curtain({ opening, onSkip }) {
  return (
    <div className={opening ? "reveal-tb enter" : "reveal-tb"}>
      <i aria-hidden="true" />
      <i aria-hidden="true" />
      <div>
        <img src="/hub-logo.png" alt="Treasure Booths" />
        <p role="status">Welcome</p>
      </div>
      {onSkip && <button type="button" onClick={onSkip}>Skip intro</button>}
    </div>
  );
}

export function HomeCurtain() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (sessionStorage.getItem("tb-reveal:" + location.pathname)) return;
      sessionStorage.setItem("tb-reveal:" + location.pathname, "1");
    } catch {
      return;
    }
    document.documentElement.dataset.curtain='opening';
    setActive(true);
    const timer = setTimeout(() => setActive(false), 2850);
    return () => clearTimeout(timer);
  }, []);

  useEffect(()=>{
    if(!active) return;
    return ()=>{
      delete document.documentElement.dataset.curtain;
      window.dispatchEvent(new Event('curtain-ended'));
    };
  },[active]);

  return active && <Curtain opening onSkip={() => setActive(false)} />;
}
