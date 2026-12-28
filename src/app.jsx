import { animatePackage } from './packageReveal.js';
import { HomeCurtain } from "./Curtain.jsx";
import Extras,{details,extraTotal,track,Portfolio,Guestbook} from './Extras.jsx';
import { occasions as choices, times } from './lib/booking.js';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, ArrowRight, Camera, CalendarDays, Check, ChevronLeft, ChevronRight, Menu, X, Sparkles, Download, Printer, Image, Heart, MapPin, Clock3, ShieldCheck, Plus, Minus, LogOut, LockKeyhole, Smartphone, Send, User, Mail, Phone, Maximize2, ChevronDown } from 'lucide-react';
import './style.css';
import '@fontsource-variable/manrope';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/figtree';
import './fonts.css';
import './refinements.css';
import './immersive.css';
import './booking.css';
import './refresh.css';
import './pages.css';
import './design.css';
import './promo.css';
import './cardart.css';
import { SITE, PRICING, PROMO, money, hourLabel, regularPrice, PRINTS_FEATURES, DIGITAL_FEATURES } from './data/site.js';
import { CardHead } from './cardart.jsx';
import { usePromo, Was, PromoBanner, PromoPopup, BookingSuccess, ScrollProgress, Circled } from './promo.jsx';
import { HOME_FAQS, OCCASION_PAGES, occasionPath } from './data/content.js';
import { STATES, STATE_ORDER, CITIES, DC, TOP_COUNTIES, citiesByState } from './data/locations.js';
import { backendReady, saveBookingRequest } from './lib/backend.js';

const localDate=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const prettyDate=v=>new Date(v+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
const asset=path=>`${import.meta.env.BASE_URL}${path.replace(/^\//,'')}`;
function Brand(){return <a href={asset('/')} className="brand" aria-label="Treasure Booths home"><img className="brand-wordmark" src={asset('/hub-logo.png')} alt="Treasure Booths" width="856" height="351"/></a>}
function Button({children,href='#book',className='',...props}){return href?<a className={'button '+className} href={href} {...props}>{children}<ArrowUpRight size={18}/></a>:<button className={'button '+className} {...props}>{children}<ArrowUpRight size={18}/></button>}
const defaultPricing=PRICING;
const occasions=[
{key:'wedding',name:'Your forever starts here.',label:'Weddings',num:'01',text:'A beautiful keepsake from your favorite day.'},
{key:'party',name:'Turn up the good times.',label:'Parties',num:'02',text:'Disco lights, great music, and memories to match.'},
{key:'birthday',name:'Another year. More memories.',label:'Birthdays',num:'03',text:'Make your birthday feel like the main event.'},
{key:'graduation',name:'Here’s to your next chapter.',label:'Graduations',num:'04',text:'Celebrate every milestone worth remembering.'},
{key:'corporate',name:'Everyone, together again.',label:'Reunions & more',num:'05',text:'Reunions, work parties, and every reason to gather.'}
];
function EventImage({item}){return <div className={'event-image event-'+item.key}><img src={asset('/events/'+item.key+'.webp')} alt={item.label+' photo booth rental inspiration'} loading="lazy"/></div>}
const PHONE=SITE.phone,PHONE_TEL=SITE.phoneTel,INSTAGRAM=SITE.instagram;
const FORM_KEY=import.meta.env.VITE_WEB3FORMS_KEY||'b0c8a8d8-454a-447a-b8b1-610ebb494a5a'; // public Web3Forms access key (safe to publish; it only sends to the owner's inbox)
const eventTypes=[...choices,'Other celebration'];
const timeSlots=times.map(label=>({value:label,label}));
function ZoomImage({src,alt,className='',loading,fetchPriority,children,overlay}){
  const [open,setOpen]=useState(false);
  useEffect(()=>{if(!open)return;const onKey=e=>{if(e.key==='Escape')setOpen(false);};document.addEventListener('keydown',onKey);const prev=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.removeEventListener('keydown',onKey);document.body.style.overflow=prev;};},[open]);
  return <><div className={'zoomable '+className}><div className="zoom-stage"><img src={src} alt={alt} loading={loading} fetchPriority={fetchPriority} onClick={()=>setOpen(true)}/>{overlay}</div>{children}<button type="button" className="zoom-btn" onClick={()=>setOpen(true)}><Maximize2 size={15} aria-hidden="true"/> View full booth</button></div>{open&&createPortal(<div className="lightbox" role="dialog" aria-modal="true" aria-label="Full photo booth preview" onClick={()=>setOpen(false)}><button type="button" className="lightbox-close" aria-label="Close preview" autoFocus onClick={()=>setOpen(false)}><X size={22}/></button><div className="zoom-stage lightbox-stage" onClick={e=>e.stopPropagation()}><img src={src} alt={alt}/>{overlay}</div></div>,document.body)}</>}
function BoothScreen({name}){
  const t=name.trim();
  const longest=t?Math.max(...t.split(/\s+/).map(w=>w.length)):1;
  return <div className="screen-mask" aria-hidden="true" style={{backgroundImage:`url(${asset('/booth-screen.webp')})`}}><span className="screen-welcome">Welcome</span>{t&&<strong style={{fontSize:Math.min(3.6,17/longest)+'cqw'}}>{t}</strong>}</div>}
function Field({icon:Icon,label,className='',onClick,children}){return <label className={'bk-field '+className} onClick={onClick}><Icon size={18} aria-hidden="true"/><span className="sr-only">{label}</span>{children}</label>}
function Booking({pricing,choice,setChoice,hours,setHours}){
  const [backdrop,setBackdrop]=useState('white');
  const [hoursOpen,setHoursOpen]=useState(false);
  const [minDate,setMinDate]=useState('');
  useEffect(()=>{setMinDate(today());},[]);
  const [d,setD]=useState({name:'',email:'',phone:'',date:'',time:'6:00 PM',event:'Wedding',other:'',venue:'',backdropNote:'',notes:'',consent:false,botcheck:''});
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const [sent,setSent]=useState(null);
  const promo=usePromo();
  const set=(k,v)=>setD(x=>({...x,[k]:v}));
  const pkg=pricing[choice];
  const base=pkg.tiers[hours-2],total=base+extraTotal(d);
  const summary=details(d),notes=[summary,d.notes].filter(Boolean).join('\n');
  const timeLabel=timeSlots.find(t=>t.value===d.time)?.label||d.time;
  const occasion=d.event==='Other celebration'?d.other.trim():d.event;
  const backdropText=backdrop==='white'?'White (included)':'Custom'+(d.backdropNote?': '+d.backdropNote:'');
  const message=['Hi Treasure Booths! I’d like to request a booking.','Name: '+d.name,'Email: '+d.email,'Phone: '+d.phone,'Package: '+pkg.name+' ('+(choice==='prints'?'with prints':'digital only')+'), '+hourLabel(hours)+' — '+money(total),'Backdrop: '+backdropText,'Event: '+occasion+(d.date?' on '+d.date:'')+' at '+timeLabel,'Location: '+d.venue,notes&&'Notes: '+notes].filter(Boolean).join('\n');
  async function submit(e){
    e.preventDefault();setError('');
    if(d.botcheck){setSent({mode:'email'});return;}
    if(notes.length>2000){setError('Please shorten your additional details by '+(notes.length-2000)+' characters.');return;}
    track('request_started');setPending(true);
    try{
      if(FORM_KEY||backendReady()){
        const promoText=promo?'$'+PROMO.amount+' off applied (regular price '+money(regularPrice(total))+')':null;
        // Two independent channels: the Web3Forms email alert to the business, and the bookings database
        // behind the admin area. When configured, the booking record is required.
        const emailAlert=FORM_KEY?(async()=>{
          const res=await fetch('https://api.web3forms.com/submit',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({access_key:FORM_KEY,subject:'New Treasure Booths request — '+d.name,from_name:'Treasure Booths website',name:d.name,email:d.email,phone:d.phone,package:pkg.name+' ('+(choice==='prints'?'with prints':'digital only')+')',hours:hourLabel(hours),total:money(total)+' + travel',...(promoText?{christmas_sale:promoText}:{}),backdrop:backdropText,event_type:occasion,event_date:d.date,event_time:timeLabel,location:d.venue,notes:notes||'(none)'})});
          const data=await res.json().catch(()=>({}));
          if(!res.ok||!data.success)throw new Error('send failed');
          return true;
        })():Promise.resolve(false);
        const saved=saveBookingRequest({name:d.name,email:d.email,phone:d.phone,event_type:occasion,event_date:d.date,event_time:timeLabel,venue:d.venue,package:choice,hours,quoted_total:total,promo:promoText,backdrop:backdropText,notes:notes||null});
        const results=await Promise.allSettled([emailAlert,saved]);
        if(backendReady()?results[1].status!=='fulfilled'||!results[1].value:!results[0].value)throw new Error('send failed');
        track('request_saved');setSent({mode:'email'});
      }else{
        setSent({mode:'text'});
        window.location.href='sms:'+PHONE_TEL+'?&body='+encodeURIComponent(message);
      }
    }catch{setError('We couldn’t send that just now. Please text or call '+PHONE+' or message @'+INSTAGRAM+' on Instagram.');}
    finally{setPending(false);}
  }
  const reset=()=>{setSent(null);setD(x=>({...x,animated:false,letter:false,style:'',theme:'',date:'',venue:'',notes:'',backdropNote:'',consent:false}));};
  if(sent)return <BookingSuccess sent={sent} d={d} total={total} pkgName={pkg.name} summary={summary} hoursText={hourLabel(hours)} screenImg={asset('/booth-screen.webp')} onReset={reset} phone={PHONE} phoneTel={PHONE_TEL} instagram={INSTAGRAM}/>;
  return <form className="bk" onSubmit={submit}>
    <div className="bk-preview">
      <ZoomImage className="bk-photo" overlay={<div className={d.animated?"xt-motion":""}><BoothScreen name={d.name}/></div>} src={asset('/booth-full.webp')} alt="Treasure Booths wood photo booth with a ring light in front of a white backdrop" loading="lazy">
        <span className="bk-live"><i/> Live preview</span>
        <span className="bk-photo-note">Booth visualization · {backdrop==='white'?'White backdrop included':'Custom backdrop — we’ll confirm it with you'}</span>
      </ZoomImage>
    </div>
    <div className="bk-form">
      <fieldset className="bk-group"><legend>Event details</legend>
        <div className="bk-fields">
          <Field icon={User} label="Your name" className="full"><input required autoComplete="name" maxLength={100} placeholder="Your name *" value={d.name} onChange={e=>set('name',e.target.value)}/></Field>
          <Field icon={Mail} label="Email address" className="full"><input required type="email" autoComplete="email" maxLength={200} placeholder="Email address *" value={d.email} onChange={e=>set('email',e.target.value)}/></Field>
          <Field icon={Phone} label="Phone number" className="full"><input required type="tel" autoComplete="tel" maxLength={30} placeholder="Phone number *" value={d.phone} onChange={e=>set('phone',e.target.value)}/></Field>
          <Field icon={CalendarDays} label="Event date" className={'bk-date'+(d.date?' has-date':'')} onClick={e=>{const i=e.currentTarget.querySelector('input');try{i.showPicker()}catch{}}}><input required type="date" min={minDate||undefined} value={d.date} onChange={e=>set('date',e.target.value)}/>{!d.date&&<span className="bk-date-hint" aria-hidden="true">Click to choose date</span>}</Field>
          <Field icon={Clock3} label="Event start time"><select required value={d.time} onChange={e=>set('time',e.target.value)}>{timeSlots.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></Field>
          <Field icon={Sparkles} label="Event type" className="full"><select value={d.event} onChange={e=>set('event',e.target.value)}>{eventTypes.map(x=><option key={x}>{x}</option>)}</select></Field>
          {d.event==='Other celebration'&&<Field icon={Sparkles} label="Custom occasion" className="full"><input required pattern=".*\S.*" placeholder="What are you celebrating?" maxLength={60} value={d.other} onChange={e=>set('other',e.target.value)}/></Field>}
          <Field icon={MapPin} label="Event location (address)" className="full"><input required maxLength={300} placeholder="Event location (address) *" value={d.venue} onChange={e=>set('venue',e.target.value)}/></Field>
        </div>
      </fieldset>
      <fieldset className="bk-group"><legend>Additional details</legend>
        <label className="bk-plain"><span className="sr-only">Additional details</span><textarea rows="3" maxLength={2000} placeholder="Tell us more about your event (theme, guest count, a reason to celebrate…)" value={d.notes} onChange={e=>set('notes',e.target.value)}/></label>
      </fieldset>
      <fieldset className="bk-group"><legend>Prints or digital only <small>Book your experience</small></legend>
        <div className="bk-cards two">
          {[['prints','Prints',Printer,'Digital + 2×6 prints'],['digital','Digital Only',Smartphone,'Straight to your phone']].map(([key,name,Icon,sub])=><label key={key} className={'bk-card'+(choice===key?' on':'')}><input type="radio" name="experience" className="sr-only" checked={choice===key} onChange={()=>setChoice(key)}/><Icon size={26} strokeWidth={1.5} aria-hidden="true"/><strong>{name}</strong><span>{sub}</span><b>from <Was value={pricing[key].tiers[1]} on={promo}/>{money(pricing[key].tiers[1])}</b>{choice===key&&<Check className="bk-tick" size={16} aria-hidden="true"/>}</label>)}
        </div>
      </fieldset>
      <fieldset className="bk-group"><legend>How long? <small>5+ hours · After five hours, Treasure Booths sets the wrap-up time.</small></legend>
        <button type="button" className="bk-select" aria-expanded={hoursOpen} onClick={()=>setHoursOpen(o=>!o)}><span><strong>{hourLabel(hours)}</strong><b><Was value={base} on={promo}/>{money(base)}</b></span><ChevronDown size={20} aria-hidden="true"/></button>
        {hoursOpen&&<div className="bk-cards four">
          {[2,3,4,5].map(h=><label key={h} className={'bk-card slim'+(hours===h?' on':'')}><input type="radio" name="hours" className="sr-only" checked={hours===h} onChange={()=>{setHours(h);setHoursOpen(false);}}/><strong>{hourLabel(h)}</strong><b><Was value={pkg.tiers[h-2]} on={promo}/>{money(pkg.tiers[h-2])}</b>{hours===h&&<Check className="bk-tick" size={16} aria-hidden="true"/>}</label>)}
        </div>}
      </fieldset>
      <fieldset className="bk-group"><legend>Backdrop <small>White is included with every booking</small></legend>
        <div className="bk-cards two">
          <label className={'bk-card slim'+(backdrop==='white'?' on':'')}><input type="radio" name="backdrop" className="sr-only" checked={backdrop==='white'} onChange={()=>setBackdrop('white')}/><i className="bk-swatch white"/><strong>White</strong><span>Included</span>{backdrop==='white'&&<Check className="bk-tick" size={16} aria-hidden="true"/>}</label>
          <label className={'bk-card slim'+(backdrop==='custom'?' on':'')}><input type="radio" name="backdrop" className="sr-only" checked={backdrop==='custom'} onChange={()=>setBackdrop('custom')}/><i className="bk-swatch custom"/><strong>Custom</strong><span>Bring your own or ask for a color</span>{backdrop==='custom'&&<Check className="bk-tick" size={16} aria-hidden="true"/>}</label>
        </div>
        {backdrop==='custom'&&<label className="bk-plain">Tell us about it<input value={d.backdropNote} maxLength={200} onChange={e=>set('backdropNote',e.target.value)} placeholder="I’ll bring my own backdrop, or I’d love sage green…"/></label>}
      </fieldset>
      <Extras d={d} set={set} choice={choice}/>
      <label className="honeypot" aria-hidden="true">Leave this empty<input tabIndex="-1" autoComplete="off" value={d.botcheck} onChange={e=>set('botcheck',e.target.value)}/></label>
      <div className="bk-total"><div><span>Package total + travel{promo&&<em className="bk-sale"> · Christmas sale, ${PROMO.amount} off</em>}</span><span className="bk-total-price"><Was value={total} on={promo}/><Circled key={choice+hours}><strong className="price-pop">{money(total)}</strong></Circled></span></div><small>{pkg.name} · {hourLabel(hours)} · {backdrop==='white'?'White backdrop':'Custom backdrop'}</small>{summary&&<small style={{whiteSpace:'pre-line',overflowWrap:'anywhere'}}>{summary}</small>}</div><p className="bk-travel"><MapPin size={16} aria-hidden="true"/> Travel cost is added to this total, based on your event location. We confirm the exact amount with you before you book.</p>
      <label className="consent"><input type="checkbox" required checked={d.consent} onChange={e=>set('consent',e.target.checked)}/><span>I agree to the <a href={asset('terms')} target="_blank" rel="noopener">booking terms</a> and <a href={asset('privacy')} target="_blank" rel="noopener">privacy notice</a>, and understand this is a request, not a confirmed reservation.</span></label>
      {error&&<p className="alert" role="alert">{error}</p>}
      <button type="submit" disabled={pending} className="bk-send"><Send size={20} aria-hidden="true"/> {pending?'Sending…':'Send form!'}</button>
      <p className="form-footnote">No payment due now. We’ll reply by email or text to talk through your date.</p>
      <p className="form-footnote">Prefer to chat? Call or text <a href={'tel:'+PHONE_TEL}>{PHONE}</a> or message <a href={'https://instagram.com/'+INSTAGRAM} target="_blank" rel="noopener noreferrer">@{INSTAGRAM}</a>.</p>
    </div>
  </form>}
const faqs=HOME_FAQS;
function PriceCard({kind,pricing,hours,setHours,onBook}){
  const [open,setOpen]=useState(false);
  const card=React.useRef(null);
  useEffect(()=>{
    if (!window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    return animatePackage(card.current);
  },[]);
  const p=pricing[kind],print=kind==='prints';
  const promo=usePromo();
  return <article ref={card} className={'price-card '+(print?'price-dark':'')+(promo?' on-sale':'')}>
    <CardHead kind={kind} name={p.name}/>
    {promo&&<span className="sale-tag">Christmas sale · Save ${PROMO.amount}</span>}
    <div className="starting-price"><Was value={p.tiers[hours-2]} on={promo}/><Circled key={hours}><strong className="price-pop">{money(p.tiers[hours-2])}</strong></Circled><span className="package-duration">/ {hourLabel(hours)}</span></div><p className="travel-note">+ travel cost based on your event location</p>
    <button type="button" className="hours-toggle" aria-expanded={open} onClick={()=>setOpen(o=>!o)}><span>{hourLabel(hours)}</span><em>{open?'Close':'More hours'}</em><ChevronDown size={18} aria-hidden="true"/></button>
    {open&&<div className="hours-list" role="radiogroup" aria-label={p.name+' hours'}>{[2,3,4,5].map(h=><button type="button" role="radio" aria-checked={hours===h} className={hours===h?'on':''} key={h} onClick={()=>{setHours(h);setOpen(false);}}><span>{hourLabel(h)}</span><b><Was value={p.tiers[h-2]} on={promo}/>{money(p.tiers[h-2])}</b></button>)}</div>}

    <button type="button" className={'card-book '+(print?'light':'dark')} onClick={()=>onBook(kind)}>Book {print?'prints':'digital'}</button>
  </article>}
function useReveal(){
  useEffect(()=>{
    const els=[...document.querySelectorAll('[data-reveal]')];
    if(!('IntersectionObserver' in window)){els.forEach(e=>e.classList.add('visible'));return;}
    const obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');obs.unobserve(e.target);}}),{threshold:0.08});
    els.forEach(el=>obs.observe(el));
    return ()=>obs.disconnect();
  },[]);
}
const NAV=[['Occasions','/#occasions'],['Pricing','/pricing/'],['Service areas','/service-areas/'],['About','/about/'],['FAQs','/faq/']];
function SiteHeader({bookHref='/#book'}){
  const [menu,setMenu]=useState(false);
  return <><PromoBanner bookHref={bookHref}/><header className="site-header"><div className="header-inner"><Brand/><nav className={menu?'open':''} aria-label="Main navigation">{NAV.map(([name,href])=><a key={name} href={href} onClick={()=>setMenu(false)}>{name}</a>)}<a className="nav-book" href={bookHref} onClick={()=>setMenu(false)}>BOOK NOW</a></nav><button className="menu-button" aria-expanded={menu} aria-label={menu?'Close menu':'Open menu'} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button></div><ScrollProgress/></header><PromoPopup bookHref={bookHref}/></>}
const POPULAR=['baltimore-md','annapolis-md','silver-spring-md','bethesda-md','rockville-md','alexandria-va','arlington-va','tysons-va'].map(slug=>CITIES.find(c=>c.slug===slug)).filter(Boolean);
function SiteFooter({bookHref='/#book'}){
  return <><footer className="wrap site-footer"><div className="footer-top"><p>{SITE.tagline}<br/>Serving Washington, DC, Maryland & Virginia.</p><a href={bookHref} className="text-link">Let’s celebrate <ArrowUpRight size={18}/></a></div>
    <nav className="footer-cols" aria-label="Footer">
      <div><h3>Occasions</h3><ul>{OCCASION_PAGES.map(o=><li key={o.key}><a href={occasionPath(o)}>{o.label}</a></li>)}</ul></div>
      <div><h3>Service areas</h3><ul>{STATE_ORDER.map(code=><li key={code}><a href={STATES[code].path}>{STATES[code].label}</a></li>)}<li><a href="/service-areas/">All service areas</a></li></ul></div>
      <div><h3>Popular cities</h3><ul>{POPULAR.map(c=><li key={c.slug}><a href={c.path}>{c.name}, {c.state}</a></li>)}</ul></div>
      <div><h3>Treasure Booths</h3><ul><li><a href="/about/">About us</a></li><li><a href="/pricing/">Pricing</a></li><li><a href="/faq/">FAQs</a></li><li><a href="/book/">Book now</a></li></ul></div>
    </nav>
    <div className="footer-contact"><a href={'tel:'+SITE.phoneTel}><Phone size={15}/> {SITE.phone}</a><a href={SITE.instagramUrl} target="_blank" rel="noopener noreferrer">@{SITE.instagram}</a></div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} Treasure Booths. All rights reserved.</span><div><a href="/privacy/">Privacy</a><a href="/terms/">Booking terms</a></div></div></footer>
    <a href={bookHref} className="mobile-book">Book now <CalendarDays size={18}/></a></>}
function PageShell({hasBook=false,children}){
  useReveal();
  return <><SiteHeader bookHref={hasBook?'#book':'/book/'}/>{children}<SiteFooter bookHref={hasBook?'#book':'/book/'}/></>}
function BookingSection({title,children}){
  useEffect(()=>{
    function select({detail}) {
      setChoice(detail.kind);
      setHours(detail.hours);
      document.getElementById('book')?.scrollIntoView();
    }
    window.addEventListener('package-selected',select);
    return ()=>window.removeEventListener('package-selected',select);
  },[]);
  const [choice,setChoice]=useState('prints');const [hours,setHours]=useState(3);
  return <section id="book" className="booking-section section"><div className="wrap"><div className="center-heading" data-reveal><h2>{title}</h2>{children}</div><Booking pricing={defaultPricing} choice={choice} setChoice={setChoice} hours={hours} setHours={setHours}/></div></section>}
function FaqBlock({items,eyebrow='A FEW GOOD QUESTIONS',title}){
  return <section id="faq" className="faq-section section"><div className="wrap faq-layout"><div data-reveal><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div><div className="faq-items" data-reveal>{items.map(([q,a])=><details key={q}><summary>{q}<Plus size={19}/></summary><p>{a}</p></details>)}</div></div></section>}
function BoothHero({pricing,promo}){
  return <section className="booth-opening">
    <div className="booth-scene">
      <picture>
        <source media="(max-width:560px)" srcSet={asset('/hero-mobile.webp')}/>
        <img fetchPriority="high" src={asset('/hero-scene.webp')} alt="Treasure Booths wooden photo booth and ring light against white curtains"/>
      </picture>
      <img className="founders-strip" src={asset('/bruce-elena-strip.webp')} alt="Bruce and Elena’s photo strip" width="480" height="1068"/>
      <div className="booth-intro">
        <p className="opening-kicker">Let’s make some memories</p>
        <h1>Photo Booth <span>Rentals</span><span className="sr-only"> in Washington DC, Maryland and Northern Virginia (NOVA)</span></h1>
        <p className="opening-area">DC · Maryland · Virginia</p>
        <p className="opening-line">Memories in photos.<br/> For everyone to treasure.</p>
        <a className="opening-book" href="#book">BOOK NOW</a>
      </div>
    </div>
    <div className="opening-rates">
      <a href="#prints">Made for your celebration</a>
      <a href="#packages" aria-label="See pricing">
        {promo&&<strong>{money(PROMO.amount)} off</strong>}
        {['prints','digital'].map(key=>{
          const value=pricing[key].tiers[1]
          return <span key={key}>{key} from <Was value={value} on={promo}/> <b>{money(value)}</b></span>
        })}
      </a>
    </div>
  </section>
}
function Website(){const config={pricing:defaultPricing};const promo=usePromo();const [choice,setChoice]=useState('prints');const [hours,setHours]=useState(3);useReveal();const select=(key)=>{setChoice(key);document.getElementById('book').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});};return <><SiteHeader bookHref="#book"/><main><BoothHero pricing={config.pricing} promo={promo}/><Portfolio/><section id="occasions" className="occasions section"><div className="wrap"><div className="section-heading" data-reveal><div><h2>A better experience.<br/><em>For every celebration.</em></h2></div><a href="#book" className="text-link">Find your perfect moment <ArrowUpRight size={18}/></a></div><div className="event-marquee"><div className="event-track">{[...occasions,...occasions].map((item,i)=>{const dup=i>=occasions.length;return <a href="#book" className="event-card" key={item.key+i} aria-hidden={dup||undefined} tabIndex={dup?-1:undefined}><EventImage item={item} media={config.media}/><div className="event-title"><span>{item.label}</span><ArrowUpRight size={21}/></div><h3>{item.name}</h3><p>{item.text}</p><span className="event-number">{item.num}</span></a>;})}</div></div></div></section><section className="why-strip" aria-labelledby="why-strip-title"><div className="wrap why-strip-inner"><h2 id="why-strip-title">Why choose us</h2><ul className="why-points">{[[Sparkles,'Upfront pricing'],[ShieldCheck,'Honest service'],[Mail,'Clear communication'],[Heart,'Guests first']].map(([Icon,title])=><li key={title}><Icon size={18} strokeWidth={1.6} aria-hidden="true"/><strong>{title}</strong></li>)}</ul></div></section><section id="packages" className="packages compact wrap section"><div className="center-heading" data-reveal><p className="eyebrow">THE GOOD TIMES, SIMPLY PRICED</p><h2>Photo booth packages<br/><em>Made for your celebration.</em></h2></div><div className="pricing-grid" data-reveal>{['prints','digital'].map(key=><PriceCard key={key} kind={key} pricing={config.pricing} hours={hours} setHours={setHours} onBook={select}/>)}</div><div className="pricing-foot" data-reveal><span><Clock3 size={17}/> 2 to 5+ hours · Flexible finish for 5+</span><span><MapPin size={17}/> Washington, DC · Maryland · Virginia</span><span><Heart size={17}/> Memories included</span></div></section><section id="experience" className="experience wrap section" aria-label="Photo booth features"><div className="features" data-reveal>{[[Camera,'A booth with character','Warm wood, a flattering ring light, and a look that complements your event.'],[Download,'Made to share','Your favorite faces, captured and ready to download and share.'],[Printer,'A little something to keep','Choose photo strips that turn a great night into a lasting keepsake.']].map(([Icon,title,text])=><article key={title}><Icon size={26} strokeWidth={1.3}/><h3>{title}</h3><p>{text}</p></article>)}</div></section><Guestbook/><section id="book" className="booking-section section"><div className="wrap"><div className="center-heading" data-reveal><h2>Let’s make your celebration<br/><em>unforgettable.</em></h2><p>Your next unforgettable moment starts right here.</p></div><Booking pricing={config.pricing} choice={choice} setChoice={setChoice} hours={hours} setHours={setHours}/></div></section>
<section className="how-section section"><div className="wrap"><div className="section-heading" data-reveal><div><h2>We keep things simple <em>for you</em></h2></div></div><div className="steps" data-reveal>{[['01','Send your request','Pick Prints or Digital, your hours and your date. It takes about a minute.'],['02','Make it official','We’ll reach out by email or text to talk through your date and confirm the celebration.'],['03','Let the memories happen','Gather your favorite people, step up to the booth, and make a little magic.']].map(([num,title,text])=><article key={num}><span>{num}</span><h3>{title}</h3><p>{text}</p></article>)}</div></div></section>
<section id="why" className="why section"><div className="wrap why-layout"><figure className="why-photo" data-reveal><img src={asset('/bruce-and-elena.webp')} alt="Bruce and Elena, the founders of Treasure Booths, smiling together" loading="lazy"/><figcaption>Bruce &amp; Elena<span>Founders of Treasure Booths</span></figcaption></figure><div className="why-copy" data-reveal><p className="eyebrow">MEET YOUR HOSTS</p><h2>Who we are</h2><p className="why-lead">We are soulmates who dreamed up Treasure Booths together. We believe a celebration should be more than an event that gets thrown. It should be one you treasure forever.</p><p>That’s why we bring the booth: so everyone can keep a memory forever, in photos, digital or prints.</p><p className="why-quote">Treasure the memory.<br/><em>Keep it forever.</em></p><a href="#book" className="text-link">Book now <ArrowUpRight size={18}/></a></div></div></section>
<section id="faq" className="faq-section section"><div className="wrap faq-layout"><div data-reveal><p className="eyebrow">A FEW GOOD QUESTIONS</p><h2>The details,<br/><em>before the flash.</em></h2><p>Here’s what to know before your big day.</p><a href="#book" className="text-link">Tell us about your event <ArrowUpRight size={18}/></a></div><div className="faq-items" data-reveal>{faqs.map(([q,a])=><details key={q}><summary>{q}<Plus size={19}/></summary><p>{a}</p></details>)}</div></div></section><section id="areas" className="areas section"><div className="wrap"><div className="center-heading" data-reveal><p className="eyebrow">WHERE WE SERVE</p><h2>Photo booth rentals across<br/><em>DC, Maryland &amp; Virginia.</em></h2></div>{STATE_ORDER.map(code=><div className="areas-state" key={code} data-reveal><h3><a href={STATES[code].path}>{code==='DC'?'Washington, DC':code==='VA'?'Photo booth rental in Northern Virginia (NOVA)':'Photo booth rental in '+STATES[code].name}</a></h3><ul className="chips">{(code==='DC'?[DC]:citiesByState(code)).map(c=><li key={c.slug}>{c.page===false?<span className="chip-static">{c.name}</span>:<a href={c.path}>{c.name}{c.state==='DC'?', DC':''}</a>}</li>)}</ul></div>)}<div className="areas-state" data-reveal><h3>Counties we serve</h3><ul className="chips">{TOP_COUNTIES.map(c=><li key={c.name}><span className="chip-static">{c.name}, {c.state}</span></li>)}<li><span className="chip-more">and many more!</span></li></ul></div><p className="areas-all" data-reveal><a className="text-link" href="/service-areas/">See every city and county we serve <ArrowRight size={17}/></a></p></div></section><section className="closing"><div className="wrap"><span>✦</span><h2>Memories in photos.<br/><em>For everyone to treasure.</em></h2><span>✦</span></div><img className="signature" src={asset('/hub-logo.png')} alt="Treasure Booths" loading="lazy"/></section></main><SiteFooter bookHref="#book"/></>}

function Legal({privacy}){return <div className="legal wrap"><Brand/><p className="eyebrow">TREASURE BOOTHS</p><h1>{privacy?'Privacy notice':'Booking terms'}</h1>{privacy?<><h2>What we collect</h2><p>When you send a booking request, we collect your name, email, phone number, event date, time, location, package choices, and any notes you add. We use this to respond to your request and arrange your service.</p><h2>How your information is used</h2><p>Your request is delivered to Treasure Booths by email through a form service (Web3Forms) and saved in our private bookings database (hosted by Supabase), which only Treasure Booths can access. We use it to reply to you, send you emails about your booking (sent through Resend), and prepare your contract. If the form is unavailable, your request may instead be sent as a text message from your own device.</p><h2>Photos and guest letters</h2><p>Where enabled, the booth saves approved photos for private delivery. Anyone with a photo link can view the photos it covers. Optional guest letters and signatures are for the event host and booth team. Instant replay uses temporary camera frames without audio. Please ask the attendant about removing a photo or note.</p><h2>Contracts and payments</h2><p>If you book, we send you a private contract link. When you sign, we record your name, your signature, and the date and time you signed. Card payments are handled by Stripe on its own secure checkout page; this website never sees or stores your card details. If you pay by Zelle, the payment goes through your own bank.</p><h2>Your choices</h2><p>To request a correction or deletion of your details, contact Treasure Booths at 240-601-9451 or @treasurebooths on Instagram. Please do not include sensitive personal information in your notes.</p></>:<><h2>Booking requests</h2><p>Sending a request does not reserve your date. A request is not a confirmed reservation. Treasure Booths will contact you to discuss your date, venue requirements, and final arrangements. No payment is due when you send a request. If you book, you receive a private contract link to review and sign, and your date is reserved after signing and receipt of the deposit. Pay there by card (through Square) or by Zelle.</p><h2>Package prices</h2><p>The displayed total covers the chosen package, hours and selected priced upgrades. With 5+ hours, you pay one flat rate. Treasure Booths decides when to wrap up after the first five hours. Travel costs, based on the event location, are added to the package price. Any applicable taxes or other location-related fees will be shared and approved before your booking is confirmed.</p><h2>Backdrops</h2><p>A white backdrop is included. You may provide your own backdrop or ask about a specific color; any extra cost will be agreed with you first.</p><h2>Final arrangements</h2><p>Payment terms, cancellation terms, setup details, print designs, venue access, and any special requirements will be agreed in writing before confirmation.</p></>}<a className="text-link" href={asset('/')}>Back to Treasure Booths <ArrowRight size={18}/></a></div>}
export { usePromo, Was };
export { PriceCard, Brand, Booking, BookingSection, FaqBlock, PageShell, SiteHeader, SiteFooter, ZoomImage, Website, Legal, EventImage, useReveal, asset, defaultPricing, PHONE, PHONE_TEL, INSTAGRAM };
