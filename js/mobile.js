import { $, esc, de, now, login, logout, me, watch, nextNo, create, fresh, form, cardStatus, addViolation, activeSusp, db, F } from './core.js';

const S = {}; let scanner;
const qs = new URLSearchParams(location.search);
async function stop() { if (scanner) { try { await scanner.stop(); } catch {} scanner = null; } }
function page(html) { $('#app').innerHTML = html; $('#home')?.addEventListener('click', home); }
const back = '<button class="big sec" id="home">Zurück</button>';

async function home() {
  await stop();
  page(`<h1>Kontrolle</h1><p>${esc(me.name)} · ${esc(me.no)}</p>
  <button class="big" id="scan">QR- / Barcode scannen</button><button class="big" id="manual">Nummer manuell eingeben</button><button class="big" id="search">Person suchen</button>
  <button class="big" id="vio">Verstoß erfassen</button><button class="big" id="last">Letzte Kontrollen</button><button class="big sec" id="out">Abmelden</button>`);
  $('#scan').onclick = scan; $('#vio').onclick = search; $('#search').onclick = search; $('#out').onclick = logout;
  $('#manual').onclick = () => form('Ausweisnummer oder Personen-ID', [{ n: 'q', l: 'Nummer', req: 1 }], async v => { check(v.q.toUpperCase()); }, 'Prüfen');
  $('#last').onclick = () => page('<h2>Letzte Kontrollen</h2>' + [...S.controls].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 30).map(c => `<div class="card">${c.id}<br>${de(c.createdAt)}<br>${esc(c.cardNo)} · ${esc(c.result)}</div>`).join('') + back);
}
async function scan() {
  page(`<h2>Scannen</h2><div id="reader"></div><p id="msg">Kamera wird gestartet …</p>${back}`);
  try {
    const { Html5Qrcode } = await import('https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/+esm');
    scanner = new Html5Qrcode('reader'); let done = false;
    await scanner.start({ facingMode: 'environment' }, { fps: 10 }, async text => {
      if (done) return; done = true; await stop();
      let u; try { u = new URL(text); } catch {}
      u ? check(u.searchParams.get('c'), u.searchParams.get('t')) : check(text);
    });
    $('#msg').textContent = 'Code vor die Kamera halten.';
  } catch (e) { if ($('#msg')) $('#msg').textContent = 'Kamera nicht verfügbar: ' + (e.message || e); }
}
function search() {
  page(`<h2>Person suchen</h2><input id="q" placeholder="Name oder ID"><div id="res"></div>${back}`);
  $('#q').oninput = e => {
    const q = e.target.value.toLowerCase(); $('#res').innerHTML = q.length < 2 ? '' : S.persons.filter(p => `${p.first} ${p.last} ${p.id}`.toLowerCase().includes(q)).map(p => `<button class="big" data-id="${p.id}">${esc(p.first + ' ' + p.last)}<br>${p.id}</button>`).join('');
    document.querySelectorAll('[data-id]').forEach(b => b.onclick = () => check(b.dataset.id));
  };
}
// Prüfung immer direkt gegen den Server, nie aus dem Zwischenspeicher
async function check(no, token) {
  page('<div class="status gray">Prüfung läuft …</div>' + back);
  try {
    if (!navigator.onLine) throw Error('Keine Internetverbindung.');
    let card = null, person = null;
    if (/^AUS-\d{4}-\d{6}$/.test(no || '')) card = await fresh('cards', no);
    else if (/^\d{13}$/.test(no || '')) { const c = S.cards.filter(c => c.personId === no).sort((a, b) => b.id.localeCompare(a.id))[0]; if (c) card = await fresh('cards', c.id); }
    if (card && token && card.token !== token) card = null;
    if (card) person = await fresh('persons', card.personId);
    const snap = await F.getDocsFromServer(F.query(F.collection(db, 'suspensions'), F.where('personId', '==', person?.id || '-')));
    const susp = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const [color, label] = cardStatus(card, person, susp);
    const ko = await nextNo('KO');
    await create('controls', ko, { cardNo: card?.id || String(no).slice(0, 40), personId: person?.id || '', result: label, device: navigator.userAgent.slice(0, 80) });
    page(`<div class="status ${color}">${label}</div>${person && card ? `<div class="card">${person.photo ? `<img class="photo" src="${esc(person.photo)}">` : ''}<h2>${esc(person.first + ' ' + person.last)}</h2>
    <p>ID ${person.id}<br>${card.id}<br>Gültig bis ${de(card.to)}</p>${activeSusp(susp, person.id).map(s => `<p><b>${s.id}:</b> ${esc(s.reason)}</p>`).join('')}</div><button class="big bad" id="v">Verstoß erfassen</button>` : ''}<p>Kontrolle ${ko} · ${de(now())}</p>${back}`);
    $('#v')?.addEventListener('click', () => addViolation(S, person, card, o => alert('Gespeichert: ' + o.id)));
  } catch (e) {
    page(`<div class="status gray">KEINE PRÜFUNG MÖGLICH</div><p>Gültigkeit nicht bestätigt: ${esc(e.message)}</p>${back}`);
  }
}
login('Diensthandy', async () => {
  await watch(['persons', 'cards', 'catalog', 'controls'], S, () => {});
  if (qs.get('c')) check(qs.get('c'), qs.get('t')); else home();
});
