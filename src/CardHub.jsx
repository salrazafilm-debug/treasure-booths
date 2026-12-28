import React, { useRef, useState } from 'react';
import { ChevronRight, Globe, Heart, Instagram, Phone } from 'lucide-react';
import { Booking, PriceCard, asset } from './app.jsx';
import { Print } from './Extras.jsx';
import { SITE, PRICING } from './data/site.js';
import './card-hub.css';

function Booth() {
  // Trace the booth in the original 393:600 photo, leaving the ring center open.
  return <svg className="hub-booth" viewBox="126 10 141 380" role="img" aria-label="Our wooden photo booth with ring light">
    <clipPath id="hub-booth-shape">
      <path clipRule="evenodd" d="M196 15a63 63 0 1 0 .1 0Z M196 36a45 43 0 1 1-.1 0Z"/>
      <path d="M180 139h33l-11 8v22h-12v-22Z M179 315h36v187q30 0 30 16l3 20q0 19-17 19h-72q-18-2-15-21l4-20q1-14 31-14Z"/>
      <rect x="148" y="169" width="97" height="146" rx="25"/>
      <rect x="151" y="551" width="16" height="18" rx="6"/>
      <rect x="226" y="551" width="16" height="18" rx="6"/>
    </clipPath>
    <image href={asset('/booth-full.webp')} width="393" height="600" preserveAspectRatio="none" clipPath="url(#hub-booth-shape)"/>
    <rect x="166" y="215" width="60" height="78" rx="2" fill="#fff2dd" stroke="#ffd990"/>
    <image href={asset('/hub-logo.png')} x="168" y="237" width="56" height="32"/>
  </svg>;
}

function Contacts() {
  return <nav className="hub-links" aria-label="Contact Treasure Booths">
    <a href={'tel:' + SITE.phoneTel}><Phone fill="currentColor"/>Call now</a>
    <a href="/"><Globe/>Visit website</a>
    <a className="hub-social" href={SITE.instagramUrl}>
      <Instagram className="hub-ig"/><strong>Instagram</strong>@{SITE.instagram}<ChevronRight/>
    </a>
    <a className="hub-social" href="https://www.tiktok.com/@treasurebooths">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="black" d="M14 2h4q0 5 5 5v4q-3 0-5-1.7V16a7 7 0 1 1-8-7v4a3 3 0 1 0 4 3Z"/></svg>
      <strong>TikTok</strong>@treasurebooths<ChevronRight/>
    </a>
  </nav>;
}

export function CardHub() {
  const [hours, setHours] = useState(3);
  const [choice, setChoice] = useState(null);
  const formTitle = useRef(null);
  function book(kind) {
    setChoice(kind);
    requestAnimationFrame(() => {
      formTitle.current.focus({ preventScroll: true });
      formTitle.current.scrollIntoView();
    });
  }

  return <main className="card-hub">
    <div className="hub-intro">
      <img className="hub-logo" src={asset('/hub-logo.png')} alt="Treasure Booths" width="856" height="351"/>
      <div className="hub-scene">
        <Booth/>
        <Print index={1}/><Print index={0}/>
        <div className="hub-glints" aria-hidden="true">
          {[[4,18],[38,4],[61,11],[92,14],[3,68],[38,82],[72,91],[96,58],[13,91],[51,92],[82,6],[43,45]].map(([x,y],i) =>
            <i key={i} style={{left:x+'%',top:y+'%',animationDelay:-(i*1.73)+'s',animationDuration:(6+i%4)+'s'}}/>
          )}
          <Heart/><Heart/><Heart/>
        </div>
      </div>
      <p className="hub-rule">DC · Maryland · Virginia</p>
      <a className="hub-cta" href="#packages">Book now</a>
      <Contacts/>
      <h1 className="hub-rule hub-rentals">Photo Booth Rentals</h1>
    </div>
    <section className="hub-options" id="packages" aria-labelledby="hub-title">
      <h2 id="hub-title">Find Your Package</h2>
      <p>Made for your celebration.</p>
      <div className="pricing-grid">
        {['prints', 'digital'].map(kind => <PriceCard key={kind} kind={kind} pricing={PRICING}
          hours={hours} setHours={setHours} onBook={book}/>)}
      </div>
    </section>
    {choice && <section id="book" className="booking-section section">
      <div className="wrap">
        <div className="center-heading"><h2 tabIndex={-1} ref={formTitle}>Request your date</h2></div>
        <Booking pricing={PRICING} choice={choice} setChoice={setChoice} hours={hours} setHours={setHours}/>
      </div>
    </section>}
  </main>;
}
