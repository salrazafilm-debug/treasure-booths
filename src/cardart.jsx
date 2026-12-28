import React from 'react';
import { Download, Heart } from 'lucide-react';
import { PRINTS_FEATURES, DIGITAL_FEATURES } from './data/site.js';
import { Print } from './Extras.jsx';

export function CardHead({kind,name}) {
  const prints = kind === 'prints';
  return <>
    <header className="treasure-head">
      <div><h3>{name}</h3>
        <p>Photo booth +<br/>{prints ? 'Prints & digital' : 'Digital only'}</p>
        <Heart size={18} aria-hidden="true"/>
      </div>
      <div className="treasure-art" aria-hidden="true">
        {prints ? <><Print index={1}/><img src="/bruce-elena-strip.webp" alt=""/></> :
          <span className="download-phone"><span><Download size="68%" strokeWidth={2.2}/></span></span>}
      </div>
    </header>
    <ul className="included-list">
      {(prints ? PRINTS_FEATURES : DIGITAL_FEATURES).map((item,index) =>
        <li key={item}><svg style={{"--step":index}} aria-hidden="true" width="24" height="24" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
            <path pathLength="100" d="M3 13 Q6 15 9 20 Q15 11 23 5"/>
          </svg>
          {item.startsWith('Unlimited ') ? <strong><b>Unlimited</b> {item.slice(10)}</strong> : item}
        </li>)}
    </ul>
    <small className="color-note">*White is included. Other colors may cost extra.</small>
  </>;
}
