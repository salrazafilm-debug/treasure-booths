import {useCopy} from './Language.jsx';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PenLine, Type, Eraser, X, Check } from 'lucide-react';
import '@fontsource/great-vibes/latin-400.css';
import '@fontsource/dancing-script/latin-600.css';
import '@fontsource/allura/latin-400.css';

// Signature styles for a typed signature. Each is a real web font, so it looks the same on every device.
export const SIG_FONTS = [
  { id: 'great-vibes', label: 'Classic', family: '"Great Vibes"', weight: 400 },
  { id: 'dancing', label: 'Casual', family: '"Dancing Script"', weight: 600 },
  { id: 'allura', label: 'Elegant', family: 'Allura', weight: 400 },
];
const INK = '#1d2238';

// Turns a typed name into a transparent PNG in the chosen script font.
async function typedToPng(text, font) {
  const css = `${font.weight} 96px ${font.family}`;
  try { await document.fonts.load(css, text); } catch { /* falls back to the browser's cursive font */ }
  const W = 900, H = 240;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  let size = 110;
  do { ctx.font = `${font.weight} ${size}px ${font.family}, cursive`; size -= 4; } while (ctx.measureText(text).width > W - 60 && size > 30);
  ctx.fillStyle = INK; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, H / 2 + 6);
  return c.toDataURL('image/png');
}

// Crops a drawn signature to its ink so it sits nicely on the contract line.
function trimmedPng(canvas) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const px = ctx.getImageData(0, 0, w, h).data;
  let top = h, left = w, right = 0, bottom = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (px[(y * w + x) * 4 + 3] > 10) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y; }
  }
  if (right <= left || bottom <= top) return null;
  const pad = 12;
  left = Math.max(0, left - pad); top = Math.max(0, top - pad); right = Math.min(w, right + pad); bottom = Math.min(h, bottom + pad);
  const out = document.createElement('canvas');
  const scale = Math.min(1, 900 / (right - left));
  out.width = Math.round((right - left) * scale); out.height = Math.round((bottom - top) * scale);
  out.getContext('2d').drawImage(canvas, left, top, right - left, bottom - top, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}

function DrawPad({ onInk, padRef }) {
  const canvas = useRef(null);
  const drawing = useRef(false);
  const pts = useRef([]);
  const fit = useCallback(() => {
    const c = canvas.current; if (!c) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = c.getBoundingClientRect();
    c.width = Math.round(width * ratio); c.height = Math.round(height * ratio);
    const ctx = c.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.fillStyle = INK;
    onInk(false);
  }, [onInk]);
  useEffect(() => { fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }, [fit]);
  padRef.current = { clear: fit, png: () => trimmedPng(canvas.current) };

  const at = (e) => { const r = canvas.current.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, p: e.pressure && e.pointerType === 'pen' ? e.pressure : 0.5 }; };
  const down = (e) => {
    e.preventDefault(); canvas.current.setPointerCapture?.(e.pointerId);
    drawing.current = true; const p = at(e); pts.current = [p];
    const ctx = canvas.current.getContext('2d'); ctx.beginPath(); ctx.arc(p.x, p.y, 1.3, 0, Math.PI * 2); ctx.fill();
    onInk(true);
  };
  const move = (e) => {
    if (!drawing.current) return;
    e.preventDefault();
    const p = at(e); const list = pts.current; list.push(p);
    if (list.length < 3) return;
    const [a, b, c2] = list.slice(-3);
    const ctx = canvas.current.getContext('2d');
    // Smooth curve through the midpoints, slightly thinner when moving fast, like real ink.
    const speed = Math.hypot(c2.x - b.x, c2.y - b.y);
    ctx.lineWidth = Math.max(1.6, Math.min(3.4, 3.6 - speed * 0.06)) * (0.8 + c2.p * 0.4);
    ctx.beginPath();
    ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.quadraticCurveTo(b.x, b.y, (b.x + c2.x) / 2, (b.y + c2.y) / 2);
    ctx.stroke();
  };
  const up = () => { drawing.current = false; };
  return <canvas ref={canvas} className="sig-canvas" aria-label="Signature drawing area. Draw your signature with a finger, pen or mouse."
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} />;
}

function SignatureDialog({ initialName, onAdopt, onClose }) {
  const tr=useCopy();
  const [mode, setMode] = useState('type');
  const [text, setText] = useState(initialName || '');
  const [font, setFont] = useState(SIG_FONTS[0].id);
  const [inked, setInked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pad = useRef(null);
  const dialog = useRef(null);
  const onInk = useCallback((v) => setInked(v), []);

  useEffect(() => {
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && dialog.current) { // keep keyboard focus inside the dialog
        const f = [...dialog.current.querySelectorAll('button,input,[tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', onKey); };
  }, [onClose]);

  async function adopt() {
    setError('');
    if (mode === 'type') {
      const t = text.trim();
      if (t.length < 2) { setError(tr("Type your name to create your signature.","Escribe tu nombre para crear la firma.")); return; }
      setBusy(true);
      const png = await typedToPng(t, SIG_FONTS.find((f) => f.id === font));
      setBusy(false);
      onAdopt({ png, mode: 'typed', text: t });
    } else {
      const png = inked ? pad.current?.png() : null;
      if (!png) { setError(tr("Draw your signature in the box first.","Dibuja tu firma en el recuadro primero.")); return; }
      onAdopt({ png, mode: 'drawn', text: '' });
    }
  }

  return createPortal(
    <div className="sig-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sig-dialog" role="dialog" aria-modal="true" aria-labelledby="sig-title" ref={dialog}>
        <div className="sig-top">
          <h2 id="sig-title">{tr("Add your signature","Añade tu firma")}</h2>
          <button type="button" className="sig-x" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="sig-tabs" role="tablist" aria-label="How do you want to sign?">
          <button type="button" role="tab" aria-selected={mode === 'type'} className={mode === 'type' ? 'on' : ''} onClick={() => setMode('type')}><Type size={18} aria-hidden="true" /> {tr("Type","Escribir")}</button>
          <button type="button" role="tab" aria-selected={mode === 'draw'} className={mode === 'draw' ? 'on' : ''} onClick={() => setMode('draw')}><PenLine size={18} aria-hidden="true" /> {tr("Draw","Dibujar")}</button>
        </div>
        {mode === 'type' ? (
          <div className="sig-type">
            <label className="sig-label">{tr("Your name","Tu nombre")}<input autoFocus value={text} maxLength={60} autoComplete="name" onChange={(e) => setText(e.target.value)} placeholder={tr("Your full name","Tu nombre completo")} /></label>
            <div className="sig-styles" role="radiogroup" aria-label="Signature style">
              {SIG_FONTS.map((f) => (
                <label key={f.id} className={'sig-style' + (font === f.id ? ' on' : '')}>
                  <input type="radio" name="sig-font" className="sr-only" checked={font === f.id} onChange={() => setFont(f.id)} />
                  <span className="sig-sample" style={{ fontFamily: f.family + ', cursive', fontWeight: f.weight }}>{text.trim() || tr("Your Name","Tu nombre")}</span>
                  <small>{f.label}</small>
                  {font === f.id && <Check className="sig-tick" size={16} aria-hidden="true" />}
                </label>
              ))}
            </div>
          </div>
        ) : (
          <div className="sig-draw">
            <div className="sig-canvas-wrap">
              <DrawPad onInk={onInk} padRef={pad} />
              {!inked && <span className="sig-canvas-hint" aria-hidden="true">{tr("Draw your signature here","Dibuja tu firma aquí")}</span>}
              <span className="sig-baseline" aria-hidden="true">✕</span>
            </div>
            <div className="sig-draw-bar"><small>{tr("Use your finger, a stylus or your mouse.","Usa el dedo, un lápiz digital o el ratón.")}</small><button type="button" className="sig-link" onClick={() => pad.current?.clear()} disabled={!inked}><Eraser size={16} aria-hidden="true" /> {tr("Clear","Borrar")}</button></div>
          </div>
        )}
        {error && <p className="cp-alert" role="alert">{error}</p>}
        <p className="sig-legal">{tr("By selecting “Adopt and sign”, I agree this signature is the electronic representation of my signature for this agreement.","Al seleccionar «Aceptar y firmar», acepto que esta firma representa mi firma electrónica para este contrato.")}</p>
        <div className="sig-foot">
          <button type="button" className="cp-btn ghost" onClick={onClose}>{tr("Cancel","Cancelar")}</button>
          <button type="button" className="cp-btn" onClick={adopt} disabled={busy}><Check size={18} aria-hidden="true" /> {busy ? tr("Creating…","Creando…") : tr("Adopt and sign","Aceptar y firmar")}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// The signature box on the contract. Click or tap it to type or draw a signature; click again to change it.
export function SignatureField({ value, onChange, name, invalid }) {
  const tr=useCopy();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const close = useCallback(() => { setOpen(false); setTimeout(() => box.current?.focus(), 0); }, []);
  return (
    <>
      <button type="button" ref={box} className={'sig-box' + (value ? ' has' : '') + (invalid ? ' bad' : '')} onClick={() => setOpen(true)} aria-label={value ? tr("Change your signature","Cambia tu firma") : tr("Add your signature","Añade tu firma")}>
        {value ? <img src={value.png} alt={'Your signature' + (value.text ? ': ' + value.text : '')} /> : <span><PenLine size={18} aria-hidden="true" /> {tr("Tap to sign","Toca para firmar")}</span>}
        {value && <small>{tr("Change","Cambiar")}</small>}
      </button>
      {open && <SignatureDialog initialName={value?.text || name} onClose={close} onAdopt={(v) => { onChange(v); close(); }} />}
    </>
  );
}
