import React from 'react';
import { PACKAGE_COPY } from './data/site.js';

const HEART = 'M28 34C17 27 18.5 17.5 24.6 18.2C26.6 18.4 27.6 19.9 28 21.2C28.4 19.9 29.4 18.4 31.4 18.2C37.5 17.5 39 27 28 34Z';

// A 2x6 photo strip of three frames with a heart in each, like the strips in the Treasure Booths logo.
function Strip({ className }) {
  return (
    <svg className={'art-strip ' + className} viewBox="0 0 56 150" aria-hidden="true">
      <rect className="strip-paper" x="0" y="0" width="56" height="150" rx="3" />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(0 ${i * 46})`}>
          <rect className="strip-frame" x="6" y="6" width="44" height="40" rx="1.5" />
          <path className="strip-heart" style={{ '--i': i }} d={HEART} />
        </g>
      ))}
    </svg>
  );
}
const SPARK = 'M10 0C10.8 5.6 14.4 9.2 20 10C14.4 10.8 10.8 14.4 10 20C9.2 14.4 5.6 10.8 0 10C5.6 9.2 9.2 5.6 10 0Z';
function Sparkle({ className }) {
  return <svg className={'art-spark ' + className} viewBox="0 0 20 20" aria-hidden="true"><path d={SPARK} /></svg>;
}

function PrintsArt() {
  return (
    <div className="card-art prints-art" aria-hidden="true">
      <span className="art-lines left"><i /><i /><i /></span>
      <Strip className="s1" />
      <Strip className="s2" />
      <span className="art-lines right"><i /><i /><i /></span>
      <Sparkle className="k1" /><Sparkle className="k2" /><Sparkle className="k3" />
    </div>
  );
}

function DigitalArt() {
  return (
    <div className="card-art digital-art" aria-hidden="true">
      <svg className="art-phone" viewBox="0 0 70 124">
        <rect className="phone-body" x="1.5" y="1.5" width="67" height="121" rx="12" />
        <rect className="phone-screen" x="7" y="12" width="56" height="94" rx="4" />
        <rect className="phone-photo" x="13" y="20" width="44" height="40" rx="2" />
        <path className="phone-heart" transform="translate(7 15)" d={HEART} />
        <rect className="phone-line" x="13" y="68" width="30" height="4" rx="2" />
        <rect className="phone-line" x="13" y="77" width="22" height="4" rx="2" />
        <rect className="phone-btn" x="13" y="88" width="44" height="11" rx="5.5" />
        <rect className="phone-notch" x="27" y="5" width="16" height="3" rx="1.5" />
      </svg>
      <span className="float-hearts"><i>♥</i><i>♥</i><i>♥</i></span>
      <Sparkle className="k1" /><Sparkle className="k2" />
    </div>
  );
}

// Top of a package card: eyebrow, name, what's included, a one-line description and the illustration.
export function CardHead({ kind, name }) {
  const c = PACKAGE_COPY[kind];
  const print = kind === 'prints';
  return (
    <div className="card-head">
      <div className="card-head-text">
        <span className="package-type">{c.eyebrow}</span>
        <h3>{name}</h3>
        <span className={'pkg-chip ' + kind}>{c.chip}</span>
        <p className="pkg-desc">{c.desc}</p>
      </div>
      {print ? <PrintsArt /> : <DigitalArt />}
    </div>
  );
}
