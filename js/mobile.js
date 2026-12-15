import { $, $$, esc, de, time, money, today, now, dur, localDay, daysUntil, badge, statusBadge, icon, toast, form, ask, modal, LOGO_URL, login, logout, me, roleName, watch, nextNo, create, fresh, freshWhere, cfg, cardStatus, latestCard, activeSusp, personStats, toggleTheme, pinDialog, setIdle, canManage } from './core.js';
import * as docs from './docs.js';
import { violationDialog, blockDialog, checkInDialog, checkOut } from './shared.js';

const S = { settings: [], visits: [], violations: [], payments: [], suspensions: [], controls: [] };
let view = 'home', scanner = null, actions = [], tab = 'Anwesend', last = null;
const act = fn => `data-a="${actions.push(fn) - 1}"`;
const name = docs.pname;

function shell() {
  $('#app').innerHTML = `<div class="mshell"><div class="offline" id="off" hidden>Keine Verbindung – Prüfungen sind nicht möglich</div><div class="mtop"><img src="${cfg(S).logo || LOGO_URL}" alt="Logo"><b>Kontrolle</b><small><span class="dot" id="dot"></span>${esc(me.name)}</small></div><div class="mcontent" id="mc"></div>
  <nav class="mnav"><div>${[['home', 'home', 'Start'], ['search', 'search', 'Suche'], ['scan', 'scan', 'Scannen'], ['visits', 'door', 'Besucher'], ['more', 'more', 'Mehr']].map(([v, i, l]) => v === 'scan' ? `<button class="scanfab" data-v="scan"><span>${icon('scan', 26)}</span>${l}</button>` : `<button data-v="${v}">${icon(i, 22)}${l}</button>`).join('')}</div></nav></div>`;
  $$('[data-v]').forEach(b => b.onclick = () => show(b.dataset.v));
  const net = () => { const on = navigator.onLine; $('#off').hidden = on; $('#dot').classList.toggle('off', !on); }; addEventListener('online', net); addEventListener('offline', net); net();
}
async function stopCam() { if (scanner) { try { await scanner.stop(); } catch {} scanner = null; } }
function paint(html, nav) { const c = $('#mc'); c.innerHTML = html; $$('[data-a]', c).forEach(b => b.onclick = async () => { try { await actions[b.dataset.a](); } catch (e) { toast(e.message || String(e), 'error'); } }); $$('.mnav [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === nav)); scrollTo(0, 0); }
async function show(v) { await stopCam(); view = v; ({ home, search, scan, visits, mine, more }[v] || home)(); }

/* ---------- Start ---------- */
function home() {
  const mineToday = l => (l || []).filter(x => x.createdBy === me.no && localDay(x.createdAt) === today()).length;
  paint(`<div class="mstats"><div><b>${mineToday(S.controls)}</b><span>Kontrollen heute</span></div><div><b>${mineToday(S.violations)}</b><span>Verstöße heute</span></div><div><b>${S.visits.filter(v => !v.outAt).length}</b><span>Anwesend</span></div></div>
  <div class="tiles"><button class="tile big" ${act(() => show('scan'))}>${icon('scan', 40)}Ausweis scannen</button>
  <button class="tile" ${act(manual)}>${icon('edit', 26)}Nummer eingeben</button><button class="tile" ${act(() => show('search'))}>${icon('search', 26)}Person suchen</button>
  <button class="tile" ${act(() => pickPerson('Verstoß erfassen', p => violationDialog(S, p, latestCard(S, p.id), afterViolation)))}>${icon('alert', 26)}Verstoß erfassen</button><button class="tile" ${act(() => show('visits'))}>${icon('door', 26)}Besucherbuch</button>
  <button class="tile" ${act(mine)}>${icon('list', 26)}Meine Vorgänge</button><button class="tile" ${act(() => docs.dayReport())}>${icon('file', 26)}Tagesbericht</button></div>
  <h3>Zuletzt geprüft</h3>${list([...S.controls].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5), c => [name(c.personId), `${c.result} · ${time(c.createdAt)}`, () => c.personId && check(c.personId)], 'Noch keine Kontrollen.')}`, 'home');
}
const list = (items, fn, empty) => items.length ? `<div class="list">${items.map(x => { const [t, s, f, r] = fn(x); return `<div class="item" ${act(f || (() => {}))}><div class="grow"><b>${esc(t)}</b><br><small>${esc(s)}</small></div>${r || ''}</div>`; }).join('')}</div>` : `<p class="muted">${empty}</p>`;
function manual() { form('Nummer eingeben', [{ n: 'q', l: 'Ausweisnummer (AUS-…) oder Personen-ID', req: 1, ph: 'z. B. AUS-2026-000001' }], v => { check(v.q); }, { okText: 'Prüfen' }); }
function pickPerson(title, fn) {
  const d = modal(title, `<input id="pq" type="search" placeholder="Name, ID oder Firma …" autocomplete="off"><div id="pr"></div>`);
  $('#pq', d).oninput = e => { const q = e.target.value.toLowerCase(); $('#pr', d).innerHTML = q.length < 2 ? '' : `<div class="list">${found(q).slice(0, 12).map(p => `<div class="item" data-id="${p.id}"><div class="grow"><b>${esc(p.first + ' ' + p.last)}</b><br><small>${esc([p.company, p.id].filter(Boolean).join(' · '))}</small></div></div>`).join('') || '<p class="muted" style="padding:10px">Keine Treffer.</p>'}</div>`; $$('[data-id]', d).forEach(i => i.onclick = () => { d.close(); fn(S.persons.find(p => p.id === i.dataset.id)); }); };
}
const found = q => S.persons.filter(p => `${p.first} ${p.last} ${p.id} ${p.company || ''} ${p.phone || ''} ${S.cards.filter(c => c.personId === p.id).map(c => c.id).join(' ')}`.toLowerCase().includes(q));

/* ---------- Scannen ---------- */
async function scan() {
  paint(`<h2>Ausweis scannen</h2><div id="reader"></div><p class="muted" id="msg">Kamera wird gestartet …</p><button class="btn block ghost" ${act(manual)}>${icon('edit', 16)} Nummer manuell eingeben</button>`, 'scan');
  try {
    const m = await import('https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/+esm'), { Html5Qrcode, Html5QrcodeSupportedFormats: Fm } = m;
    scanner = new Html5Qrcode('reader', { formatsToSupport: [Fm.CODE_128, Fm.QR_CODE], useBarCodeDetectorIfSupported: true, verbose: false }); let done = false;
    await scanner.start({ facingMode: 'environment' }, { fps: 12, qrbox: (w, h) => ({ width: Math.floor(Math.min(w, 420) * .9), height: Math.floor(Math.min(h, 260) * .6) }) }, async text => { if (done) return; done = true; await stopCam(); navigator.vibrate?.(60); let u; try { u = new URL(text); } catch {} check(u ? u.searchParams.get('c') || text : text); }, () => {});
    $('#msg').textContent = 'Barcode des Ausweises in den Rahmen halten.';
  } catch (e) { const m = $('#msg'); if (m) m.textContent = 'Kamera nicht verfügbar (' + (e.message || e) + '). Bitte Kamera-Zugriff erlauben oder die Nummer manuell eingeben.'; }
}

/* ---------- Prüfergebnis ---------- */
async function check(raw) {
  const no = String(raw || '').trim().toUpperCase(); view = 'result';
  paint(`<div class="verdict gray"><h1>Prüfung läuft …</h1></div>`, 'scan');
  try {
    if (!navigator.onLine) throw Error('Keine Internetverbindung.');
    let card = null, person = null;
    if (/^AUS-\d{4}-\d{6}$/.test(no)) card = await fresh('cards', no); else if (/^\d{13}$/.test(no)) { const c = latestCard(S, no); if (c) card = await fresh('cards', c.id); }
    if (card) person = await fresh('persons', card.personId); else if (/^\d{13}$/.test(no)) person = await fresh('persons', no);
    const pid = person?.id || '-', [susp, vio, pay, vis] = await Promise.all(['suspensions', 'violations', 'payments', 'visits'].map(c => freshWhere(c, 'personId', pid)));
    const st = person && !card ? ['red', 'KEIN AUSWEIS'] : cardStatus(card, person, susp), [color, label] = st, stats = personStats({ violations: vio, payments: pay, visits: vis }, pid), a = activeSusp(susp, pid);
    const ko = await nextNo('KO'); await create('controls', ko, { cardNo: card?.id || no.slice(0, 40), personId: person?.id || '', result: label, device: navigator.userAgent.slice(0, 80) });
    last = { person, card, st };
    const sub = { GÜLTIG: `Gültig bis ${de(card?.to)} (noch ${card ? daysUntil(card.to) : 0} Tage)`, GESPERRT: a[0] ? `${a[0].reason}${a[0].until ? ' · bis ' + de(a[0].until) : ' · unbefristet'}` : '', ABGELAUFEN: card ? 'Abgelaufen am ' + de(card.to) : '', UNGÜLTIG: 'Ausweis deaktiviert oder Person archiviert', 'VORLÄUFIGE PRÜFUNG': a[0] ? 'Sperre zur Prüfung bis ' + de(a[0].until) : '', 'NICHT GEFUNDEN': 'Zu dieser Nummer gibt es keinen Eintrag.', 'NOCH NICHT GÜLTIG': card ? 'Gültig ab ' + de(card.from) : '', 'KEIN AUSWEIS': 'Für diese Person liegt kein Ausweis vor.' }[label] || '';
    paint(`<div class="verdict ${color}">${icon({ green: 'check', red: 'ban', orange: 'alert', gray: 'search' }[color], 46)}<h1>${label}</h1><p>${esc(sub)}</p></div>
    ${person ? `<div class="card"><div class="pcard">${person.photo ? `<img class="avatar lg" src="${esc(person.photo)}" alt="">` : `<span class="avatar lg">${esc((person.first[0] + person.last[0]).toUpperCase())}</span>`}<div><h2>${esc(person.first + ' ' + person.last)}</h2><div class="muted">${esc([person.category, person.company].filter(Boolean).join(' · '))}</div><small>ID ${person.id}<br>${esc(card?.id || '')}</small></div></div>
      <div class="chips">${stats.visit ? badge('info', 'anwesend seit ' + time(stats.visit.createdAt)) : ''}${stats.year ? badge(stats.year >= 3 ? 'bad' : 'warn', stats.year + ' Verstöße / 12 Mon.') : badge('ok', 'keine Verstöße (12 Mon.)')}${stats.open ? badge('bad', 'offen: ' + money(stats.open)) : ''}</div></div>
      ${person.alert ? `<div class="alertbox">${icon('alert', 16)} ${esc(person.alert)}</div>` : ''}
      ${a.length ? `<div class="card"><h3>Aktive Sperren</h3>${a.map(s => `<p><b>${s.id}</b> · ${esc(s.type)}<br>${esc(s.reason)} – ${esc(s.note || '')}</p>`).join('')}</div>` : ''}
      ${stats.last.length ? `<div class="card"><h3>Letzte Verstöße</h3>${stats.last.map(v => `<p><b>${esc(v.title)}</b><br><small>${de(v.createdAt)} · ${esc(v.measure)}</small></p>`).join('')}</div>` : ''}
      <div class="grid"><button class="btn block danger" ${act(() => violationDialog(S, person, card, afterViolation))}>${icon('alert', 18)} Verstoß erfassen</button>
      ${stats.visit ? `<button class="btn block" ${act(() => checkOut(stats.visit, () => check(person.id)))}>${icon('out', 18)} Besucher austragen</button>` : `<button class="btn block" ${act(() => checkInDialog({ ...S, visits: vis }, person, card, st, () => check(person.id)))}>${icon('door', 18)} Besucher einchecken</button>`}
      <button class="btn block sec" ${act(() => blockDialog(S, person.id, () => check(person.id)))}>${icon('ban', 18)} Sperre melden</button></div>` : ''}
    <p class="muted" style="text-align:center">Kontrolle ${ko} · ${de(now())}</p><button class="btn block ghost" ${act(() => show('scan'))}>Nächster Ausweis</button>`, 'scan');
  } catch (e) {
    paint(`<div class="verdict gray">${icon('wifi', 46)}<h1>KEINE PRÜFUNG</h1><p>Gültigkeit nicht bestätigt: ${esc(e.message)}</p></div><p class="muted">Ohne Serververbindung darf keine Gültigkeit angenommen werden. Bitte Verbindung prüfen und erneut scannen.</p><button class="btn block" ${act(() => check(no))}>Erneut versuchen</button><button class="btn block ghost" ${act(() => show('home'))}>Zur Startseite</button>`, 'scan');
  }
}
function afterViolation(o) {
  const d = modal('Verstoß gespeichert', `<p><b>${esc(o.id)}</b> wurde gespeichert. Dokumente jetzt erstellen?</p><div class="grid"><button class="btn block" data-k="p">${icon('file', 16)} Protokoll (PDF)</button>${o.warningNo ? `<button class="btn block sec" data-k="w">${icon('file', 16)} ${esc(o.measure)}</button>` : ''}${o.paymentNo ? `<button class="btn block sec" data-k="z">${icon('euro', 16)} Zahlungsaufforderung</button>` : ''}<button class="btn block ghost" data-k="x">Später</button></div>`);
  d.onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; if (k === 'p') docs.violationPdf(o); if (k === 'w') docs.violationPdf(o, o.measure, o.warningNo); if (k === 'z') docs.violationPdf(o, 'Zahlungsaufforderung', o.paymentNo); if (k === 'x') d.close(); };
}

/* ---------- Suche ---------- */
function search() {
  paint(`<h2>Suche</h2><input id="q" type="search" placeholder="Name, Firma, ID, Ausweis- oder Vorgangsnummer" autocomplete="off"><div id="res"></div>`, 'search');
  $('#q').oninput = e => {
    const q = e.target.value.trim().toLowerCase(); actions = []; if (q.length < 2) return $('#res').innerHTML = '';
    const recs = [...S.violations.map(v => ['Verstoß', v]), ...S.suspensions.map(s => ['Sperre', s]), ...S.visits.map(b => ['Besuch', b])].filter(([, x]) => [x.id, x.warningNo, x.paymentNo].filter(Boolean).join(' ').toLowerCase().includes(q)).slice(0, 8);
    $('#res').innerHTML = '<h3>Personen</h3>' + list(found(q).slice(0, 15), p => [p.first + ' ' + p.last, [p.company, p.id].filter(Boolean).join(' · '), () => check(p.id), pBadge(p)], 'Keine Person gefunden.') + (recs.length ? '<h3>Vorgänge</h3>' + list(recs, ([k, x]) => [`${k} ${x.id}`, name(x.personId) + ' · ' + de(x.createdAt), () => check(x.personId)]) : '');
    $$('#res [data-a]').forEach(b => b.onclick = () => actions[b.dataset.a]());
  };
}
const pBadge = p => { const c = latestCard(S, p.id); return statusBadge(p.archived ? ['gray', 'ARCHIV'] : cardStatus(c, p, S.suspensions)); };

/* ---------- Besucherbuch ---------- */
function visits() {
  const pres = S.visits.filter(v => !v.outAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt)), td = S.visits.filter(v => localDay(v.createdAt) === today()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), l = tab === 'Anwesend' ? pres : td;
  paint(`<div class="row sp"><h2 style="margin:0">Besucherbuch</h2><button class="btn sm" ${act(() => pickPerson('Besucher einchecken', p => { const c = latestCard(S, p.id); checkInDialog(S, p, c, cardStatus(c, p, S.suspensions), visits); }))}>${icon('plus', 15)} Einchecken</button></div><div class="seg gap">${[`Anwesend`, `Heute`].map(t => `<button class="${t === tab ? 'on' : ''}" ${act(() => { tab = t; visits(); })}>${t} (${t === 'Anwesend' ? pres.length : td.length})</button>`).join('')}</div>
  ${list(l, v => [name(v.personId), `${[v.purpose, v.host].filter(Boolean).join(' · ')} · ${time(v.createdAt)}${v.outAt ? ' – ' + time(v.outAt) : ' (' + dur(v.createdAt) + ')'}`, () => check(v.personId), v.outAt ? '' : `<button class="btn sm" ${act(() => checkOut(v, visits))}>Austragen</button>`], 'Keine Einträge.')}
  <button class="btn block ghost" ${act(() => docs.visitsPdf(pres, 'Anwesenheitsliste', 'Stand ' + de(now())))}>${icon('print', 16)} Anwesenheitsliste (PDF)</button>`, 'visits');
}

/* ---------- Meine Vorgänge ---------- */
function mine() {
  const m = l => (l || []).filter(x => x.createdBy === me.no).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  paint(`<div class="row sp"><h2 style="margin:0">Meine Vorgänge</h2><button class="btn sm" ${act(() => docs.dayReport())}>${icon('file', 15)} Tagesbericht</button></div><h3>Verstöße</h3>${list(m(S.violations).slice(0, 15), v => [`${v.id} · ${v.title}`, `${name(v.personId)} · ${de(v.createdAt)}`, () => docs.violationPdf(v)], 'Keine Verstöße.')}<h3>Kontrollen</h3>${list(m(S.controls).slice(0, 20), c => [name(c.personId) || c.cardNo, `${c.result} · ${de(c.createdAt)}`, () => c.personId && check(c.personId)], 'Keine Kontrollen.')}`, 'more');
}
function more() {
  paint(`<h2>Mehr</h2><div class="card"><b>${esc(me.name)}</b><br><span class="muted">${esc(me.no)} · ${roleName(me.role)}</span></div><div class="grid"><button class="btn block sec" ${act(mine)}>${icon('list', 18)} Meine Vorgänge</button><button class="btn block sec" ${act(() => docs.dayReport())}>${icon('file', 18)} Tagesbericht (PDF)</button><button class="btn block sec" ${act(toggleTheme)}>${icon('moon', 18)} Hell / Dunkel</button><button class="btn block sec" ${act(pinDialog)}>${icon('key', 18)} PIN ändern</button>
  ${canManage() ? `<a class="btn block ghost" href="../verwaltung/">${icon('settings', 18)} Zur Verwaltung</a>` : ''}<button class="btn block danger" ${act(logout)}>${icon('out', 18)} Abmelden</button></div>
  <p class="muted">Tipp: Über „Teilen → Zum Home-Bildschirm“ wird die App wie eine normale App gestartet.</p>`, 'more');
}

login('Diensthandy', async () => {
  let ready = false;
  await watch(['persons', 'cards', 'catalog', 'controls', 'violations', 'payments', 'visits', 'suspensions', 'settings'], S, () => { docs.bind(S); if (ready && ['visits', 'home'].includes(view)) show(view); });
  docs.bind(S); setIdle(cfg(S).idleMinutes); shell(); ready = true; document.title = 'Kontrolle – ' + cfg(S).name;
  navigator.serviceWorker?.register('../sw.js').catch(() => {});
  const c = new URLSearchParams(location.search).get('c'); c ? check(c) : home();
});
