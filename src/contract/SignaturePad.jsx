import React, { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';

// Draw-to-sign box (mouse, pen or finger). ref.current.toDataURL() returns a PNG, or null if empty.
export const SignaturePad = forwardRef(function SignaturePad({ label = 'Your signature', onChange }, ref) {
  const canvas = useRef(null);
  const drawing = useRef(false);
  const last = useRef(null);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const c = canvas.current;
    const fit = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = c.getBoundingClientRect();
      c.width = Math.round(width * ratio); c.height = Math.round(height * ratio);
      const ctx = c.getContext('2d');
      ctx.scale(ratio, ratio); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1d2238';
      setEmpty(true); onChange?.(false);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const point = (e) => { const r = canvas.current.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const down = (e) => { e.preventDefault(); canvas.current.setPointerCapture?.(e.pointerId); drawing.current = true; last.current = point(e); };
  const move = (e) => {
    if (!drawing.current) return;
    const p = point(e); const ctx = canvas.current.getContext('2d');
    ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last.current = p;
    if (empty) { setEmpty(false); onChange?.(true); }
  };
  const up = () => { drawing.current = false; };
  const clear = () => {
    const c = canvas.current; c.getContext('2d').clearRect(0, 0, c.width, c.height);
    setEmpty(true); onChange?.(false);
  };
  useImperativeHandle(ref, () => ({ toDataURL: () => (empty ? null : canvas.current.toDataURL('image/png')), clear, isEmpty: () => empty }), [empty]);

  return (
    <div className="sig-pad">
      <canvas ref={canvas} aria-label={label + ' (draw with your mouse or finger)'} role="img"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} />
      {empty && <span className="sig-hint" aria-hidden="true">Sign here</span>}
      {!empty && <button type="button" className="sig-clear" onClick={clear}>Clear</button>}
    </div>
  );
});
