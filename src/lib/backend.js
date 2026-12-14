// Public connection details for the Supabase project behind bookings, the admin area and contracts.
// The URL and anon key are public by design: Row Level Security in supabase/migrations decides what
// they can do (the public may only insert a booking request; everything else needs an admin sign-in).
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || 'https://sfiqulwxfkqzzrzpvgfs.supabase.co').replace(/\/+$/, '');
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export const backendReady = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const headers = (extra = {}) => ({ apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json', ...extra });

const newId = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
}));

// Saves a booking request with a plain fetch (no Supabase library in the public bundle), then asks the
// "booking-received" function to send the client a confirmation email. Resolves to true when saved.
export async function saveBookingRequest(row) {
  if (!backendReady()) return false;
  const id = newId();
  const res = await fetch(SUPABASE_URL + '/rest/v1/bookings', {
    method: 'POST',
    headers: headers({ Prefer: 'return=minimal' }),
    body: JSON.stringify({ id, ...row }),
  });
  if (!res.ok) throw new Error('booking save failed (' + res.status + ')');
  // Fire and forget: the request is saved even if this email cannot be sent.
  fetch(SUPABASE_URL + '/functions/v1/booking-received', { method: 'POST', headers: headers(), body: JSON.stringify({ id }) }).catch(() => {});
  return true;
}

// Calls a public Edge Function (used for the Square deposit checkout).
export async function callFunction(name, body) {
  const res = await fetch(SUPABASE_URL + '/functions/v1/' + name, { method: 'POST', headers: headers(), body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data && data.error) || 'Request failed (' + res.status + ')');
  return data;
}

// Calls a Postgres function exposed through the REST API (used by the client contract page).
export async function rpc(name, args) {
  const res = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + name, { method: 'POST', headers: headers(), body: JSON.stringify(args) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data && (data.message || data.error)) || 'Request failed (' + res.status + ')');
  return data;
}
