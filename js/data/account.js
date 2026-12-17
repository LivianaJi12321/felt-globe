// DEMO accounts. They live in this browser only, so they show how signing in would feel
// but do NOT sync between computers. For real accounts, replace this file (and store.js)
// with a cloud service such as Supabase or Firebase and keep the same functions.
// Every key starts with felt-globe: so this site never shares saved places or accounts with another site on the same address.
const PREFIX = 'felt-globe:';
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(PREFIX + key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => localStorage.setItem(PREFIX + key, JSON.stringify(value));
const newDatabase = () => `felt-globe-${crypto.randomUUID()}`;

const accounts = () => new Map(read('demo-accounts', []));
const saveAccounts = map => write('demo-accounts', [...map]);
const guestDatabase = () => read('guest-db', 'felt-globe');
const toKey = name => name.trim().normalize('NFC').toLowerCase();

const toHex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

/** The password itself is never stored, only a salted hash of it. */
async function hashPassword(password, salt) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 600000 }, raw, 256);
  return toHex(new Uint8Array(bits));
}

/** { name, db } of the signed-in person, or null for a guest. */
export const currentUser = () => accounts().get(read('demo-session', null)) ?? null;
/** Every account has its own globe; a guest has one too. */
export const currentDatabase = () => currentUser()?.db ?? guestDatabase();

/** Returns null on success, or the i18n key of the problem. A new account always starts with an empty globe. */
export async function signUp(name, password) {
  if (!/^[\p{L}\p{N}_-]{2,20}$/u.test(name.trim())) return 'badUsername';
  if (password.length < 8) return 'shortPassword';
  const key = toKey(name);
  if (accounts().has(key)) return 'usernameTaken';
  const salt = crypto.randomUUID();
  const hash = await hashPassword(password, salt);
  const all = accounts();
  all.set(key, { name: name.trim(), salt, hash, db: newDatabase() });
  saveAccounts(all);
  write('demo-session', key);
  return null;
}

export async function logIn(name, password) {
  const key = toKey(name), account = accounts().get(key);
  if (!account || await hashPassword(password, account.salt) !== account.hash) return 'wrongLogin';
  write('demo-session', key);
  return null;
}

export const logOut = () => localStorage.removeItem(PREFIX + 'demo-session');
