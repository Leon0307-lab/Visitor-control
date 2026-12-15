// Firebase-Anbindung, Nummernvergabe, Anmeldung, Statuslogik
import { firebaseConfig } from './config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import * as A from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import * as F from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { $, esc, today, now, ls, icon, toast, form } from './ui.js';
export const LOGO_URL = new URL('../img/logo.jpg', import.meta.url).href;
export * from './ui.js';

const app = initializeApp(firebaseConfig);
export const auth = A.getAuth(app), db = F.getFirestore(app);
export let me = null;
export const mail = no => no.trim().toLowerCase() + '@visitor-control.local';
export const isAdmin = () => me?.role === 'admin';
export const canManage = () => ['admin', 'verwaltung', 'staff'].includes(me?.role);
export const roleName = r => ({ admin: 'Administrator', verwaltung: 'Verwaltung', staff: 'Verwaltung', kontrolle: 'Kontrolldienst' }[r] || r);

export const DEFAULTS = { name: 'VISITOR CONTROL', address: '', contact: '', logo: '', validityDays: 365, expiryWarnDays: 30, idleMinutes: 10,
  reasons: 'Missbrauch des Ausweises\nMissachtung von Anweisungen\nUnberechtigter Zutritt\nWiederholte Verstöße\nSonstiges', purposes: 'Besprechung\nLieferung / Abholung\nWartung / Service\nBewerbung\nPrivater Besuch\nSonstiges', areas: 'Empfang\nVerwaltung\nWerkstatt\nLager\nGesamtes Gelände' };
export const lines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
export const cfg = S => ({ ...DEFAULTS, ...(S.settings?.find(s => s.id === 'org') || {}) });

export async function nextNo(prefix) {
  const d = today(), isId = prefix === 'ID';
  const key = isId ? 'ID' : prefix + '-' + (prefix === 'MP' ? d.slice(0, 7) : d.slice(0, 4));
  const ref = F.doc(db, 'counters', key);
  const n = await F.runTransaction(db, async t => { const s = await t.get(ref), n = s.exists() ? s.data().n + 1 : 1; t.set(ref, { n }); return n; });
  return isId ? d.replaceAll('-', '') + String(n).padStart(5, '0') : key + '-' + String(n).padStart(6, '0');
}
const meta = () => ({ createdAt: now(), createdBy: me.no });
export async function audit(action, ref = '', details = '') {
  const no = await nextNo('AE');
  await F.setDoc(F.doc(db, 'audit', no), { ...meta(), uid: auth.currentUser.uid, action, ref, details: String(details).slice(0, 600) });
}
export async function create(col, id, data) { const o = { ...data, ...meta() }; await F.setDoc(F.doc(db, col, id), o); await audit('Angelegt: ' + col, id); return { id, ...o }; }
export async function update(col, id, data, details = '') { await F.updateDoc(F.doc(db, col, id), data); await audit('Geändert: ' + col, id, details || JSON.stringify(data)); }
export async function fresh(col, id) { const s = await F.getDocFromServer(F.doc(db, col, id)); return s.exists() ? { id, ...s.data() } : null; }
export async function freshWhere(col, field, value) { const s = await F.getDocsFromServer(F.query(F.collection(db, col), F.where(field, '==', value))); return s.docs.map(d => ({ id: d.id, ...d.data() })); }
export async function loadAll(col) { const s = await F.getDocsFromServer(F.collection(db, col)); return s.docs.map(d => ({ id: d.id, ...d.data() })); }
export function watch(cols, state, onChange) {
  return Promise.all(cols.map(c => new Promise((ok, fail) => F.onSnapshot(F.collection(db, c), s => { state[c] = s.docs.map(d => ({ id: d.id, ...d.data() })); ok(); onChange(c); }, fail))));
}

/* ---------- Statuslogik ---------- */
export const activeSusp = (list, pid) => (list || []).filter(s => s.personId === pid && !s.liftedAt && s.from <= today() && (!s.until || s.until >= today()));
export const latestCard = (S, pid) => S.cards.filter(c => c.personId === pid).sort((a, b) => b.id.localeCompare(a.id))[0];
export function cardStatus(card, person, susp) {
  if (!card || !person) return ['gray', 'NICHT GEFUNDEN'];
  const a = activeSusp(susp, person.id);
  if (a.some(s => s.type !== 'Vorläufige Prüfung')) return ['red', 'GESPERRT'];
  if (!card.active || person.archived) return ['red', 'UNGÜLTIG'];
  if (a.length) return ['orange', 'VORLÄUFIGE PRÜFUNG'];
  if (card.to < today()) return ['orange', 'ABGELAUFEN'];
  if (card.from > today()) return ['orange', 'NOCH NICHT GÜLTIG'];
  return ['green', 'GÜLTIG'];
}
export function personStats(S, pid) {
  const v = S.violations.filter(x => x.personId === pid), since = new Date(Date.now() - 365 * 864e5).toISOString();
  const open = S.payments.filter(p => p.personId === pid && p.status === 'Offen').reduce((s, p) => s + (+(S.violations.find(x => x.id === p.id)?.amount) || 0), 0);
  return { total: v.length, year: v.filter(x => x.createdAt >= since).length, open, last: [...v].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3), visit: (S.visits || []).find(x => x.personId === pid && !x.outAt) };
}

/* ---------- Darstellung ---------- */
export function initTheme() {
  const t = ls.get('vc-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); document.documentElement.dataset.theme = t;
}
export function toggleTheme() { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; ls.set('vc-theme', t); }
initTheme();

/* ---------- Anmeldung ---------- */
let idleMin = 10, timer;
export function setIdle(m) { idleMin = Math.max(2, +m || 10); resetIdle(); }
function resetIdle() { clearTimeout(timer); timer = setTimeout(() => { toast('Automatisch abgemeldet (Inaktivität).'); setTimeout(logout, 800); }, idleMin * 60000); }
['pointerdown', 'keydown', 'touchstart'].forEach(v => addEventListener(v, () => me && resetIdle(), { passive: true }));
export const logout = () => A.signOut(auth);

export function login(title, onReady) {
  A.setPersistence(auth, A.browserSessionPersistence);
  const el = $('#app'); let pin = '';
  const fails = () => { try { return JSON.parse(ls.get('vc-fail') || '{}'); } catch { return {}; } };
  const show = (msg = '') => {
    pin = '';
    el.innerHTML = `<div class="loginwrap"><div class="loginbox"><img class="loginlogo" src="${LOGO_URL}" alt="Avdija IT &amp; Digitalservice"><h1>VISITOR CONTROL</h1><p class="sub">${esc(title)}</p>
    <input id="no" placeholder="Mitarbeiternummer (EMP-DE-XXXX)" autocapitalize="characters" autocomplete="username" spellcheck="false" aria-label="Mitarbeiternummer" value="${esc(ls.get('vc-last-no') || '')}">
    <div class="pindots" id="dots" aria-label="PIN-Eingabe">${'<i></i>'.repeat(6)}</div>
    <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join('')}<button type="button" class="fn" data-k="C">Löschen</button><button type="button" data-k="0">0</button><button type="button" class="fn" data-k="B">⌫</button></div>
    <button class="btn block" id="go">Anmelden</button><p class="err" id="msg">${esc(msg)}</p></div></div>`;
    const dots = () => [...document.querySelectorAll('#dots i')].forEach((d, i) => d.classList.toggle('on', i < pin.length));
    const key = k => { pin = k === 'C' ? '' : k === 'B' ? pin.slice(0, -1) : (pin + k).slice(0, 6); dots(); };
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => key(b.dataset.k));
    $('#no').onkeydown = e => { if (e.key === 'Enter') $('#go').click(); };
    document.onkeydown = e => { if (document.activeElement.id === 'no') return; if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('B'); else if (e.key === 'Enter') $('#go')?.click(); };
    $('#go').onclick = async () => {
      const f = fails(), left = (f.until || 0) - Date.now();
      if (left > 0) return $('#msg').textContent = `Zu viele Fehlversuche. Bitte ${Math.ceil(left / 1000)} Sekunden warten.`;
      if (!$('#no').value.trim()) return $('#msg').textContent = 'Bitte Mitarbeiternummer eingeben.';
      if (pin.length !== 6) return $('#msg').textContent = 'Die PIN besteht aus 6 Ziffern.';
      $('#go').disabled = true;
      try { await A.signInWithEmailAndPassword(auth, mail($('#no').value), pin); ls.set('vc-fail', '{}'); ls.set('vc-last-no', $('#no').value.trim().toUpperCase()); }
      catch (e) {
        const n = (f.n || 0) + 1; ls.set('vc-fail', JSON.stringify({ n, until: n >= 5 ? Date.now() + Math.min(300, 30 * (n - 4)) * 1000 : 0 }));
        show(e.code === 'auth/too-many-requests' ? 'Zu viele Versuche. Bitte später erneut versuchen.' : n >= 5 ? 'Zu viele Fehlversuche. Anmeldung kurz gesperrt.' : 'Anmeldung fehlgeschlagen. Nummer oder PIN prüfen.');
      }
    };
  };
  A.onAuthStateChanged(auth, async u => {
    if (!u) return me ? location.reload() : show();
    try {
      const e = await fresh('employees', u.uid);
      if (!e || !e.active) { await A.signOut(auth); return show('Konto nicht freigeschaltet. Bitte Administrator kontaktieren.'); }
      me = { ...e, uid: u.uid }; document.onkeydown = null; await audit('Anmeldung', '', navigator.userAgent.slice(0, 80)); resetIdle(); await onReady();
    } catch (e) { el.innerHTML = `<div class="loginwrap"><div class="loginbox"><h2>Fehler beim Laden</h2><p class="err">${esc(e.message)}</p><button class="btn" onclick="location.reload()">Neu laden</button></div></div>`; }
  });
}
export async function createEmployee(no, name, role, pin) {
  const second = initializeApp(firebaseConfig, 'second' + Date.now()), a = A.getAuth(second);
  await A.setPersistence(a, A.inMemoryPersistence);
  const c = await A.createUserWithEmailAndPassword(a, mail(no), pin); await A.signOut(a);
  await create('employees', c.user.uid, { no, name, role, active: true });
}
// Erneute PIN-Prüfung plus Mitarbeiterunterschrift bei wichtigen Handlungen
export const confirmFields = () => [{ t: 'info', n: 'ci', html: '<b>Bestätigung durch Mitarbeiter</b>' }, { n: 'staffSig', l: 'Unterschrift Mitarbeiter', t: 'sig', req: 1 }, { n: 'pin', l: 'Eigene PIN zur Bestätigung', t: 'password', req: 1, max: 6, ph: '6 Ziffern' }];
export async function confirmPin(v) {
  try { await A.reauthenticateWithCredential(auth.currentUser, A.EmailAuthProvider.credential(mail(me.no), v.pin)); }
  catch { throw Error('PIN falsch oder Prüfung nicht möglich.'); }
  delete v.pin; return { staffSig: v.staffSig, staffNo: me.no, staffName: me.name, pinVerified: true };
}
export function pinDialog() {
  form('PIN ändern', [{ n: 'old', l: 'Aktuelle PIN', t: 'password', req: 1, max: 6 }, { n: 'n1', l: 'Neue PIN (6 Ziffern)', t: 'password', req: 1, max: 6 }, { n: 'n2', l: 'Neue PIN wiederholen', t: 'password', req: 1, max: 6 }], async v => {
    if (!/^\d{6}$/.test(v.n1)) throw Error('Die neue PIN muss aus genau 6 Ziffern bestehen.'); if (v.n1 !== v.n2) throw Error('Die Wiederholung stimmt nicht überein.');
    if (/^(\d)\1{5}$/.test(v.n1) || '0123456789876543210'.includes(v.n1)) throw Error('Bitte keine einfache Ziffernfolge wählen.');
    try { await A.reauthenticateWithCredential(auth.currentUser, A.EmailAuthProvider.credential(mail(me.no), v.old)); } catch { throw Error('Aktuelle PIN ist falsch.'); }
    await A.updatePassword(auth.currentUser, v.n1); await audit('PIN geändert', me.no); toast('PIN wurde geändert.', 'ok');
  });
}
export { F };
