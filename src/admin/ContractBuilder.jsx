import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, Save, Send, Link2, Printer, ExternalLink, Ban, Plus, BadgeDollarSign, ChevronDown, ChevronUp } from 'lucide-react';
import { supabase, callAdminFunction, contractLink } from './client.js';
import { PRICING, PAYMENTS, money, hourLabel } from '../data/site.js';
import { ContractDocument, BookingSummary, stamp } from '../contract/ContractDocument.jsx';
import { DEFAULT_TERMS } from '../contract/terms.js';

const FIELDS = ['client_name', 'client_email', 'client_phone', 'event_type', 'event_date', 'event_time', 'venue_name', 'venue_address', 'guest_count', 'package', 'package_name', 'hours', 'package_price', 'travel_fee', 'discount', 'total', 'deposit', 'backdrop', 'notes', 'terms'];
const int = (v) => Math.max(0, Math.round(Number(v) || 0));
const defaultDeposit = (total) => Math.round((total * PAYMENTS.depositPercent) / 100);

// A new contract starts from everything the client already told us in their booking request.
function fromBooking(b) {
  const pkg = PRICING[b.package] ? b.package : 'prints';
  const hours = Math.min(5, Math.max(2, Number(b.hours) || 2));
  const price = PRICING[pkg].tiers[hours - 2];
  return {
    client_name: b.name, client_email: b.email, client_phone: b.phone || '', event_type: b.event_type || '',
    event_date: b.event_date, event_time: b.event_time || '', venue_name: '', venue_address: b.venue || '', guest_count: '',
    package: pkg, package_name: PRICING[pkg].name, hours, package_price: price, travel_fee: 0, discount: 0,
    total: price, deposit: defaultDeposit(price), backdrop: b.backdrop || 'White (included)', notes: '', terms: DEFAULT_TERMS,
  };
}
const fromContract = (c) => Object.fromEntries(FIELDS.map((k) => [k, c[k] ?? '']));

export function ContractBuilder({ booking, onSaved, onSent, onBooking, startOpen = false }) {
  const [list, setList] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(startOpen);
  const [form, setForm] = useState(() => fromBooking(booking));
  const [depositTouched, setDepositTouched] = useState(false);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [payMethod, setPayMethod] = useState('zelle');
  const [notifyPaid, setNotifyPaid] = useState(true);

  const current = list.find((c) => c.status !== 'void') || null;
  const locked = current && current.status === 'signed';

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('contracts').select('*').eq('booking_id', booking.id).order('created_at', { ascending: false });
    if (error) { setMsg(error.message); return; }
    setList(data || []); setLoaded(true);
    const live = (data || []).find((c) => c.status !== 'void');
    if (live) { setForm(fromContract(live)); setDepositTouched(true); }
  }, [booking.id]);
  useEffect(() => { load(); }, [load]);

  const set = (k, v) => setForm((f) => {
    const next = { ...f, [k]: v };
    if (k === 'package' || k === 'hours') {
      const pkg = PRICING[next.package] ? next.package : 'prints';
      next.package_name = PRICING[pkg].name;
      next.package_price = PRICING[pkg].tiers[(Number(next.hours) || 2) - 2];
    }
    next.total = Math.max(0, int(next.package_price) + int(next.travel_fee) - int(next.discount));
    if (k === 'deposit') setDepositTouched(true);
    else if (!depositTouched) next.deposit = defaultDeposit(next.total);
    return next;
  });

  const row = useMemo(() => ({
    ...form, booking_id: booking.id, hours: Number(form.hours) || 2,
    package_price: int(form.package_price), travel_fee: int(form.travel_fee), discount: int(form.discount), total: int(form.total), deposit: int(form.deposit),
    guest_count: form.guest_count === '' || form.guest_count === null ? null : int(form.guest_count),
  }), [form, booking.id]);

  async function save() {
    setBusy('save'); setMsg('');
    const q = current ? supabase.from('contracts').update(row).eq('id', current.id) : supabase.from('contracts').insert(row);
    const { data, error } = await q.select('*').single();
    setBusy('');
    if (error) { setMsg('Could not save: ' + error.message); return null; }
    await load(); onSaved?.();
    setMsg(current?.status === 'sent' ? 'Saved. The client’s link already shows these changes.' : 'Draft saved.');
    return data;
  }
  async function send() {
    const saved = await save();
    if (!saved) return;
    setBusy('send');
    try {
      const r = await callAdminFunction({ booking_id: booking.id, action: 'contract', contract_id: saved.id });
      await load(); onSent?.();
      setMsg(r.emailed ? 'Contract sent! The client got an email with their private link.' : 'Contract is ready, but the email did not send' + (r.email_error ? ': ' + r.email_error : '') + '. Copy the link and send it yourself.');
    } catch (err) { setMsg(err.message); }
    setBusy('');
  }
  async function voidIt() {
    if (!window.confirm('Void this contract? The client link will stop working. You can then make a new one.')) return;
    const { error } = await supabase.from('contracts').update({ status: 'void' }).eq('id', current.id);
    if (error) { setMsg(error.message); return; }
    await load(); onSaved?.();
    setForm(fromBooking(booking)); setDepositTouched(false); setMsg('Contract voided.');
  }
  async function markPaid() {
    const amount = int(current.deposit) || int(current.total);
    if (!window.confirm(`Mark the ${money(amount)} deposit as received by ${payMethod}?${notifyPaid ? ' The client will get a receipt email.' : ''}`)) return;
    setBusy('paid');
    try {
      const r = await callAdminFunction({ booking_id: booking.id, action: 'paid', method: payMethod, notify: notifyPaid });
      if (r.booking) onBooking?.(r.booking);
      await load(); onSent?.();
      setMsg(r.emailed ? 'Deposit marked paid and the client got their receipt. The booking is now confirmed.' : 'Deposit marked paid. The booking is now confirmed.' + (r.email_error ? ' Receipt email not sent: ' + r.email_error : ''));
    } catch (err) { setMsg(err.message); }
    setBusy('');
  }
  async function copy() {
    try { await navigator.clipboard.writeText(contractLink(current.token)); setMsg('Client link copied.'); }
    catch { window.prompt('Copy the client link:', contractLink(current.token)); }
  }

  const preview = locked ? current : { ...row, status: current?.status || 'draft', sent_at: current?.sent_at };
  const statusLabel = !current ? 'No contract yet' : current.status === 'signed' ? `Signed by ${current.signer_name} · ${stamp(current.signed_at)}` : current.status === 'sent' ? `Sent ${stamp(current.sent_at)} · awaiting signature` : 'Draft (not sent)';
  const payLabel = current && current.status === 'signed' ? (current.payment_status === 'paid' ? `Deposit paid ${money(current.paid_amount || current.deposit)} (${current.payment_method})` : current.payment_status === 'pending' ? `Deposit pending (${current.payment_method})` : 'Deposit not paid') : '';
  const DEPOSIT_LABEL = `Deposit ($) · default ${PAYMENTS.depositPercent}%`;
  // A plain function (not a component) so inputs keep focus while typing.
  const F = ({ k, label, type = 'text', ...p }) => <label className="adm-f" key={k}><span>{label}</span><input type={type} value={form[k] ?? ''} disabled={locked} onChange={(e) => set(k, e.target.value)} {...p} /></label>;

  return (
    <section className="adm-sub adm-contract">
      <button type="button" className="adm-contract-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <FileText size={20} aria-hidden="true" />
        <span><strong>Contract</strong><small>{loaded ? statusLabel : 'Loading…'}{payLabel ? ' · ' + payLabel : ''}</small></span>
        {open ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
      </button>
      {msg && <p className="adm-flash" role="status">{msg}</p>}
      {open && (
        <div className="adm-builder">
          <div className="adm-builder-form">
            {locked && <p className="adm-warn">This contract is signed, so its details are locked. Void it to issue a new one.</p>}
            <fieldset><legend>Client</legend>
              {F({k: "client_name", label: "Name", maxLength: 100})}
              {F({k: "client_email", label: "Email", type: "email", maxLength: 200})}
              {F({k: "client_phone", label: "Phone", maxLength: 30})}
            </fieldset>
            <fieldset><legend>Event</legend>
              {F({k: "event_type", label: "Occasion", maxLength: 60})}
              <div className="adm-pair">{F({k: "event_date", label: "Date", type: "date"})}{F({k: "event_time", label: "Start time", maxLength: 20})}</div>
              {F({k: "venue_name", label: "Venue name", maxLength: 200, placeholder: "The Grand Ballroom"})}
              {F({k: "venue_address", label: "Address", maxLength: 300})}
              <div className="adm-pair">{F({k: "guest_count", label: "Guest count", type: "number", min: "0"})}{F({k: "backdrop", label: "Backdrop", maxLength: 250})}</div>
            </fieldset>
            <fieldset><legend>Package & price</legend>
              <div className="adm-pair">
                <label className="adm-f"><span>Package</span><select value={form.package} disabled={locked} onChange={(e) => set('package', e.target.value)}>{Object.entries(PRICING).map(([k, p]) => <option key={k} value={k}>{p.name} ({k === 'prints' ? 'prints' : 'digital'})</option>)}</select></label>
                <label className="adm-f"><span>Hours</span><select value={form.hours} disabled={locked} onChange={(e) => set('hours', Number(e.target.value))}>{[2, 3, 4, 5].map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}</select></label>
              </div>
              <div className="adm-pair">{F({k: "package_price", label: "Package price ($)", type: "number", min: "0"})}{F({k: "travel_fee", label: "Travel fee ($)", type: "number", min: "0"})}</div>
              <div className="adm-pair">{F({k: "discount", label: "Discount ($)", type: "number", min: "0"})}{F({k: "deposit", label: DEPOSIT_LABEL, type: "number", min: "0"})}</div>
              <p className="adm-totalline">Total <b>{money(int(form.total))}</b> · Balance after deposit <b>{money(Math.max(0, int(form.total) - int(form.deposit)))}</b></p>
            </fieldset>
            <fieldset><legend>Notes & terms</legend>
              <label className="adm-f"><span>Notes for this event</span><textarea rows="3" maxLength={4000} value={form.notes ?? ''} disabled={locked} onChange={(e) => set('notes', e.target.value)} placeholder="Print design theme, arrival details, parking…" /></label>
              <label className="adm-f"><span>Terms (blank line between sections; “Title. Text” becomes a heading)</span><textarea rows="8" maxLength={20000} value={form.terms ?? ''} disabled={locked} onChange={(e) => set('terms', e.target.value)} /></label>
            </fieldset>
            <div className="adm-row-btns">
              {!locked && <button type="button" className="adm-btn" onClick={save} disabled={!!busy}><Save size={16} aria-hidden="true" /> {busy === 'save' ? 'Saving…' : 'Save draft'}</button>}
              {!locked && <button type="button" className="adm-btn primary" onClick={send} disabled={!!busy}><Send size={16} aria-hidden="true" /> {busy === 'send' ? 'Sending…' : current?.status === 'sent' ? 'Save & resend to client' : 'Send to client'}</button>}
              <button type="button" className="adm-btn ghost" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print / PDF</button>
              {current && current.status !== 'draft' && <button type="button" className="adm-btn ghost" onClick={copy}><Link2 size={16} aria-hidden="true" /> Copy client link</button>}
              {current && current.status !== 'draft' && <a className="adm-btn ghost" href={contractLink(current.token)} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> Open client page</a>}
              {current && current.status !== 'draft' && <button type="button" className="adm-btn ghost danger" onClick={voidIt}><Ban size={16} aria-hidden="true" /> Void</button>}
              {!current && list.length > 0 && <span className="adm-muted"><Plus size={14} aria-hidden="true" /> Fill in the form to issue a new contract.</span>}
            </div>
            {locked && current.payment_status !== 'paid' && (
              <div className="adm-pay">
                <strong><BadgeDollarSign size={18} aria-hidden="true" /> Record the deposit</strong>
                <p className="adm-muted">Card payments through Stripe are marked paid automatically. For Zelle ({PAYMENTS.zelle.phone}, {PAYMENTS.zelle.name}) or cash, check your account, then:</p>
                <div className="adm-row-btns"><select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} aria-label="Payment method"><option value="zelle">Zelle</option><option value="cash">Cash</option><option value="stripe">Card (Stripe)</option><option value="other">Other</option></select><label className="adm-check"><input type="checkbox" checked={notifyPaid} onChange={(e) => setNotifyPaid(e.target.checked)} /> Email a receipt</label><button type="button" className="adm-btn primary" onClick={markPaid} disabled={!!busy}>{busy === 'paid' ? 'Saving…' : 'Mark deposit paid'}</button></div>
              </div>
            )}
          </div>
          <div className="adm-preview">
            <p className="adm-muted">Live preview: what the client sees</p>
            <BookingSummary c={preview} />
            <div className="adm-preview-doc"><ContractDocument c={preview} /></div>
          </div>
        </div>
      )}
    </section>
  );
}
