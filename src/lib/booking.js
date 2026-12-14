import { PRICING, PAYMENTS } from '../data/site.js';

export const occasions = ['Wedding','Birthday party','Quinceañera','Sweet 16','Graduation','Corporate event','Baby shower','Bridal shower','Anniversary','Holiday party','School event','Community event'];
export const today = () => new Intl.DateTimeFormat('en-CA', {timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date());
export function minutes(value) {
  const m = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec((value||'').trim());
  if (!m || +m[2]>59 || +m[1]>23 || (m[3] && (+m[1]>12 || !+m[1]))) return null;
  return 60*(m[3] ? +m[1]%12 + (/pm/i.test(m[3]) ? 12 : 0) : +m[1]) + +m[2];
}
export function clock(n) {
  const h = Math.floor(n/60)%24;
  return (h%12||12)+':'+String(n%60).padStart(2,'0')+(h<12?' AM':' PM');
}
export const times = Array.from({length:96},(_,i)=>clock((i*15+480)%1440));
export function range(b) {
  const start=minutes(b.event_time);
  if(start==null) return b.event_time || 'Time to confirm';
  if(+b.hours===5) return clock(start)+' · 5+ hours';
  const end=start+60*b.hours;
  return clock(start)+' – '+clock(end)+(end>=1440?' (+1 day)':'');
}
function windowFor(b) {
  const midnight=Date.parse(b.event_date+'T00:00Z')/60000;
  const start=minutes(b.event_time);
  if(start==null) return [midnight,midnight+1440];
  const end=start+60*b.hours;
  // Civil minutes on the event calendar. Allow an hour for setup before each event.
  return [midnight+start-60, midnight+(+b.hours===5?Math.max(1440,end):end)];
}
export function overlap(a,b) {
  const [l,r]=windowFor(a), [x,y]=windowFor(b);
  return l<y && x<r;
}
export const reserved = c => c?.status==='signed' && c.payment_status==='paid' && +c.deposit>0 && Number(c.paid_amount)>=+c.deposit;
export function stage(b,c) {
  if(['declined','cancelled','completed'].includes(b.status)) return b.status[0].toUpperCase()+b.status.slice(1);
  if(reserved(c)) return 'Booked';
  if(c?.status==='signed') {
    if(c.payment_status==='paid'||!+c.deposit) return 'Review payment';
    if(c.payment_status==='pending') return c.payment_method==='zelle'?'Verify Zelle':'Card pending';
    return 'Deposit due';
  }
  if(c?.status==='sent') return 'Awaiting signature';
  if(c?.status==='draft') return 'Finish draft';
  return b.status==='new'?'New inquiry':'Prepare quote';
}
export const standard = f => PRICING[f.package].tiers[Number(f.hours)-2];
export const depositFor = total => Math.round(total*PAYMENTS.depositPercent/100);
export function price(f) {
  const total=Number(f.package_price)+Number(f.travel_fee)-Number(f.discount);
  return {...f,total,deposit:f.autoDeposit?depositFor(total):f.deposit};
}
export function priceError(f) {
  if([f.package_price,f.travel_fee,f.discount,f.deposit].some(v=>v===''||!Number.isInteger(+v)||+v<0||+v>100000)) return 'Enter whole dollar amounts from $0 to $100,000.';
  if(f.total<=0) return 'The total must be greater than zero.';
  if(+f.deposit<=0||+f.deposit>f.total) return 'Set a deposit between $1 and the total.';
  return '';
}
