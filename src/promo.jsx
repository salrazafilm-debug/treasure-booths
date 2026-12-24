import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Gift, Snowflake, X, PartyPopper, Mail, Camera, Heart } from 'lucide-react';
import { PROMO, promoActiveAt, regularPrice, money } from './data/site.js';

/* eslint-disable no-undef */
const BUILT = typeof __BUILD_TIME__ === 'number' ? __BUILD_TIME__ : Date.now();
/* eslint-enable no-undef */

// True while the holiday sale runs. Starts from the build time (so prerendered HTML and the first
// browser render agree), then re-checks the real clock in the browser.
export function usePromo() {
  const [on, setOn] = useState(() => promoActiveAt(BUILT));
  useEffect(() => { setOn(promoActiveAt(Date.now())); }, []);
  return on;
}
function daysLeft() {
  return Math.max(0, Math.ceil((PROMO.endsAt - Date.now()) / 86400000));
}
function useDaysLeft() {
  const [d, setD] = useState(null);
  useEffect(() => { setD(daysLeft()); }, []);
  return d;
}

// A crossed-out regular price, shown next to the (unchanged) sale price.
export function Was({ value, on }) {
  if (!on) return null;
  return <s className="was"><span className="sr-only">Regular price </span>{money(regularPrice(value))}</s>;
}

export function PromoBanner({ bookHref }) {
  const on = usePromo();
  const left = useDaysLeft();
  if (!on) return null;
  return (
    <a className="promo-banner" href={bookHref}>
      <Snowflake size={15} aria-hidden="true" className="pb-flake" />
      <span className="pb-text"><strong>CHRISTMAS SALE</strong><span className="pb-dot">✦</span><b>${PROMO.amount} OFF</b><span className="pb-more"> every booking</span><span className="pb-dot">✦</span><span className="pb-ends">Ends {PROMO.endsLabel}{left ? <span className="pb-left"> · {left} {left === 1 ? 'day' : 'days'} left</span> : null}</span></span>
      <Snowflake size={15} aria-hidden="true" className="pb-flake" />
    </a>
  );
}

const SEEN_KEY = 'tb-xmas-popup-2026';
export function PromoPopup({ bookHref }) {
  const on = usePromo();
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [thanks, setThanks] = useState(false);
  const left = useDaysLeft();
  const ctaRef = useRef(null);
  useEffect(() => {
    if (!on) return;
    let seen = false;
    try { seen = sessionStorage.getItem(SEEN_KEY) === '1'; } catch { /* storage blocked */ }
    if (seen) return;
    const t = setTimeout(() => setOpen(true), 1400);
    return () => clearTimeout(t);
  }, [on]);
  const close = () => {
    try { sessionStorage.setItem(SEEN_KEY, '1'); } catch { /* storage blocked */ }
    setClosing(true);
    setTimeout(() => { setOpen(false); setClosing(false); }, 320);
  };
  const thankYou = () => { if (thanks) return; setThanks(true); setTimeout(close, 900); };
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    ctaRef.current?.focus({ preventScroll: true });
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  if (!on || !open) return null;
  return (
    <div className={'promo-overlay' + (closing ? ' closing' : '')} onClick={close}>
      <div className="promo-card" role="dialog" aria-modal="true" aria-labelledby="promo-title" onClick={(e) => e.stopPropagation()}>
        <div className="promo-ornament" aria-hidden="true"><i /><span /></div>
        <div className="promo-snow" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--x': ((i * 37) % 100) + '%', '--d': (6 + (i % 5)) + 's', '--delay': -((i * 0.9) % 7) + 's', '--s': (6 + (i % 4) * 3) + 'px' }} />)}</div>
        <button type="button" className="promo-close" aria-label="Close" onClick={close}><X size={20} /></button>
        <p className="promo-eyebrow">HAPPY HOLIDAYS FROM BRUCE &amp; ELENA</p>
        <h2 id="promo-title"><em>Welcome!</em></h2>
        <p className="promo-lead">This Christmas season we’re taking</p>
        <p className="promo-amount"><span>$</span>{PROMO.amount}<small>OFF</small></p>
        <p className="promo-lead">every booking. Our gift to you.</p>
        <p className="promo-ends"><Gift size={16} aria-hidden="true" /> Ends {PROMO.endsLong}{left ? <> · <b>{left} {left === 1 ? 'day' : 'days'} left</b></> : null}</p>
        <button type="button" ref={ctaRef} className={'promo-cta' + (thanks ? ' thanked' : '')} onClick={thankYou}>
          <Heart size={18} aria-hidden="true" className="promo-heart" /> {thanks ? 'Happy holidays!' : 'Thank you!'}
          {thanks && <span className="promo-burst" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--a': (i * 360 / 14) + 'deg', '--c': ['#f3d79c', '#ffffff', '#e2475a'][i % 3] }}>{i % 2 ? '✦' : '♥'}</i>)}</span>}
        </button>
        <p className="promo-fine">The discount is already in our prices. Nothing to enter.</p>
      </div>
    </div>
  );
}

// Gentle snowfall for the hero while the sale runs (decorative, skipped for reduced motion).
export function HeroSnow() {
  const on = usePromo();
  if (!on) return null;
  return <div className="hero-snow" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--x': ((i * 53 + 7) % 100) + '%', '--d': (9 + (i % 6) * 1.6) + 's', '--delay': -((i * 1.7) % 12) + 's', '--s': (5 + (i % 4) * 3) + 'px', '--o': 0.35 + (i % 3) * 0.15 }} />)}</div>;
}

const CONFETTI_COLORS = ['#b59053', '#dfc28b', '#540f20', '#8a1c35', '#f3e3c3', '#c8414f', '#2f6b4f'];
function Confetti() {
  return <div className="confetti" aria-hidden="true">{Array.from({ length: 46 }, (_, i) => <i key={i} style={{ '--x': ((i * 41) % 100) + '%', '--c': CONFETTI_COLORS[i % CONFETTI_COLORS.length], '--r': ((i * 67) % 360) + 'deg', '--d': (1.9 + (i % 5) * 0.35) + 's', '--delay': ((i % 9) * 0.06) + 's', '--drift': (((i * 29) % 120) - 60) + 'px', '--w': (6 + (i % 3) * 3) + 'px' }} />)}</div>;
}

const prettyDate = (v) => (v ? new Date(v + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Save the date');

// The "request sent" screen: camera flash, confetti and a photo strip printing out of the booth.
export function BookingSuccess({ summary, sent, d, total, pkgName, hoursText, screenImg, onReset, phone, phoneTel, instagram }) {
  const on = usePromo();
  const ref = useRef(null);
  const first = (d.name || '').trim().split(/\s+/)[0];
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.5) el.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, []);
  const email = sent.mode === 'email';
  return (
    <div className="booking-success party" role="status" ref={ref}>
      <div className="camera-flash" aria-hidden="true" />
      <Confetti />
      <div className="party-strip-wrap" aria-hidden="true">
        <div className="party-printer"><span className="party-slot" /><span className="party-light" /></div>
        <div className="party-strip">
          {[['Welcome', first || 'Friend'], ['Celebrating', d.event || 'Your event'], ['Save the date', prettyDate(d.date)]].map(([top, main], i) => (
            <div className="party-frame" key={i} style={{ '--i': i, backgroundImage: `url(${screenImg})` }}><span>{top}</span><strong>{main}</strong></div>
          ))}
          <p className="party-strip-foot">Treasure Booths ✦</p>
        </div>
      </div>
      <div className="party-copy">
        <p className="eyebrow"><PartyPopper size={16} aria-hidden="true" /> {email ? 'REQUEST RECEIVED' : 'ONE LAST TAP'}</p>
        <h3>{email ? <>Yay{first ? ', ' + first : ''}!<br /><em>Your request is in.</em></> : <>Almost there!<br /><em>Just tap send.</em></>}</h3>
        {email
          ? <p>Your celebration just landed in our inbox. Bruce &amp; Elena will reach out by email or text to talk through your date and details. No payment is due now.</p>
          : <p>Your messages app should open with your request ready to send. If it didn’t, text us at <a href={'tel:' + phoneTel}>{phone}</a>.</p>}
        <div className="party-summary">
           {summary&&<p style={{whiteSpace:'pre-line',overflowWrap:'anywhere'}}>{summary}</p>}<div><span>Package</span><strong>{pkgName}</strong></div>
          <div><span>Hours</span><strong>{hoursText}</strong></div>
          <div><span>Your price</span><strong>{on && <s className="was"><span className="sr-only">Regular price </span>{money(regularPrice(total))}</s>}{money(total)}</strong></div>
        </div>
        {on && <p className="party-promo"><Gift size={17} aria-hidden="true" /> Christmas sale price included. You save ${PROMO.amount}!</p>}
        <ol className="party-steps">
          <li className="done"><span><Check size={15} /></span>Request sent</li>
          <li><span><Mail size={14} /></span>We reach out</li>
          <li><span><Camera size={14} /></span>Party time!</li>
        </ol>
        <p className="bk-contact-line">Can’t wait? Call or text <a href={'tel:' + phoneTel}>{phone}</a> or message <a href={'https://instagram.com/' + instagram} target="_blank" rel="noopener noreferrer">@{instagram}</a>.</p>
        <button type="button" className="text-link" onClick={onReset}>Plan another event <ArrowRight size={16} /></button>
      </div>
    </div>
  );
}

// Thin gold line under the header that fills as the visitor scrolls.
export function ScrollProgress() {
  const ref = useRef(null);
  useEffect(() => {
    let raf = 0;
    const update = () => { raf = 0; const el = ref.current; if (!el) return; const max = document.documentElement.scrollHeight - window.innerHeight; el.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ')'; };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return <div className="scroll-progress" ref={ref} aria-hidden="true" />;
}

// Wraps a price in a hand-drawn circle that draws itself (CSS animates the path).
export function Circled({ children }) {
  return (
    <span className="circled">
      {children}
      <svg className="circle-draw" viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M100 6 C160 5 195 22 194 42 C193 64 150 76 98 75 C46 74 6 62 6 41 C6 20 44 7 104 8" /></svg>
    </span>
  );
}
