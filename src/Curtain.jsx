import React, { useEffect, useState } from "react";
import "./curtain.css";

export function Curtain({ opening, onSkip }) {
  return (
    <div className={opening ? "reveal-tb enter" : "reveal-tb"}>
      <i aria-hidden="true" />
      <i aria-hidden="true" />
      <div>
        <img src="/treasure-booths-logo.webp" alt="Treasure Booths" />
        <p role="status">Welcome</p>
      </div>
      {onSkip && <button type="button" onClick={onSkip}>Skip intro</button>}
    </div>
  );
}

export function HomeCurtain() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (location.hash || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (sessionStorage.getItem("tb-home-reveal")) return;
      sessionStorage.setItem("tb-home-reveal", "1");
    } catch {
      return;
    }
    setActive(true);
    const timer = setTimeout(() => setActive(false), 2850);
    return () => clearTimeout(timer);
  }, []);

  return active && <Curtain opening onSkip={() => setActive(false)} />;
}
