import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LogOut, RefreshCw, Search, ArrowLeft, Mail, Phone, CalendarDays, Clock3, MapPin, Check, X, CalendarClock, BadgeCheck, MessageSquare, Trash2, AlertTriangle, FileText, FilePlus2 } from 'lucide-react';
import { supabase, callAdminFunction } from './client.js';
import { PRICING, money, hourLabel } from '../data/site.js';
import { prettyDate, stamp } from '../contract/ContractDocument.jsx';
import { ContractBuilder } from './ContractBuilder.jsx';
import './admin.css';


export const STATUS = {
  new: { label: 'New', tone: 'gold' },
  accepted: { label: 'Accepted', tone: 'blue' },
  rescheduled: { label: 'Rescheduled', tone: 'purple' },
  confirmed: { label: 'Confirmed', tone: 'green' },
  declined: { label: 'Declined', tone: 'red' },
  completed: { label: 'Completed', tone: 'grey' },
  cancelled: { label: 'Cancelled', tone: 'grey' },
};
const HOLDS_DATE = ['accepted', 'rescheduled', 'confirmed'];
const TABS = [
  ['open', 'Open'], ['new', 'New'], ['accepted', 'Accepted'], ['confirmed', 'Confirmed'], ['declined', 'Declined'], ['all', 'All'],
];
const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export function StatusChip({ status }) {
  const s = STATUS[status] || { label: status, tone: 'grey' };
  return <span className={'adm-chip tone-' + s.tone}>{s.label}</span>;
}

export default function AdminApp() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(null);

  useEffect(() => {
    if (!supabase) { setReady(true); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setIsAdmin(null); return; }
    supabase.rpc('is_admin').then(({ data, error }) => setIsAdmin(!error && data === true));
  }, [session]);

  if (!supabase) return <Center><h1>Admin is not set up yet</h1><p>Add the Supabase anon key as the <code>SUPABASE_ANON_KEY</code> GitHub Actions variable, then redeploy. See <code>ADMIN_SETUP.md</code>.</p></Center>;
  if (!ready) return <Center><p>Loading…</p></Center>;
  if (!session) return <SignIn />;
  if (isAdmin === null) return <Center><p>Checking access…</p></Center>;
  if (!isAdmin) return <Center><h1>Not allowed</h1><p>{session.user.email} is not an admin for Treasure Booths.</p><button className="adm-btn" onClick={() => supabase.auth.signOut()}>Sign out</button></Center>;
  return <Dashboard session={session} />;
}

function Center({ children }) {
  return <main className="adm adm-center"><div className="adm-panel"><img src="/treasure-booths-logo.webp" alt="Treasure Booths" width="190" />{children}</div></main>;
}

function SignIn() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');
  async function send(e) {
    e.preventDefault(); setError(''); setState('sending');
    const { error: err } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: window.location.origin + '/admin/', shouldCreateUser: false } });
    // The same answer whether or not the address is an admin, so the page reveals nothing.
    if (err && !/signup|not allowed|not found/i.test(err.message)) { setError(err.message); setState('idle'); return; }
    setState('sent');
  }
  return (
    <Center>
      <h1>Bookings admin</h1>
      {state === 'sent'
        ? <p className="adm-ok">If {email} is an admin address, a sign-in link is on its way. Open it on this device.</p>
        : <form onSubmit={send} className="adm-form">
            <label>Admin email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label>
            {error && <p className="adm-alert" role="alert">{error}</p>}
            <button className="adm-btn primary" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Email me a sign-in link'}</button>
          </form>}
    </Center>
  );
}

function Dashboard({ session }) {
  const [bookings, setBookings] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('open');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(() => new URLSearchParams(window.location.search).get('id'));

  const load = useCallback(async () => {
    setLoading(true); setError('');
    const [b, c] = await Promise.all([
      supabase.from('bookings').select('*').order('event_date', { ascending: true }),
      supabase.from('contracts').select('id, booking_id, status, created_at').order('created_at', { ascending: false }),
    ]);
    if (b.error || c.error) setError((b.error || c.error).message);
    setBookings(b.data || []); setContracts(c.data || []); setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const select = (id) => {
    setSelected(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('id', id); else url.searchParams.delete('id');
    window.history.replaceState(null, '', url);
  };

  const today = todayISO();
  const takenDates = useMemo(() => {
    const m = {};
    bookings.filter((b) => HOLDS_DATE.includes(b.status)).forEach((b) => { (m[b.event_date] ||= []).push(b.id); });
    return m;
  }, [bookings]);
  const conflictFor = (b) => (takenDates[b.event_date] || []).filter((id) => id !== b.id).length;
  const contractFor = (id) => contracts.find((c) => c.booking_id === id && c.status !== 'void');

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return bookings.filter((b) => {
      if (tab === 'open' && !(['new', 'accepted', 'rescheduled', 'confirmed'].includes(b.status) && b.event_date >= today)) return false;
      if (tab === 'accepted' && !['accepted', 'rescheduled'].includes(b.status)) return false;
      if (!['open', 'all', 'accepted'].includes(tab) && b.status !== tab) return false;
      if (term && ![b.name, b.email, b.phone, b.venue, b.event_type, b.notes].some((v) => (v || '').toLowerCase().includes(term))) return false;
      return true;
    });
  }, [bookings, tab, q, today]);
  const counts = useMemo(() => ({ new: bookings.filter((b) => b.status === 'new').length }), [bookings]);

  const [creating, setCreating] = useState(false);
  const [fresh, setFresh] = useState(null);
  const current = creating ? null : bookings.find((b) => b.id === selected);
  const replace = (row) => setBookings((list) => list.map((b) => (b.id === row.id ? row : b)));
  const created = (row) => {
    setBookings((list) => [...list, row].sort((x, y) => x.event_date.localeCompare(y.event_date)));
    setCreating(false); setFresh(row.id); select(row.id);
  };

  return (
    <main className={'adm' + (current || creating ? ' has-detail' : '')}>
      <header className="adm-top">
        <img src="/treasure-booths-logo.webp" alt="Treasure Booths" width="150" />
        <strong>Bookings</strong>
        <span className="adm-who">{session.user.email}</span>
        <button className="adm-btn primary" onClick={() => { setCreating(true); select(null); }}><FilePlus2 size={16} aria-hidden="true" /> New contract</button>
        <button className="adm-btn ghost" onClick={load} title="Refresh"><RefreshCw size={16} aria-hidden="true" /> Refresh</button>
        <button className="adm-btn ghost" onClick={() => supabase.auth.signOut()}><LogOut size={16} aria-hidden="true" /> Sign out</button>
      </header>
      <div className="adm-body">
        <section className="adm-list" aria-label="Bookings">
          <div className="adm-tabs" role="tablist">
            {TABS.map(([key, label]) => <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? 'on' : ''} onClick={() => setTab(key)}>{label}{key === 'new' && counts.new ? <b>{counts.new}</b> : null}</button>)}
          </div>
          <label className="adm-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search bookings</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, venue…" /></label>
          {error && <p className="adm-alert" role="alert">{error}</p>}
          {loading ? <p className="adm-muted">Loading bookings…</p> : shown.length === 0 ? <p className="adm-muted">No bookings here yet.</p> : (
            <ul className="adm-rows">
              {shown.map((b) => {
                const ct = contractFor(b.id);
                return (
                  <li key={b.id}>
                    <button className={'adm-row' + (b.id === selected ? ' on' : '') + (b.event_date < today ? ' past' : '')} onClick={() => select(b.id)}>
                      <span className="adm-date"><b>{new Date(b.event_date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short' })}</b><i>{Number(b.event_date.slice(8, 10))}</i><small>{b.event_date.slice(0, 4)}</small></span>
                      <span className="adm-main"><strong>{b.name}</strong><small>{b.event_type || 'Event'} · {PRICING[b.package]?.name || b.package} · {hourLabel(b.hours)}</small><small className="adm-venue">{b.venue}</small></span>
                      <span className="adm-side"><StatusChip status={b.status} />{ct && <span className={'adm-chip tone-' + (ct.status === 'signed' ? 'green' : 'grey')}><FileText size={12} aria-hidden="true" /> {ct.status === 'signed' ? 'Signed' : ct.status === 'sent' ? 'Sent' : 'Draft'}</span>}{conflictFor(b) > 0 && <span className="adm-chip tone-red" title="Another accepted booking has this date"><AlertTriangle size={12} aria-hidden="true" /> Same date</span>}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section className="adm-detail" aria-label="Booking details">
          {creating
            ? <NewContract takenDates={takenDates} onCancel={() => setCreating(false)} onCreated={created} />
            : current
            ? <Detail key={current.id} b={current} startContract={fresh === current.id} conflict={conflictFor(current)} onBack={() => select(null)} onChange={replace} onDeleted={(id) => { setBookings((l) => l.filter((x) => x.id !== id)); select(null); }} onContractsChange={load} />
            : <p className="adm-muted adm-empty">Choose a booking to see its details, or start a new contract.</p>}
        </section>
      </div>
    </main>
  );
}

const ACTIONS = {
  accepted: { label: 'Accept', icon: Check, tone: 'blue', help: 'Tells the client their date is available and that a contract is coming.' },
  declined: { label: 'Decline', icon: X, tone: 'red', help: 'Lets the client know kindly that you cannot take this booking.' },
  rescheduled: { label: 'Reschedule', icon: CalendarClock, tone: 'purple', help: 'Moves the booking to a new date or time and tells the client.' },
  confirmed: { label: 'Confirm', icon: BadgeCheck, tone: 'green', help: 'Sends the “You’re booked!” confirmation.' },
  message: { label: 'Message', icon: MessageSquare, tone: 'grey', help: 'Sends the client a branded email with your message. The status does not change.' },
};

function Detail({ b, conflict, startContract, onBack, onChange, onDeleted, onContractsChange }) {
  const [action, setAction] = useState(null);
  const [events, setEvents] = useState([]);
  const [notes, setNotes] = useState(b.admin_notes || '');
  const [savingNotes, setSavingNotes] = useState(false);
  const [flash, setFlash] = useState('');

  const loadEvents = useCallback(async () => {
    const { data } = await supabase.from('booking_events').select('*').eq('booking_id', b.id).order('created_at', { ascending: false });
    setEvents(data || []);
  }, [b.id]);
  useEffect(() => { loadEvents(); }, [loadEvents]);

  async function saveNotes() {
    setSavingNotes(true);
    const { data, error } = await supabase.from('bookings').update({ admin_notes: notes || null }).eq('id', b.id).select('*').single();
    setSavingNotes(false);
    if (error) { setFlash('Could not save notes: ' + error.message); return; }
    onChange(data); setFlash('Notes saved.');
  }
  async function remove() {
    if (!window.confirm(`Delete the request from ${b.name}? This cannot be undone.`)) return;
    const { error } = await supabase.from('bookings').delete().eq('id', b.id);
    if (error) { setFlash('Could not delete: ' + error.message); return; }
    onDeleted(b.id);
  }
  const done = (result) => {
    if (result.booking) onChange(result.booking);
    setAction(null); loadEvents();
    setFlash(result.emailed ? 'Done, and the client was emailed.' : result.email_error ? 'Saved, but the email did not send: ' + result.email_error : 'Saved.');
  };

  return (
    <div className="adm-card">
      <button className="adm-back adm-btn ghost" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> All bookings</button>
      <div className="adm-head">
        <div><h1>{b.name}</h1><p className="adm-muted">{b.source === 'admin' ? 'Added by you' : 'Requested'} {stamp(b.created_at)}</p></div>
        <StatusChip status={b.status} />
      </div>
      {conflict > 0 && <p className="adm-warn"><AlertTriangle size={16} aria-hidden="true" /> Another accepted or confirmed booking is on this date.</p>}
      {flash && <p className="adm-flash" role="status">{flash}</p>}

      <dl className="adm-facts">
        <div><dt><Mail size={15} aria-hidden="true" /> Email</dt><dd><a href={'mailto:' + b.email}>{b.email}</a></dd></div>
        <div><dt><Phone size={15} aria-hidden="true" /> Phone</dt><dd><a href={'tel:' + b.phone}>{b.phone}</a></dd></div>
        <div><dt><CalendarDays size={15} aria-hidden="true" /> Date</dt><dd>{prettyDate(b.event_date)}</dd></div>
        <div><dt><Clock3 size={15} aria-hidden="true" /> Start</dt><dd>{b.event_time || '—'}</dd></div>
        <div className="wide"><dt><MapPin size={15} aria-hidden="true" /> Location</dt><dd>{b.venue}</dd></div>
        <div><dt>Occasion</dt><dd>{b.event_type || '—'}</dd></div>
        <div><dt>Package</dt><dd>{PRICING[b.package]?.name || b.package} · {hourLabel(b.hours)}</dd></div>
        <div><dt>Quoted</dt><dd>{b.quoted_total != null ? money(b.quoted_total) + ' + travel' : '—'}</dd></div>
        <div><dt>Backdrop</dt><dd>{b.backdrop || '—'}</dd></div>
        {b.promo && <div className="wide"><dt>Promo</dt><dd>{b.promo}</dd></div>}
        {b.notes && <div className="wide"><dt>Client notes</dt><dd className="adm-pre">{b.notes}</dd></div>}
      </dl>

      <div className="adm-actions">
        {Object.entries(ACTIONS).map(([key, a]) => <button key={key} className={'adm-btn tone-' + a.tone + (action === key ? ' on' : '')} onClick={() => setAction(action === key ? null : key)}><a.icon size={16} aria-hidden="true" /> {a.label}</button>)}
      </div>
      {action && <ActionPanel kind={action} b={b} onDone={done} onCancel={() => setAction(null)} />}

      <ContractBuilder booking={b} startOpen={startContract} onSaved={onContractsChange} onSent={() => { loadEvents(); onContractsChange(); }} onBooking={onChange} />

      <section className="adm-sub">
        <h2>Private notes</h2>
        <textarea rows="3" value={notes} maxLength={5000} onChange={(e) => setNotes(e.target.value)} placeholder="Only you can see these." />
        <button className="adm-btn" onClick={saveNotes} disabled={savingNotes || notes === (b.admin_notes || '')}>{savingNotes ? 'Saving…' : 'Save notes'}</button>
      </section>

      <section className="adm-sub">
        <h2>Activity</h2>
        {events.length === 0 ? <p className="adm-muted">Nothing yet.</p> : (
          <ul className="adm-log">
            {events.map((e) => <li key={e.id}><b>{eventLabel(e)}</b><span>{stamp(e.created_at)}</span>{e.detail?.message && <q>{e.detail.message}</q>}{e.detail?.email_error && e.detail.email_error !== 'not requested' && <em>Email not sent: {e.detail.email_error}</em>}</li>)}
          </ul>
        )}
      </section>

      <button className="adm-btn ghost danger" onClick={remove}><Trash2 size={16} aria-hidden="true" /> Delete request</button>
    </div>
  );
}

function eventLabel(e) {
  const d = e.detail || {};
  const mailed = d.emailed ? ' · emailed' : '';
  switch (e.kind) {
    case 'email_received': return 'Client got the “request received” email' + (d.emailed ? '' : ' (failed)');
    case 'accepted': return 'Accepted' + mailed;
    case 'declined': return 'Declined' + mailed;
    case 'rescheduled': return `Rescheduled${d.from ? ' from ' + prettyDate(d.from.date) : ''}${d.to ? ' to ' + prettyDate(d.to.date) : ''}` + mailed;
    case 'confirmed': return 'Confirmed' + mailed;
    case 'contract': return 'Contract sent' + mailed;
    case 'contract_signed': return `Contract signed by ${d.signer_name || 'client'}`;
    case 'message': return 'Message sent' + mailed;
    case 'zelle_chosen': return `Client says they sent the ${d.amount ? money(d.amount) + ' ' : ''}deposit by Zelle (check and mark paid)`;
    case 'signed_emails': return 'Signed copy emailed to the client' + (d.client_emailed ? '' : ' (failed)');
    case 'deposit_paid': return `Deposit paid${d.amount ? ' · ' + money(d.amount) : ''}${d.method ? ' by ' + d.method : ''}`;
    default: return e.kind;
  }
}



// A contract for a client who booked by phone, text or DM rather than the website form.
// It saves a booking first (marked "Added by you"), then opens the contract editor on it.
function NewContract({ takenDates, onCancel, onCreated }) {
  const [f, setF] = useState({ name: '', email: '', phone: '', event_type: '', event_date: '', event_time: '', venue: '', package: 'prints', hours: 3 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const taken = f.event_date && (takenDates[f.event_date] || []).length > 0;

  async function go(e) {
    e.preventDefault(); setError(''); setBusy(true);
    const hours = Number(f.hours);
    const row = {
      name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), event_type: f.event_type.trim() || null,
      event_date: f.event_date, event_time: f.event_time.trim() || null, venue: f.venue.trim(), package: f.package, hours,
      quoted_total: PRICING[f.package].tiers[hours - 2],
    };
    const ins = await supabase.from('bookings').insert(row).select('id').single();
    if (ins.error) { setBusy(false); setError(ins.error.message); return; }
    // The public insert rules only allow status "new", so mark it accepted and admin-made right after.
    const up = await supabase.from('bookings').update({ status: 'accepted', source: 'admin' }).eq('id', ins.data.id).select('*').single();
    setBusy(false);
    if (up.error) { setError(up.error.message); return; }
    onCreated(up.data);
  }

  return (
    <form className="adm-card adm-new" onSubmit={go}>
      <button type="button" className="adm-back adm-btn ghost" onClick={onCancel}><ArrowLeft size={16} aria-hidden="true" /> All bookings</button>
      <div className="adm-head"><div><h1>New contract</h1><p className="adm-muted">For a client who booked by phone, text or message. Next you can edit the price, fees, notes and terms before sending.</p></div></div>
      <div className="adm-pair">
        <label>Client name<input required maxLength={100} value={f.name} onChange={set('name')} autoComplete="off" /></label>
        <label>Email<input required type="email" maxLength={200} value={f.email} onChange={set('email')} autoComplete="off" /></label>
      </div>
      <div className="adm-pair">
        <label>Phone<input required type="tel" maxLength={30} value={f.phone} onChange={set('phone')} autoComplete="off" /></label>
        <label>Occasion<input maxLength={60} value={f.event_type} onChange={set('event_type')} placeholder="Wedding, birthday…" /></label>
      </div>
      <div className="adm-pair">
        <label>Event date<input required type="date" value={f.event_date} onChange={set('event_date')} /></label>
        <label>Start time<input maxLength={20} value={f.event_time} onChange={set('event_time')} placeholder="6:00 PM" /></label>
      </div>
      {taken && <p className="adm-warn"><AlertTriangle size={16} aria-hidden="true" /> You already have an accepted or confirmed booking on this date.</p>}
      <label>Location<input required maxLength={300} value={f.venue} onChange={set('venue')} placeholder="Venue name and address" /></label>
      <div className="adm-pair">
        <label>Package<select value={f.package} onChange={set('package')}>{Object.entries(PRICING).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}</select></label>
        <label>Hours<select value={f.hours} onChange={set('hours')}>{[2, 3, 4, 5].map((h) => <option key={h} value={h}>{hourLabel(h)} · {money(PRICING[f.package].tiers[h - 2])}</option>)}</select></label>
      </div>
      {error && <p className="adm-alert" role="alert">{error}</p>}
      <div className="adm-row-btns"><button className="adm-btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create and edit contract'}</button><button type="button" className="adm-btn ghost" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function ActionPanel({ kind, b, onDone, onCancel }) {
  const a = ACTIONS[kind];
  const [message, setMessage] = useState('');
  const [notify, setNotify] = useState(true);
  const [newDate, setNewDate] = useState(b.event_date);
  const [newTime, setNewTime] = useState(b.event_time || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function go(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      onDone(await callAdminFunction({ booking_id: b.id, action: kind, message, notify: kind === 'message' ? true : notify, new_date: newDate, new_time: newTime }));
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return (
    <form className={'adm-sub adm-action tone-' + a.tone} onSubmit={go}>
      <h2>{a.label}</h2>
      <p className="adm-muted">{a.help}</p>
      {kind === 'rescheduled' && <div className="adm-pair"><label>New date<input type="date" required value={newDate} onChange={(e) => setNewDate(e.target.value)} /></label><label>Start time<input value={newTime} maxLength={20} onChange={(e) => setNewTime(e.target.value)} placeholder="6:00 PM" /></label></div>}
      <label>{kind === 'message' ? 'Message' : 'Personal note (optional)'}<textarea rows="3" required={kind === 'message'} maxLength={3000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={kind === 'declined' ? 'We already have an event that night, but…' : 'Added to the email in a highlighted box.'} /></label>
      {kind !== 'message' && <label className="adm-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} /> Email the client</label>}
      {error && <p className="adm-alert" role="alert">{error}</p>}
      <div className="adm-row-btns"><button className="adm-btn primary" disabled={busy}>{busy ? 'Working…' : kind === 'message' ? 'Send message' : a.label + (notify ? ' and email' : '')}</button><button type="button" className="adm-btn ghost" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}
