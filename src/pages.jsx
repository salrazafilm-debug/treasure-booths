import React from 'react';
import { ArrowRight, ArrowUpRight, Check, Heart, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { PageShell, BookingSection, FaqBlock, asset, PHONE, PHONE_TEL, Legal } from './app.jsx';
import { SITE, PRICING, PROMO, HOURS, hourLabel, money, PRINTS_FEATURES, DIGITAL_FEATURES } from './data/site.js';
import { usePromo, Was, Circled } from './promo.jsx';
import { CardHead } from './cardart.jsx';
import { STATES, STATE_ORDER, TOP_COUNTIES, DC, DC_NEIGHBORHOODS, citiesByState, countiesFor, nearbyCities, cityLabel, countyPhrase } from './data/locations.js';
import { OCCASION_PAGES, occasionPath, cityIntro, hubIntro, ALL_FAQS, HOME_FAQS, EXTRA_FAQS } from './data/content.js';

function Crumbs({ items }) {
  if (!items || !items.length) return null;
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>{items.map(([label, href], i) => <li key={label}>{href && i < items.length - 1 ? <a href={href}>{label}</a> : <span aria-current={i === items.length - 1 ? 'page' : undefined}>{label}</span>}</li>)}</ol>
    </nav>
  );
}

// A place with its own page is a link; every other place we serve is named as plain text.
function Place({ c, withState = false }) {
  const label = withState ? `${c.name}, ${c.state}` : c.name;
  return <li>{c.page ? <a href={c.path}>{label}</a> : <span className="chip-static">{label}</span>}</li>;
}

function CountiesServed({ heading = 'Counties we serve' }) {
  return (
    <div className="also-serving" data-reveal>
      <h3>{heading}</h3>
      <ul className="chips">
        {TOP_COUNTIES.map((c) => <li key={c.name}><span className="chip-static">{c.name}, {c.state}</span></li>)}
        <li><span className="chip-more">and many more!</span></li>
      </ul>
    </div>
  );
}

function PageHero({ crumbs, h1, intro, cta = true }) {
  return (
    <section className="page-hero">
      <div className="wrap">
        <Crumbs items={crumbs} />
        <h1>{h1}</h1>
        <p className="page-intro">{intro}</p>
        {cta && <div className="page-cta"><a className="book-now" href="#book">Book now <ArrowRight size={22} /></a><a className="text-link" href={'tel:' + PHONE_TEL}>Or call / text {PHONE}</a></div>}
      </div>
    </section>
  );
}

function PackageCards({ heading = 'Photo booth packages', lead }) {
  const promo = usePromo();
  return (
    <section className="packages compact wrap section">
      <div className="center-heading" data-reveal><h2>{heading}</h2>{lead && <p>{lead}</p>}</div>
      <div className="pricing-grid" data-reveal>
        {['prints', 'digital'].map((kind) => {
          const p = PRICING[kind]; const print = kind === 'prints';
          return (
            <article key={kind} className={'price-card ' + (print ? 'price-dark' : '') + (promo ? ' on-sale' : '')}>
              {promo && <span className="sale-tag">Christmas sale · Save ${PROMO.amount}</span>}
              <CardHead kind={kind} name={p.name} />
              <div className="starting-price"><span className="from">Starting at</span><Was value={p.tiers[1]} on={promo} /><Circled><strong>{money(p.tiers[1])}</strong></Circled><span>/ {hourLabel(3)}</span></div>
              <p className="travel-note">+ travel cost based on your event location</p>
              <ul>{(print ? PRINTS_FEATURES : DIGITAL_FEATURES).map((f) => <li key={f}><Check size={17} />{f}</li>)}</ul>
              <a className={'card-book ' + (print ? 'light' : 'dark')} href="#book">Book {print ? 'prints' : 'digital'}</a>
            </article>
          );
        })}
      </div>
      <p className="pricing-more" data-reveal><a className="text-link" href="/pricing/">See every hour and price <ArrowRight size={17} /></a></p>
    </section>
  );
}

function OccasionLinks({ place }) {
  return (
    <section className="page-section section">
      <div className="wrap">
        <div className="center-heading" data-reveal><h2>{place ? `Photo booths for every ${place} celebration` : 'Photo booths for every celebration'}</h2></div>
        <ul className="occ-links" data-reveal>
          {OCCASION_PAGES.map((o) => (
            <li key={o.key}><a href={occasionPath(o)}><strong>{o.label}</strong><span>{o.short} photo booth rental{place ? ` in ${place}` : ''}</span><ArrowUpRight size={16} /></a></li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function CityPage({ route }) {
  const c = route.city;
  const isDC = route.type === 'dc';
  const place = isDC ? 'Washington, DC' : cityLabel(c);
  const near = isDC ? [] : nearbyCities(c, 10);
  return (
    <PageShell hasBook>
      <main>
        <PageHero crumbs={route.crumbs} h1={`Photo Booth Rental in ${place}`} intro={isDC ? 'Treasure Booths brings photo booth rentals to events all over Washington, DC. From rowhouse parties to ballrooms and rooftops, our booth comes to you with a ring light, a white backdrop, unlimited sessions and your choice of instant sharing or printed strips.' : cityIntro(c, route.index)} />
        <PackageCards heading={`Photo booth packages in ${isDC ? 'DC' : c.name}`} lead="Every booking includes unlimited photo sessions and a white backdrop." />
        <section className="page-section areas-block section">
          <div className="wrap">
            <div className="center-heading" data-reveal><h2>{isDC ? 'Serving all of Washington, DC' : `Serving ${countyPhrase(c)} and nearby`}</h2></div>
            {isDC ? (
              <>
                <p className="areas-lead" data-reveal>We work events across the District, including {DC_NEIGHBORHOODS.slice(0, -1).join(', ')} and {DC_NEIGHBORHOODS[DC_NEIGHBORHOODS.length - 1]}. Not sure we cover your venue? Share the address in the booking form and we’ll confirm.</p>
                <p className="areas-lead" data-reveal>Nearby: <a href={STATES.MD.path}>Maryland</a> · <a href={STATES.VA.path}>Virginia</a> · <a href="/service-areas/">all service areas</a></p>
                <CountiesServed />
              </>
            ) : (
              <>
                <p className="areas-lead" data-reveal>{c.name} is part of {c.region}, one of the areas Treasure Booths serves. We also work events in these nearby places:</p>
                <ul className="chips" data-reveal>{near.map((n) => <li key={n.slug}><a href={n.path}>{n.name}, {n.state}</a></li>)}</ul>
                <CountiesServed />
                <p className="areas-lead" data-reveal><a href={STATES[c.state].path}>All {STATES[c.state].name} service areas</a> · <a href="/service-areas/">Every place we serve</a></p>
              </>
            )}
          </div>
        </section>
        <FaqBlock items={route.faqs} eyebrow="GOOD TO KNOW" title={<>Questions about<br /><em>{isDC ? 'DC events' : c.name + ' events'}.</em></>} />
        <BookingSection title={<>Book your {isDC ? 'DC' : c.name}<br /><em>photo booth.</em></>}><p>Send your details and we’ll reply by email or text. No payment due now.</p></BookingSection>
        <OccasionLinks place={isDC ? 'DC' : c.name} />
      </main>
    </PageShell>
  );
}

export function HubPage({ route }) {
  const code = route.code; const st = STATES[code];
  const counties = countiesFor(code);
  return (
    <PageShell hasBook>
      <main>
        <PageHero crumbs={route.crumbs} h1={code === 'VA' ? 'Photo Booth Rental in Northern Virginia (NOVA) & Virginia' : `Photo Booth Rental in ${st.name}`} intro={hubIntro(code)} />
        <section className="page-section areas-block section">
          <div className="wrap">
            <div className="center-heading" data-reveal><h2>Where we serve in {st.name}</h2><p>{citiesByState(code).length} cities across {counties.length} {code === 'VA' ? 'counties and cities' : 'counties'}.</p></div>
            {counties.map((g) => (
              <div className="county-block" id={g.slug} key={g.county} data-reveal>
                <h3>{g.county}, {code}</h3>
                <ul className="chips">{g.cities.map((c) => <Place key={c.slug} c={c} />)}</ul>
              </div>
            ))}
            <CountiesServed />
          </div>
        </section>
        <PackageCards heading={`Photo booth packages in ${st.name}`} lead="Every booking includes unlimited photo sessions and a white backdrop." />
        <FaqBlock items={route.faqs} eyebrow="GOOD TO KNOW" title={<>Questions about<br /><em>{st.name}.</em></>} />
        <BookingSection title={<>Book your {st.name}<br /><em>photo booth.</em></>}><p>Send your details and we’ll reply by email or text. No payment due now.</p></BookingSection>
        <OccasionLinks place={st.name} />
      </main>
    </PageShell>
  );
}

export function AreasPage({ route }) {
  return (
    <PageShell hasBook>
      <main>
        <PageHero crumbs={route.crumbs} h1="Photo Booth Rental Service Areas" intro="Treasure Booths serves Washington, DC, the biggest counties across Maryland and Virginia, and many more communities. Our largest cities have their own pages below. If you don’t see yours, share your venue address in the booking form and we’ll confirm." />
        <section className="page-section areas-block section">
          <div className="wrap">
            {STATE_ORDER.map((code) => (
              <div className="state-block" key={code} data-reveal>
                <h2><a href={STATES[code].path}>{code === 'DC' ? 'Washington, DC' : STATES[code].name}</a></h2>
                {code === 'DC' ? <ul className="chips"><li><a href={DC.path}>Washington, DC</a></li></ul> : countiesFor(code).map((g) => (
                  <div className="county-block" key={g.county}>
                    <h3>{g.county}</h3>
                    <ul className="chips">{g.cities.map((c) => <Place key={c.slug} c={c} withState />)}</ul>
                  </div>
                ))}
              </div>
            ))}
            <CountiesServed />
          </div>
        </section>
        <BookingSection title={<>Book your<br /><em>photo booth.</em></>}><p>Send your details and we’ll reply by email or text. No payment due now.</p></BookingSection>
      </main>
    </PageShell>
  );
}

export function PricingPage({ route }) {
  const P = PRICING.prints.tiers; const D = PRICING.digital.tiers;
  const promo = usePromo();
  return (
    <PageShell hasBook>
      <main>
        <PageHero crumbs={route.crumbs} h1="Photo Booth Rental Prices in DC, Maryland & Virginia" intro="Simple, upfront pricing with no surprises. Choose Prints + Digital Treasures or Digital Photos Only, then pick 2, 3, 4 or 5+ hours. A white backdrop is included with every booking." />
        <section className="page-section section">
          <div className="wrap">
            <div className="center-heading" data-reveal><h2>Every package and hour</h2></div>
            <div className="table-wrap" data-reveal>
              <table className="price-table">
                <caption>Photo booth rental prices by package and hours{promo && <span className="table-sale"> · Christmas sale: ${PROMO.amount} off every booking through {PROMO.endsLong}</span>}</caption>
                <thead><tr><th scope="col">Hours</th><th scope="col">Prints + Digital Treasures</th><th scope="col">Digital Photos Only</th></tr></thead>
                <tbody>{HOURS.map((h, i) => <tr key={h}><th scope="row">{hourLabel(h)}{h === 5 ? ' · flexible finish' : ''}</th><td><Was value={P[i]} on={promo} />{money(P[i])}</td><td><Was value={D[i]} on={promo} />{money(D[i])}</td></tr>)}</tbody>
              </table>
            </div>
            <p className="areas-lead" data-reveal>With 5+ hours, you pay one flat rate. Treasure Booths decides when to wrap up after the first five hours. Travel cost, based on your event location, is added to the package price. We confirm the exact amount with you before you book.</p>
          </div>
        </section>
        <section className="page-section section">
          <div className="wrap two-col">
            <div data-reveal><h2>Prints + Digital Treasures</h2><p>Unlimited photo prints for everyone to treasure the memory forever, with digital copies included.</p><ul className="check-list">{PRINTS_FEATURES.map((f) => <li key={f}><Check size={17} />{f}</li>)}</ul></div>
            <div data-reveal><h2>Digital Photos Only</h2><p>All the memories, straight to your phone.</p><ul className="check-list">{DIGITAL_FEATURES.map((f) => <li key={f}><Check size={17} />{f}</li>)}</ul></div>
          </div>
        </section>
        <section className="page-section section">
          <div className="wrap prose" data-reveal>
            <h2>Backdrops</h2>
            <p>A white backdrop is included with every booking. You can bring your own backdrop, or ask us about a specific color. Just tell us in the booking form.</p>
          </div>
        </section>
        <FaqBlock items={[EXTRA_FAQS[0], HOME_FAQS[1], HOME_FAQS[2], HOME_FAQS[3]]} eyebrow="PRICING QUESTIONS" title={<>Questions about<br /><em>pricing.</em></>} />
        <BookingSection title={<>Ready to book?<br /><em>Send your details.</em></>}><p>No payment due now. We’ll reply by email or text to confirm your date.</p></BookingSection>
      </main>
    </PageShell>
  );
}

export function AboutPage({ route }) {
  return (
    <PageShell hasBook>
      <main>
        <PageHero crumbs={route.crumbs} h1="Who We Are" intro="We are soulmates who dreamed up Treasure Booths together. We believe a celebration should be more than an event that gets thrown. It should be one you treasure forever." />
        <section className="page-section section">
          <div className="wrap why-layout">
            <figure className="why-photo" data-reveal>
              <img src={asset('/bruce-and-elena.webp')} alt="Bruce and Elena, the founders of Treasure Booths, smiling together" width="800" height="1042" loading="lazy" />
              <figcaption>Bruce &amp; Elena<span>Founders of Treasure Booths</span></figcaption>
            </figure>
            <div className="why-copy" data-reveal>
              <h2>Photos to treasure, forever</h2>
              <p>That’s why we bring the booth: so everyone can keep a memory forever, in photos, digital or prints. Treasure Booths serves weddings, birthdays, graduations, reunions and parties across Washington, DC, Maryland and Virginia.</p>
              <p className="why-quote">Treasure the memory.<br /><em>Keep it forever.</em></p>
              <h3 className="why-subtitle">Why choose us</h3>
              <ul className="why-points">
                {[[Sparkles, 'Best pricing', 'Simple, upfront prices. No surprises.'], [ShieldCheck, 'Honesty', 'Respect and transparency come first.'], [Mail, 'Communication', 'You’re always in the loop.'], [Heart, 'People first', 'You and your guests come before everything.']].map(([Icon, title, text]) => (
                  <li key={title}><Icon size={22} strokeWidth={1.4} /><div><h3>{title}</h3><p>{text}</p></div></li>
                ))}
              </ul>
            </div>
          </div>
        </section>
        <BookingSection title={<>Let’s make your event<br /><em>one to treasure.</em></>}><p>Send your details and we’ll reply by email or text. No payment due now.</p></BookingSection>
        <OccasionLinks />
      </main>
    </PageShell>
  );
}

export function FaqPage({ route }) {
  return (
    <PageShell hasBook>
      <main>
        <PageHero crumbs={route.crumbs} h1="Photo Booth Rental FAQs" intro="Everything to know about booking Treasure Booths: pricing, prints vs digital, backdrops, travel and what to expect at your event." />
        <FaqBlock items={ALL_FAQS} eyebrow="A FEW GOOD QUESTIONS" title={<>The details,<br /><em>before the flash.</em></>} />
        <BookingSection title={<>Still have questions?<br /><em>Send us your date.</em></>}><p>Or call / text <a href={'tel:' + PHONE_TEL}>{PHONE}</a>, or message <a href={SITE.instagramUrl} target="_blank" rel="noopener noreferrer">@{SITE.instagram}</a>.</p></BookingSection>
      </main>
    </PageShell>
  );
}

export function BookPage({ route }) {
  return (
    <PageShell hasBook>
      <main>
        <PageHero crumbs={route.crumbs} h1="Book a Photo Booth Rental" intro="Choose Prints or Digital Only, pick your hours and backdrop, and send your event details. No payment is due when you send the form. We’ll reply by email or text." cta={false} />
        <BookingSection title={<>Request your<br /><em>date.</em></>} />
      </main>
    </PageShell>
  );
}

export function OccasionPage({ route }) {
  const o = route.occasion;
  return (
    <PageShell hasBook>
      <main>
        <PageHero crumbs={route.crumbs} h1={o.h1} intro={o.intro} />
        {o.sections.map(([h2, paras]) => (
          <section className="page-section section" key={h2}>
            <div className="wrap prose" data-reveal><h2>{h2}</h2>{paras.map((t) => <p key={t}>{t}</p>)}</div>
          </section>
        ))}
        <PackageCards heading={`${o.short} photo booth packages`} lead="Every booking includes unlimited photo sessions and a white backdrop." />
        <section className="page-section areas-block section">
          <div className="wrap">
            <div className="center-heading" data-reveal><h2>Where we serve</h2></div>
            <ul className="chips" data-reveal>{STATE_ORDER.map((code) => <li key={code}><a href={STATES[code].path}>{o.short} photo booth rental in {STATES[code].name}</a></li>)}</ul>
          </div>
        </section>
        <FaqBlock items={o.faqs} eyebrow="GOOD TO KNOW" title={<>{o.short} photo booth<br /><em>questions.</em></>} />
        <BookingSection title={<>Book your {o.short.toLowerCase()}<br /><em>photo booth.</em></>}><p>Send your details and we’ll reply by email or text. No payment due now.</p></BookingSection>
      </main>
    </PageShell>
  );
}

export function NotFoundPage() {
  return (
    <PageShell>
      <main>
        <PageHero crumbs={[]} h1="Page not found" intro="We couldn’t find that page. Try one of these instead." cta={false} />
        <section className="page-section section"><div className="wrap prose"><ul className="chips"><li><a href="/">Home</a></li><li><a href="/pricing/">Pricing</a></li><li><a href="/service-areas/">Service areas</a></li><li><a href="/book/">Book now</a></li></ul></div></section>
      </main>
    </PageShell>
  );
}

export { Legal };
