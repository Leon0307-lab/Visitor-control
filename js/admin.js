import { $, $$, esc, de, time, money, today, now, addDays, daysUntil, dur, localDay, badge, statusBadge, icon, toast, form, ask, modal, csv, barChart, hBars, ls,
  login, logout, LOGO_URL, me, isAdmin, canManage, roleName, watch, nextNo, create, update, audit, loadAll, cfg, lines, DEFAULTS, setIdle, confirmFields, confirmPin, createEmployee, pinDialog, toggleTheme,
  activeSusp, cardStatus, latestCard, personStats, F, db } from './core.js';
import * as docs from './docs.js';
import { violationDialog, blockDialog, checkInDialog, checkOut, MEASURES } from './shared.js';

const S = { settings: [], visits: [] };
const ui = { view: 'Übersicht', arg: '', tab: 'Stammdaten', persons: { q: '', st: 'alle', cat: 'alle', sort: 'name' }, viol: { q: '', period: '30', cat: 'alle', pay: 'alle', tab: 'Verstöße' }, sus: { q: '', st: 'aktiv' }, visits: { q: '', day: today() }, obj: { st: 'offen' }, audit: { q: '', user: 'alle', day: '' }, auditRows: null };
const NAV = [['Übersicht', 'home'], ['Personen', 'users'], ['Besucherbuch', 'door'], ['Zutrittssperren', 'ban'], ['Verstöße', 'alert'], ['Einsprüche', 'msg'], ['Maßnahmenkatalog', 'list'], ['Berichte', 'file'], ['Revisionsprotokoll', 'shield', 1], ['Benutzer', 'key', 1], ['Einstellungen', 'settings', 1]];
const CATS = ['Besucher', 'Dienstleister', 'Lieferant', 'Mitarbeiter', 'Behörde / Prüfer', 'Sonstige'];
let actions = [], pending = 0;

const person = docs.person, name = docs.pname, org = () => cfg(S);
const cardsOf = id => S.cards.filter(c => c.personId === id).sort((a, b) => b.id.localeCompare(a.id));
const btn = (label, fn, cls = 'sec', ic = '') => `<button class="btn sm ${cls}" data-a="${actions.push(fn) - 1}">${ic ? icon(ic, 15) : ''}${label}</button>`;
const act = fn => `data-a="${actions.push(fn) - 1}"`;
const table = (head, rows, empty = 'Keine Einträge vorhanden.') => `<div class="tablewrap"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${head.length}" class="empty">${empty}</td></tr>`}</tbody></table></div>`;
const avatar = (p, lg) => p?.photo ? `<img class="avatar ${lg ? 'lg' : ''}" src="${esc(p.photo)}" alt="">` : `<span class="avatar ${lg ? 'lg' : ''}">${esc(((p?.first || '?')[0] + (p?.last || '')[0]).toUpperCase())}</span>`;
const head = (t, right = '') => `<div class="pagehead"><h1>${t}</h1><div class="row">${right}</div></div>`;
const bind = (path, ph, id) => { const [a, b] = path.split('.'); return `<input id="${id}" data-bind="${path}" value="${esc(ui[a][b])}" placeholder="${ph}" class="grow" type="search">`; };
const sel = (path, opts, id) => { const [a, b] = path.split('.'); return `<select id="${id}" data-bind="${path}">${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(ui[a][b]) === String(v) ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`; };
const pOptions = () => S.persons.filter(p => !p.archived).sort((a, b) => (a.last + a.first).localeCompare(b.last + b.first, 'de')).map(p => [p.id, `${p.last}, ${p.first} (${p.id})`]);
const go = (v, a = '', tab) => { ui.view = v; ui.arg = a; if (tab) ui.tab = tab; if (v === 'Revisionsprotokoll') loadAudit(); $('.shell').classList.remove('open'); renderContent(); scrollTo(0, 0); };
const loadAudit = async () => { try { ui.auditRows = await loadAll('audit'); } catch (e) { toast('Revisionsprotokoll konnte nicht geladen werden: ' + e.message, 'error'); ui.auditRows = []; } renderContent(); };
const pInfo = p => { const card = latestCard(S, p.id), st = p.archived ? ['gray', 'ARCHIVIERT'] : cardStatus(card, p, S.suspensions); const soon = card?.active && st[0] === 'green' && daysUntil(card.to) <= org().expiryWarnDays; return { card, st, soon, present: S.visits.find(v => v.personId === p.id && !v.outAt) }; };
const pickPerson = (title, fn, extra = []) => form(title, [{ n: 'id', l: 'Person', t: 'select', o: pOptions(), req: 1 }, ...extra], async v => fn(v.id, v), { okText: 'Weiter' });

/* ================= Shell ================= */
function shell() {
  $('#app').innerHTML = `<div class="shell"><aside class="side"><div class="brand"><img src="${org().logo || LOGO_URL}" alt="Logo"><small>VISITOR CONTROL · Verwaltung</small></div>
  <nav>${NAV.filter(n => !n[2] || isAdmin()).map(([n, i]) => `<a data-nav="${n}" tabindex="0">${icon(i)}<span>${n}</span><span class="cnt" hidden></span></a>`).join('')}</nav>
  <div class="who"><b>${esc(me.name)}</b>${esc(me.no)} · ${roleName(me.role)}</div></aside><div class="scrim"></div>
  <div class="main"><div class="top"><button class="icon-btn menu" aria-label="Menü">${icon('menu')}</button><input id="q" type="search" placeholder="Suche nach Name, ID, Ausweis-, Vorgangs- oder Dokumentnummer …">
  <button class="icon-btn" id="theme" title="Hell/Dunkel">${icon('moon')}</button><button class="icon-btn" id="pin" title="PIN ändern">${icon('key')}</button><button class="icon-btn" id="out" title="Abmelden">${icon('out')}</button></div><div class="content" id="content"></div></div></div>`;
  $$('[data-nav]').forEach(a => a.onclick = () => go(a.dataset.nav)); $('.menu').onclick = () => $('.shell').classList.toggle('open'); $('.scrim').onclick = () => $('.shell').classList.remove('open');
  $('#theme').onclick = toggleTheme; $('#pin').onclick = pinDialog; $('#out').onclick = logout;
  $('#q').onkeydown = e => { if (e.key === 'Enter' && e.target.value.trim()) { go('Suche', e.target.value.trim()); } };
}
function renderContent(focusId) {
  actions = []; const c = $('#content'); if (!c) return; const y = scrollY;
  let html; try { html = (VIEWS[ui.view] || VIEWS.Suche)(); } catch (e) { console.error(e); html = `<div class="card"><h2>Anzeigefehler</h2><p class="err">${esc(e.message)}</p></div>`; }
  c.innerHTML = html;
  $$('[data-a]', c).forEach(b => b.onclick = async () => { try { await actions[b.dataset.a](); } catch (e) { toast(e.message || String(e), 'error'); } });
  $$('[data-bind]', c).forEach(e => { const [a, b] = e.dataset.bind.split('.'); e[e.tagName === 'SELECT' ? 'onchange' : 'oninput'] = () => { ui[a][b] = e.value; renderContent(e.id); }; });
  $$('[data-tab]', c).forEach(b => b.onclick = () => { ui.tab = b.dataset.tab; renderContent(); });
  $$('[data-vtab]', c).forEach(b => b.onclick = () => { ui.viol.tab = b.dataset.vtab; renderContent(); });
  if (focusId) { const e = $('#' + focusId); if (e) { e.focus(); try { e.setSelectionRange(e.value.length, e.value.length); } catch {} } }
  scrollTo(0, y);
  const todo = todos().length, counts = { Übersicht: todo, Besucherbuch: S.visits.filter(v => !v.outAt).length, Einsprüche: (S.objections || []).filter(o => ['Offen', 'In Prüfung'].includes(o.status)).length };
  $$('[data-nav]').forEach(a => { a.classList.toggle('on', a.dataset.nav === ui.view || (ui.view === 'Akte' && a.dataset.nav === 'Personen')); const n = counts[a.dataset.nav]; const s = a.querySelector('.cnt'); s.hidden = !n; s.textContent = n || ''; });
}
const refresh = () => { clearTimeout(pending); pending = setTimeout(() => renderContent(document.activeElement?.dataset?.bind ? document.activeElement.id : ''), 60); };

/* ================= Aufgaben / Hinweise ================= */
function todos() {
  const act = S.persons.filter(p => !p.archived).map(p => ({ p, ...pInfo(p) })), warn = org().expiryWarnDays, out = [];
  const exp = act.filter(x => x.soon), gone = act.filter(x => x.card?.active && x.card.to < today()), noCard = act.filter(x => !x.card || !x.card.active);
  const ending = S.suspensions.filter(s => !s.liftedAt && s.until && s.until >= today() && daysUntil(s.until) <= 7);
  const obj = S.objections.filter(o => ['Offen', 'In Prüfung'].includes(o.status)), old = S.payments.filter(p => p.status === 'Offen' && Date.now() - new Date(S.violations.find(v => v.id === p.id)?.createdAt || now()) > 14 * 864e5);
  const stale = S.visits.filter(v => !v.outAt && Date.now() - new Date(v.createdAt) > 12 * 36e5);
  if (stale.length) out.push([stale.length, 'bad', `Besucher seit über 12 Stunden nicht ausgetragen`, () => go('Besucherbuch')]);
  if (gone.length) out.push([gone.length, 'bad', 'Ausweise abgelaufen, aber noch aktiv', () => { ui.persons.st = 'abgelaufen'; go('Personen'); }]);
  if (exp.length) out.push([exp.length, 'warn', `Ausweise laufen innerhalb von ${warn} Tagen ab`, () => { ui.persons.st = 'läuft ab'; go('Personen'); }]);
  if (obj.length) out.push([obj.length, 'warn', 'Einsprüche warten auf Bearbeitung', () => { ui.obj.st = 'offen'; go('Einsprüche'); }]);
  if (old.length) out.push([old.length, 'warn', 'Forderungen seit über 14 Tagen offen', () => { ui.viol.tab = 'Forderungen'; go('Verstöße'); }]);
  if (ending.length) out.push([ending.length, 'info', 'Sperren enden in den nächsten 7 Tagen', () => { ui.sus.st = 'aktiv'; go('Zutrittssperren'); }]);
  if (noCard.length) out.push([noCard.length, 'mute', 'Personen ohne gültigen Ausweis', () => { ui.persons.st = 'ohne Ausweis'; go('Personen'); }]);
  return out;
}

/* ================= Dialoge ================= */
const personFields = (p = {}) => [{ n: 'first', l: 'Vorname', v: p.first, req: 1 }, { n: 'last', l: 'Nachname', v: p.last, req: 1 }, { n: 'category', l: 'Kategorie', t: 'select', o: CATS, v: p.category || 'Besucher' }, { n: 'company', l: 'Firma / Organisation', v: p.company },
  { n: 'birth', l: 'Geburtsdatum (nur falls erforderlich)', t: 'date', v: p.birth }, { n: 'phone', l: 'Telefon', v: p.phone }, { n: 'email', l: 'E-Mail', v: p.email }, { n: 'address', l: 'Anschrift (nur falls erforderlich)', v: p.address },
  { n: 'alert', l: 'Hinweis für die Kontrolle (wird auf dem Diensthandy angezeigt)', t: 'area', v: p.alert }, { n: 'note', l: 'Interne Bemerkung', t: 'area', v: p.note }, { n: 'photo', l: p.photo ? 'Neues Foto (leer lassen = unverändert)' : 'Foto', t: 'file', imgMax: 400 }];
const validity = () => [{ n: 'from', l: 'Gültig ab', t: 'date', v: today(), req: 1 }, { n: 'to', l: 'Gültig bis', t: 'date', v: addDays(today(), +org().validityDays || 365), req: 1 }];
const issue = async (personId, from, to, extra = {}) => create('cards', await nextNo('AUS'), { personId, from, to, active: true, token: crypto.randomUUID(), ...extra });

function printDialog(p, c, title = 'Ausweis drucken') {
  const d = modal(title, `<p>Ausweis <b>${esc(c.id)}</b> für ${esc(p.first + ' ' + p.last)}. Zum Drucken „Tatsächliche Größe / 100 %“ wählen.</p><div class="row">${['Scheckkarte', 'A6', 'A4'].map(f => `<button class="btn" data-f="${f}">${icon('print', 16)} ${f}</button>`).join('')}</div><label><input type="checkbox" id="back" checked style="width:auto;min-height:0"> Rückseite mitdrucken</label>`);
  $$('[data-f]', d).forEach(b => b.onclick = () => docs.card(p, c, b.dataset.f, $('#back', d).checked));
}
function docsDialog(p, c, a, s) {
  const d = modal('Person angelegt – Dokumente', `<p class="muted">Bitte die Dokumente einzeln öffnen und ablegen bzw. drucken.</p><div class="grid">
  <button class="btn block" data-d="a">${icon('file', 16)} Ausweisantrag ${esc(a.id)}</button><button class="btn block" data-d="s">${icon('file', 16)} Unterschriftenprobe ${esc(s.id)}</button><button class="btn block" data-d="c">${icon('card', 16)} Ausweis ${esc(c.id)} drucken …</button></div>`);
  $('[data-d=a]', d).onclick = () => docs.applicationPdf(p, a); $('[data-d=s]', d).onclick = () => docs.samplePdf(p, s); $('[data-d=c]', d).onclick = () => printDialog(p, c);
}
function newPerson() {
  form('Neue Person registrieren', [...personFields(), { t: 'info', n: 'v', html: '<b>Ausweis</b>' }, ...validity(), { t: 'info', n: 's1', html: '<b>1. Unterschrift: Ausweisantrag</b><br>„Ich beantrage die Ausstellung eines Ausweises.“' }, { n: 'appSig', l: 'Unterschrift Antragsteller', t: 'sig', req: 1 },
    { t: 'info', n: 's2', html: '<b>2. Unterschrift: Unterschriftenprobe</b> (separate Referenz)' }, { n: 'sample', l: 'Unterschriftenprobe', t: 'sig', req: 1 }, ...confirmFields()], async v => {
    if (v.to < v.from) throw Error('Das Gültigkeitsende liegt vor dem Beginn.');
    const key = x => `${x.first}|${x.last}|${x.birth || ''}`.toLowerCase();
    if (S.persons.some(p => key(p) === key(v)) && !(await ask('Eine Person mit gleichem Namen und Geburtsdatum existiert bereits. Trotzdem anlegen?'))) throw Error('Abgebrochen.');
    const sign = await confirmPin(v), { appSig, sample, from, to, staffSig, ...data } = v; if (!data.photo) delete data.photo;
    const id = await nextNo('ID'), p = await create('persons', id, { ...data, archived: false }), c = await issue(id, from, to), ant = await nextNo('ANT'), usp = await nextNo('USP');
    const a = await create('applications', ant, { personId: id, cardNo: c.id, from, to, sig: appSig, ...sign }), s = await create('signatureSamples', usp, { personId: id, cardNo: c.id, sig: sample });
    go('Akte', id, 'Stammdaten'); setTimeout(() => docsDialog(p, c, a, s), 150);
  }, { okText: 'Registrieren und Ausweis erstellen', wide: true });
}
function editPerson(p) { form('Stammdaten bearbeiten', personFields(p), async v => { if (!v.photo) delete v.photo; const { photo, id, ...old } = p; await update('persons', p.id, v, 'Vorher: ' + JSON.stringify(old)); toast('Stammdaten gespeichert.', 'ok'); }, { wide: true }); }
function issueCard(p) {
  const act = cardsOf(p.id).find(c => c.active);
  form('Ausweis ausstellen: ' + p.first + ' ' + p.last, [{ n: 'mode', l: 'Vorgang', t: 'select', o: act ? ['Verlängerung / Neuausstellung', 'Ersatzausweis'] : ['Erstausstellung'] },
    { n: 'reason', l: 'Grund des Ersatzes', t: 'select', o: ['Verlust', 'Diebstahl', 'Beschädigung', 'Änderung von Namen oder Foto', 'Sonstiges'], show: v => v.mode === 'Ersatzausweis' }, ...validity(), ...confirmFields()], async v => {
    if (v.to < v.from) throw Error('Das Gültigkeitsende liegt vor dem Beginn.'); const sign = await confirmPin(v);
    for (const c of cardsOf(p.id).filter(c => c.active)) await update('cards', c.id, { active: false });
    const c = await issue(p.id, v.from, v.to, { issuedBy: sign.staffNo, ...(act ? { replaces: act.id, mode: v.mode, reason: v.reason || '' } : {}) }); toast('Ausweis ' + c.id + ' ausgestellt.', 'ok'); setTimeout(() => printDialog(p, c), 150);
  });
}
function suspDialogFor(id) { blockDialog(S, id, s => docs.suspPdf(s)); }
function liftDialog(s) { form('Sperre aufheben – ' + s.id, [{ n: 'liftReason', l: 'Begründung der Aufhebung', t: 'area', req: 1 }, ...confirmFields()], async v => { await confirmPin(v); await update('suspensions', s.id, { liftedAt: now(), liftedBy: me.no, liftReason: v.liftReason }); toast('Sperre aufgehoben.', 'ok'); }); }
function extendDialog(s) {
  form('Sperre verlängern – ' + s.id, [{ n: 'to', l: 'Neues Ende', t: 'date', v: addDays(s.until || today(), 7), req: 1 }, { n: 'reason', l: 'Begründung', t: 'area', req: 1 }, ...confirmFields()], async v => {
    if (s.until && v.to <= s.until) throw Error('Das neue Ende muss nach dem bisherigen Ende liegen.'); if (!s.until) throw Error('Eine unbefristete Sperre muss nicht verlängert werden.'); await confirmPin(v);
    await update('suspensions', s.id, { until: v.to, extensions: [...(s.extensions || []), { at: now(), by: me.no, from: s.until, to: v.to, reason: v.reason }] }); toast('Sperre verlängert.', 'ok');
  });
}
const objectionDialog = v => form('Einspruch zu ' + v.id, [{ n: 'reason', l: 'Begründung des Einspruchs', t: 'area', req: 1 }], async x => { const o = await create('objections', await nextNo('EI'), { ...x, violationId: v.id, personId: v.personId, status: 'Offen', decision: '', history: [] }); toast('Einspruch ' + o.id + ' angelegt.', 'ok'); });
const decideDialog = o => form('Einspruch bearbeiten – ' + o.id, [{ t: 'info', n: 'i', html: `<b>Begründung:</b> ${esc(o.reason)}` }, { n: 'status', l: 'Status', t: 'select', v: o.status, o: ['Offen', 'In Prüfung', 'Rückfrage erforderlich', 'Stattgegeben', 'Teilweise stattgegeben', 'Abgelehnt', 'Abgeschlossen'] }, { n: 'decision', l: 'Entscheidung / Vermerk', t: 'area', v: o.decision }],
  async x => { await update('objections', o.id, { ...x, history: [...(o.history || []), { ...x, at: now(), by: me.no }] }); toast('Einspruch aktualisiert.', 'ok'); });
// Angaben der Kasse an einer Forderung: tatsächlich gezahlter Betrag, Ermäßigung, Kassenbeleg
const payInfo = p => p && (p.receiptUrl || p.discountPercent) ? `<br><small>gezahlt ${money((p.paidAmount || 0) / 100)}${p.discountPercent ? ` · Ermäßigung ${esc(p.discountPercent)} %` : ''}${p.discountReason ? ' · ' + esc(p.discountReason) : ''}</small>` : '';
const receiptBtn = p => /^https:\/\//.test(p?.receiptUrl || '') ? btn('Kassenbeleg', () => window.open(p.receiptUrl, '_blank', 'noopener'), 'sec', 'file') : '';
const payDialog = p => form('Zahlungsstatus – ' + p.id, [{ n: 'status', l: 'Status', t: 'select', v: p.status, o: ['Offen', 'Bezahlt', 'In Prüfung', 'Angefochten', 'Storniert', 'Erledigt'] }], async x => { await update('payments', p.id, { ...x, changedBy: me.no, changedAt: now() }); toast('Status gespeichert.', 'ok'); });
function reportDialog(title, prefix, extra) {
  form(title, [{ n: 'from', l: 'Von', t: 'date', v: prefix === 'PP' ? '2020-01-01' : today().slice(0, 8) + '01', req: 1 }, { n: 'to', l: 'Bis', t: 'date', v: today(), req: 1 }, ...(extra ? [{ n: 'key', ...extra }] : [])], async v => {
    if (v.to < v.from) throw Error('Das Ende liegt vor dem Beginn.'); const rows = isAdmin() && ['AP', 'MA', 'MP', 'PP'].includes(prefix) ? await loadAll('audit') : null;
    await docs.report(title, prefix, v, rows); toast('Bericht wurde erstellt.', 'ok');
  }, { okText: 'PDF erstellen' });
}
function catalogDialog(c) {
  form(c ? 'Katalogeintrag ' + c.id : 'Neuer Katalogeintrag', [...(c ? [] : [{ n: 'id', l: 'Verstoßnummer', v: 'VK-' + String(S.catalog.length + 1).padStart(3, '0'), req: 1 }]), { n: 'title', l: 'Bezeichnung', v: c?.title, req: 1 }, { n: 'category', l: 'Kategorie', v: c?.category, ph: 'z. B. Ausweis, Zutritt, Verhalten' },
    { n: 'severity', l: 'Schweregrad', t: 'select', o: ['leicht', 'mittel', 'schwer'], v: c?.severity || 'leicht' }, { n: 'desc', l: 'Beschreibung', t: 'area', v: c?.desc }, { n: 'measure', l: 'Vorgesehene Maßnahme', t: 'select', o: [...MEASURES, 'Individuelle Maßnahme'], v: c?.measure || 'Mündliche Verwarnung' },
    { n: 'amount', l: 'Standardbetrag in € (nur bei Zahlungsaufforderung)', t: 'number', v: c?.amount }, { n: 'basis', l: 'Rechtsgrundlage / Vereinbarung', v: c?.basis, h: 'Ohne wirksame vertragliche oder gesetzliche Grundlage entsteht keine Zahlungspflicht.' }, { n: 'active', l: 'Status', t: 'select', o: [['ja', 'aktiv'], ['nein', 'deaktiviert']], v: c && !c.active ? 'nein' : 'ja' }], async v => {
    const { id, ...d } = v; d.active = d.active === 'ja'; d.amount = d.amount === '' ? '' : +d.amount;
    if (c) return update('catalog', c.id, d); if (!/^VK-\d{3,}$/.test(id) || S.catalog.some(x => x.id === id)) throw Error('Nummer ungültig oder bereits vergeben (Format VK-001).'); await create('catalog', id, d); toast('Eintrag angelegt.', 'ok');
  }, { wide: true });
}

/* ================= Seiten ================= */
const VIEWS = {
  Übersicht() {
    const act = S.persons.filter(p => !p.archived).map(p => pInfo(p)), d30 = new Date(Date.now() - 30 * 864e5).toISOString();
    const open = S.payments.filter(p => p.status === 'Offen').reduce((s, p) => s + (+S.violations.find(v => v.id === p.id)?.amount || 0), 0);
    const kp = (ic, n, l, kind = '', go2) => `<div class="card kpi ${kind} ${go2 ? 'link' : ''}" ${go2 ? act2(go2) : ''}><span class="ico">${icon(ic, 22)}</span><div><b>${n}</b><span>${l}</span></div></div>`;
    const act2 = fn => `data-a="${actions.push(fn) - 1}"`;
    const days = Array.from({ length: 14 }, (_, i) => addDays(today(), i - 13)), cnt = (list, d) => list.filter(x => localDay(x.createdAt) === d).length;
    const cat = {}; S.violations.filter(v => v.createdAt >= new Date(Date.now() - 90 * 864e5).toISOString()).forEach(v => { const k = v.title; cat[k] = (cat[k] || 0) + 1; });
    const recent = [...S.controls.map(x => [x.createdAt, 'Kontrolle', x.id, name(x.personId) + ' – ' + x.result]), ...S.violations.map(x => [x.createdAt, 'Verstoß', x.id, name(x.personId) + ' – ' + x.title]), ...S.suspensions.map(x => [x.createdAt, 'Sperre', x.id, name(x.personId) + ' – ' + x.type]),
      ...S.visits.map(x => [x.createdAt, 'Besuch', x.id, name(x.personId) + ' – ' + (x.purpose || '')]), ...S.objections.map(x => [x.createdAt, 'Einspruch', x.id, name(x.personId)])].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 10);
    const td = todos();
    return head('Übersicht', `<span class="muted">Stand ${de(now())}</span>`) + `<div class="grid kpis">
    ${kp('users', S.persons.filter(p => !p.archived).length, 'Registrierte Personen', '', () => go('Personen'))}${kp('check', act.filter(x => x.st[0] === 'green').length, 'Gültige Ausweise', 'ok', () => { ui.persons.st = 'gültig'; go('Personen'); })}
    ${kp('door', S.visits.filter(v => !v.outAt).length, 'Aktuell anwesend', '', () => go('Besucherbuch'))}${kp('ban', S.persons.filter(p => activeSusp(S.suspensions, p.id).some(s => s.type !== 'Vorläufige Prüfung')).length, 'Gesperrte Personen', 'bad', () => go('Zutrittssperren'))}
    ${kp('clock', act.filter(x => x.soon).length, 'Ausweise laufen bald ab', 'warn', () => { ui.persons.st = 'läuft ab'; go('Personen'); })}${kp('alert', S.violations.filter(v => v.createdAt >= d30).length, 'Verstöße (30 Tage)', '', () => go('Verstöße'))}
    ${kp('euro', money(open), 'Offene Forderungen', open ? 'warn' : '', () => { ui.viol.tab = 'Forderungen'; go('Verstöße'); })}${kp('msg', S.objections.filter(o => ['Offen', 'In Prüfung'].includes(o.status)).length, 'Offene Einsprüche', '', () => go('Einsprüche'))}</div>
    <div class="grid two"><div class="card"><h2>Handlungsbedarf</h2>${td.map(([n, k, t, fn]) => `<div class="todo"><span class="n">${n}</span><span style="flex:1">${esc(t)}</span>${btn('Anzeigen', fn, k === 'bad' ? 'danger' : 'sec')}</div>`).join('') || '<p class="muted">Aktuell besteht kein Handlungsbedarf.</p>'}</div>
    <div class="card"><h2>Aktivität der letzten 14 Tage</h2>${barChart(days.map(d => d.slice(8) + '.' + d.slice(5, 7)), [{ name: 'Kontrollen', color: 'var(--brand2)', values: days.map(d => cnt(S.controls, d)) }, { name: 'Verstöße', color: 'var(--bad)', values: days.map(d => cnt(S.violations, d)) }, { name: 'Besuche', color: 'var(--ok)', values: days.map(d => cnt(S.visits, d)) }])}</div>
    <div class="card"><h2>Verstöße nach Art (90 Tage)</h2>${hBars(Object.entries(cat).sort((a, b) => b[1] - a[1]).slice(0, 7))}</div>
    <div class="card"><h2>Letzte Vorgänge</h2><ul class="timeline">${recent.map(r => `<li><span class="ico">${icon({ Kontrolle: 'scan', Verstoß: 'alert', Sperre: 'ban', Besuch: 'door', Einspruch: 'msg' }[r[1]], 17)}</span><div><b>${r[1]}</b> ${esc(r[2])}<div class="t">${esc(r[3])} · ${de(r[0])}</div></div></li>`).join('') || '<li class="muted">Noch keine Vorgänge.</li>'}</ul></div></div>`;
  },
  Personen() {
    const f = ui.persons, q = f.q.toLowerCase();
    const rows = S.persons.map(p => ({ p, ...pInfo(p) })).filter(x => {
      const hay = `${x.p.first} ${x.p.last} ${x.p.id} ${x.p.phone || ''} ${x.p.company || ''} ${x.card?.id || ''}`.toLowerCase();
      if (q && !hay.includes(q)) return false; if (f.cat !== 'alle' && x.p.category !== f.cat) return false;
      return { alle: !x.p.archived, gültig: x.st[1] === 'GÜLTIG', 'läuft ab': x.soon, abgelaufen: x.card?.active && x.card.to < today() && !x.p.archived, gesperrt: x.st[1] === 'GESPERRT', 'ohne Ausweis': !x.p.archived && (!x.card || !x.card.active), anwesend: !!x.present, archiviert: x.p.archived }[f.st];
    }).sort((a, b) => f.sort === 'neu' ? b.p.createdAt.localeCompare(a.p.createdAt) : f.sort === 'ablauf' ? (a.card?.to || '9').localeCompare(b.card?.to || '9') : (a.p.last + a.p.first).localeCompare(b.p.last + b.p.first, 'de'));
    return head('Personen', (canManage() ? btn('Neue Person', newPerson, '', 'plus') : '') + btn('CSV-Export', () => csv('personen', ['ID', 'Vorname', 'Nachname', 'Kategorie', 'Firma', 'Telefon', 'E-Mail', 'Ausweis', 'Gültig bis', 'Status'], rows.map(x => [x.p.id, x.p.first, x.p.last, x.p.category, x.p.company, x.p.phone, x.p.email, x.card?.id, x.card?.to, x.st[1]])), 'ghost', 'download'))
      + `<div class="filters">${bind('persons.q', 'Suchen nach Name, ID, Telefon, Firma oder Ausweisnummer …', 'fq')}${sel('persons.st', ['alle', 'gültig', 'läuft ab', 'abgelaufen', 'gesperrt', 'ohne Ausweis', 'anwesend', 'archiviert'].map(x => [x, 'Status: ' + x]), 'fs')}${sel('persons.cat', ['alle', ...CATS].map(x => [x, 'Kategorie: ' + x]), 'fc')}${sel('persons.sort', [['name', 'Sortierung: Name'], ['neu', 'Sortierung: Neueste'], ['ablauf', 'Sortierung: Ablaufdatum']], 'fo')}</div>`
      + table(['Person', 'ID', 'Kategorie', 'Ausweis', 'Status', ''], rows.slice(0, 300).map(x => [`<div class="row">${avatar(x.p)}<div><b>${esc(x.p.first + ' ' + x.p.last)}</b>${x.p.alert ? ' ' + badge('warn', 'Hinweis') : ''}<br><small>${esc(x.p.company || '')}</small></div></div>`, x.p.id, esc(x.p.category || '–'), x.card ? `${esc(x.card.id)}<br><small>bis ${de(x.card.to)}</small>` : '–', statusBadge(x.st) + (x.present ? ' ' + badge('info', 'anwesend') : ''), btn('Akte öffnen', () => go('Akte', x.p.id, 'Stammdaten'), '', 'eye')]), 'Keine Personen für diese Auswahl.') + (rows.length > 300 ? `<p class="muted">Es werden 300 von ${rows.length} Treffern angezeigt. Bitte Suche verfeinern.</p>` : '');
  },
  Akte() {
    const p = person(ui.arg); if (!p) return head('Personenakte') + '<div class="card">Die Person wird geladen oder wurde nicht gefunden.</div>';
    const { card, st, present } = pInfo(p), own = l => (l || []).filter(x => x.personId === p.id), stt = personStats(S, p.id), mg = canManage();
    const tabs = ['Stammdaten', 'Ausweise', 'Vorgänge', 'Dokumente', 'Besuche'];
    const tl = [...own(S.violations).map(x => [x.createdAt, 'alert', `Verstoß ${x.id}`, `${x.code} ${x.title} · ${x.measure}${x.paymentNo ? ' · ' + money(x.amount) : ''}`, btn('Protokoll', () => docs.violationPdf(x))]), ...own(S.suspensions).map(x => [x.createdAt, 'ban', `Sperre ${x.id}`, `${x.type} · ${x.reason}${x.liftedAt ? ' · aufgehoben ' + de(x.liftedAt) : ''}`, btn('PDF', () => docs.suspPdf(x))]),
      ...own(S.objections).map(x => [x.createdAt, 'msg', `Einspruch ${x.id}`, `${x.violationId} · ${x.status}`, btn('PDF', () => docs.objectionPdf(x))]), ...own(S.controls).map(x => [x.createdAt, 'scan', `Kontrolle ${x.id}`, x.result + ' · ' + x.createdBy, '']), ...own(S.visits).map(x => [x.createdAt, 'door', `Besuch ${x.id}`, `${x.purpose || ''} · ${x.outAt ? dur(x.createdAt, x.outAt) : 'anwesend'}`, '']), ...own(S.cards).map(x => [x.createdAt, 'card', `Ausweis ${x.id}`, `${de(x.from)} – ${de(x.to)}${x.replaces ? ' · Ersatz für ' + x.replaces + ' (' + x.reason + ')' : ''}`, ''])].sort((a, b) => b[0].localeCompare(a[0]));
    const tabHtml = {
      Stammdaten: () => `<div class="grid two"><div class="card"><h2>Stammdaten</h2><dl class="kv"><dt>Personen-ID</dt><dd>${p.id}</dd><dt>Kategorie</dt><dd>${esc(p.category || '–')}</dd><dt>Firma</dt><dd>${esc(p.company || '–')}</dd><dt>Geburtsdatum</dt><dd>${de(p.birth)}</dd><dt>Telefon</dt><dd>${esc(p.phone || '–')}</dd><dt>E-Mail</dt><dd>${esc(p.email || '–')}</dd><dt>Anschrift</dt><dd>${esc(p.address || '–')}</dd><dt>Bemerkung</dt><dd>${esc(p.note || '–')}</dd><dt>Registriert</dt><dd>${de(p.createdAt)} durch ${esc(p.createdBy)}</dd></dl></div>
        <div class="card"><h2>Kennzahlen</h2><dl class="kv"><dt>Verstöße gesamt</dt><dd>${stt.total}</dd><dt>Letzte 12 Monate</dt><dd>${stt.year} ${stt.year >= 3 ? badge('bad', 'Wiederholungsfall') : ''}</dd><dt>Offene Forderungen</dt><dd>${money(stt.open)}</dd><dt>Kontrollen</dt><dd>${own(S.controls).length}</dd><dt>Besuche</dt><dd>${own(S.visits).length}</dd><dt>Aktive Sperren</dt><dd>${activeSusp(S.suspensions, p.id).length}</dd></dl></div></div>`,
      Ausweise: () => table(['Nummer', 'Gültigkeit', 'Status', 'Drucken', ''], cardsOf(p.id).map(c => [c.id + (c.replaces ? `<br><small>ersetzt ${esc(c.replaces)}</small>` : ''), `${de(c.from)} – ${de(c.to)}`, statusBadge(cardStatus(c, p, S.suspensions)), btn('Ausweis', () => printDialog(p, c), 'sec', 'print'), mg && c.active ? btn('Deaktivieren', async () => { if (await ask('Ausweis ' + c.id + ' deaktivieren?', { danger: true })) await update('cards', c.id, { active: false }); }, 'danger') : ''])),
      Vorgänge: () => `<div class="card"><ul class="timeline">${tl.map(r => `<li><span class="ico">${icon(r[1], 17)}</span><div style="flex:1"><b>${esc(r[2])}</b><div class="t">${esc(r[3])} · ${de(r[0])}</div></div>${r[4]}</li>`).join('') || '<li class="muted">Keine Vorgänge.</li>'}</ul></div>`,
      Dokumente: () => table(['Dokument', 'Nummer', 'Datum', ''], [...own(S.applications).map(a => ['Ausweisantrag', a.id, de(a.createdAt), btn('PDF', () => docs.applicationPdf(p, a), 'sec', 'file')]), ...own(S.signatureSamples).map(s => ['Unterschriftenprobe', s.id, de(s.createdAt), btn('PDF', async () => { await audit('Unterschriftenprobe geöffnet', s.id); docs.samplePdf(p, s); }, 'sec', 'file')]),
        ...own(S.violations).flatMap(v => [['Verstoßprotokoll', v.id, de(v.createdAt), btn('PDF', () => docs.violationPdf(v), 'sec', 'file')], ...(v.warningNo ? [[v.measure, v.warningNo, de(v.createdAt), btn('PDF', () => docs.violationPdf(v, v.measure, v.warningNo), 'sec', 'file')]] : []), ...(v.paymentNo ? [['Zahlungsaufforderung', v.paymentNo, de(v.createdAt), btn('PDF', () => docs.violationPdf(v, 'Zahlungsaufforderung', v.paymentNo), 'sec', 'file')]] : [])]),
        ...own(S.suspensions).map(s => ['Sperrbestätigung', s.id, de(s.createdAt), btn('PDF', () => docs.suspPdf(s), 'sec', 'file')]), ...own(S.objections).map(o => ['Einspruch', o.id, de(o.createdAt), btn('PDF', () => docs.objectionPdf(o), 'sec', 'file')])]),
      Besuche: () => table(['Nr.', 'Eingang', 'Zweck', 'Ansprechpartner', 'Dauer'], own(S.visits).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(v => [v.id, de(v.createdAt), esc(v.purpose || ''), esc(v.host || ''), v.outAt ? dur(v.createdAt, v.outAt) : badge('info', 'anwesend')]))
    }[ui.tab] || (() => '');
    return `<div class="card"><div class="row" style="gap:16px;align-items:flex-start">${avatar(p, 1)}<div style="flex:1;min-width:220px"><h1 style="margin:0">${esc(p.first + ' ' + p.last)}</h1><div class="muted">${esc([p.category, p.company].filter(Boolean).join(' · '))} · ID ${p.id}</div><div class="chips">${statusBadge(st)}${present ? badge('info', 'anwesend seit ' + time(present.createdAt)) : ''}${card ? badge('mute', card.id + ' bis ' + de(card.to)) : badge('mute', 'kein Ausweis')}</div></div>
      <div class="row">${btn('Zurück', () => go('Personen'), 'ghost', 'back')}</div></div>${p.alert ? `<div class="alertbox" style="margin-top:12px">${icon('alert', 16)} Hinweis für die Kontrolle: ${esc(p.alert)}</div>` : ''}
      <div class="row gap">${mg ? btn('Bearbeiten', () => editPerson(p), 'sec', 'edit') + btn('Ausweis ausstellen', () => issueCard(p), '', 'card') : ''}${btn('Verstoß erfassen', () => violationDialog(S, p, card, v => docs.violationPdf(v)), 'sec', 'alert')}${btn('Sperren', () => suspDialogFor(p.id), 'danger', 'ban')}${btn(present ? 'Austragen' : 'Besuch erfassen', () => present ? checkOut(present) : checkInDialog(S, p, card, st), 'sec', 'door')}${btn('Personenprotokoll', () => reportDialog('Personenprotokoll', 'PP', { l: 'Personen-ID', v: p.id }), 'ghost', 'file')}${mg ? btn(p.archived ? 'Reaktivieren' : 'Archivieren', async () => { if (await ask(p.archived ? 'Person reaktivieren?' : 'Person archivieren? Der Ausweis wird dadurch ungültig.', { danger: !p.archived })) await update('persons', p.id, { archived: !p.archived }); }, 'ghost') : ''}</div></div>
      <div class="tabs">${tabs.map(t => `<button data-tab="${t}" class="${t === ui.tab ? 'on' : ''}">${t}</button>`).join('')}</div>${tabHtml()}`;
  },
  Besucherbuch() {
    const f = ui.visits, q = f.q.toLowerCase(), present = S.visits.filter(v => !v.outAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const hist = S.visits.filter(v => (!f.day || localDay(v.createdAt) === f.day) && (!q || `${name(v.personId)} ${v.purpose} ${v.host} ${v.id}`.toLowerCase().includes(q))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return head('Besucherbuch', btn('Besuch erfassen', () => pickPerson('Besuch erfassen', id => { const p = person(id), c = latestCard(S, id); checkInDialog(S, p, c, cardStatus(c, p, S.suspensions)); }), '', 'plus') + btn('Anwesenheitsliste (PDF)', () => docs.visitsPdf(present, 'Anwesenheitsliste', 'Stand ' + de(now())), 'ghost', 'print'))
      + `<div class="card"><h2>Aktuell anwesend (${present.length})</h2>` + table(['Person', 'Zweck / Ansprechpartner', 'Bereich', 'Seit', ''], present.map(v => [`<b>${esc(name(v.personId))}</b><br><small>${esc(person(v.personId)?.company || '')}</small>`, esc([v.purpose, v.host].filter(Boolean).join(' · ')), esc(v.area || ''), `${time(v.createdAt)} (${dur(v.createdAt)})` + (Date.now() - new Date(v.createdAt) > 12 * 36e5 ? ' ' + badge('bad', 'prüfen') : ''), btn('Austragen', () => checkOut(v), '', 'out')]), 'Zurzeit ist niemand eingecheckt.') + '</div>'
      + `<h2>Besuchshistorie</h2><div class="filters">${bind('visits.q', 'Suchen …', 'vq')}<input type="date" id="vd" data-bind="visits.day" value="${f.day}" title="Tag (leer = alle)"></div>` + table(['Nr.', 'Person', 'Eingang', 'Ausgang', 'Zweck', 'Ansprechpartner'], hist.slice(0, 200).map(v => [v.id, esc(name(v.personId)), de(v.createdAt), v.outAt ? time(v.outAt) + ' (' + dur(v.createdAt, v.outAt) + ')' : badge('info', 'anwesend'), esc(v.purpose || ''), esc(v.host || '')]))
      + `<div class="row">${btn('Tagesliste (PDF)', () => docs.visitsPdf(hist, 'Besucherliste', f.day ? 'Tag ' + de(f.day) : 'Alle Einträge'), 'ghost', 'print')}</div>`;
  },
  Zutrittssperren() {
    const f = ui.sus, q = f.q.toLowerCase(), stOf = s => s.liftedAt ? 'aufgehoben' : s.until && s.until < today() ? 'abgelaufen' : s.from > today() ? 'geplant' : 'aktiv';
    const list = S.suspensions.filter(s => (f.st === 'alle' || stOf(s) === f.st) && (!q || `${name(s.personId)} ${s.id} ${s.reason}`.toLowerCase().includes(q))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return head('Zutrittssperren', btn('Sperre anlegen', () => pickPerson('Person sperren', id => suspDialogFor(id)), 'danger', 'ban')) + `<div class="filters">${bind('sus.q', 'Suchen …', 'sq')}${sel('sus.st', ['aktiv', 'geplant', 'abgelaufen', 'aufgehoben', 'alle'].map(x => [x, 'Status: ' + x]), 'ss')}</div>`
      + table(['Nummer', 'Person', 'Art / Grund', 'Zeitraum', 'Status', ''], list.map(s => { const st = stOf(s); return [s.id, `<a href="#" ${act(() => go('Akte', s.personId, 'Stammdaten'))}>${esc(name(s.personId))}</a>`, `${esc(s.type)}<br><small>${esc(s.reason)}</small>`, `${de(s.from)} – ${s.until ? de(s.until) : 'unbefristet'}`, badge({ aktiv: 'bad', geplant: 'warn', abgelaufen: 'mute', aufgehoben: 'ok' }[st], st), btn('PDF', () => docs.suspPdf(s), 'sec', 'file') + (canManage() && ['aktiv', 'geplant'].includes(st) ? btn('Aufheben', () => liftDialog(s)) + (s.until ? btn('Verlängern', () => extendDialog(s)) : '') : '')]; }));
  },
  Verstöße() {
    const f = ui.viol, q = f.q.toLowerCase(), since = f.period === 'alle' ? '' : new Date(Date.now() - +f.period * 864e5).toISOString();
    const payOf = v => S.payments.find(p => p.id === v.id), cats = [...new Set(S.violations.map(v => v.category).filter(Boolean))];
    const list = S.violations.filter(v => (!since || v.createdAt >= since) && (f.cat === 'alle' || v.category === f.cat) && (f.pay === 'alle' || payOf(v)?.status === f.pay) && (!q || `${name(v.personId)} ${v.id} ${v.title} ${v.text}`.toLowerCase().includes(q))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const sum = st => S.payments.filter(p => p.status === st).reduce((s, p) => s + (p.paidAmount != null ? p.paidAmount / 100 : (+S.violations.find(v => v.id === p.id)?.amount || 0)), 0);
    const tabs = `<div class="tabs">${['Verstöße', 'Forderungen'].map(t => `<button data-vtab="${t}" class="${t === f.tab ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    const top = head('Verstöße und Forderungen', btn('Verstoß erfassen', () => pickPerson('Verstoß erfassen', id => violationDialog(S, person(id), latestCard(S, id), v => docs.violationPdf(v))), '', 'plus') + btn('CSV-Export', () => csv('verstoesse', ['Nr.', 'Datum', 'Person', 'Verstoß', 'Kategorie', 'Maßnahme', 'Betrag', 'Zahlung', 'Mitarbeiter'], list.map(v => [v.id, de(v.createdAt), name(v.personId), v.title, v.category, v.measure, v.amount, payOf(v)?.status || '', v.createdBy])), 'ghost', 'download'));
    if (f.tab === 'Forderungen') {
      const pays = S.payments.map(p => ({ p, v: S.violations.find(v => v.id === p.id) })).filter(x => x.v).sort((a, b) => b.v.createdAt.localeCompare(a.v.createdAt));
      return top + tabs + `<div class="grid kpis">${['Offen', 'In Prüfung', 'Angefochten', 'Bezahlt'].map(s => `<div class="card kpi"><div><b>${money(sum(s))}</b><span>${s}</span></div></div>`).join('')}</div>` + table(['Vorgang', 'Person', 'Betrag', 'Rechtsgrundlage', 'Status', ''], pays.map(({ p, v }) => [v.id + '<br><small>' + de(v.createdAt) + '</small>', esc(name(v.personId)), '<b>' + money(v.amount) + '</b>' + payInfo(p), esc(v.basis || ''), badge({ Offen: 'warn', Bezahlt: 'ok', Storniert: 'mute', Erledigt: 'ok' }[p.status] || 'info', p.status), (canManage() ? btn('Status ändern', () => payDialog(p)) : '') + btn('Zahlungsaufforderung', () => docs.violationPdf(v, 'Zahlungsaufforderung', v.paymentNo), 'sec', 'file') + receiptBtn(p)]), 'Keine Forderungen.');
    }
    return top + tabs + `<div class="filters">${bind('viol.q', 'Suchen …', 'xq')}${sel('viol.period', [['7', 'Letzte 7 Tage'], ['30', 'Letzte 30 Tage'], ['90', 'Letzte 90 Tage'], ['365', 'Letzte 12 Monate'], ['alle', 'Gesamter Zeitraum']], 'xp')}${sel('viol.cat', ['alle', ...cats].map(x => [x, 'Kategorie: ' + x]), 'xc')}${sel('viol.pay', ['alle', 'Offen', 'In Prüfung', 'Angefochten', 'Bezahlt', 'Storniert', 'Erledigt'].map(x => [x, 'Zahlung: ' + x]), 'xs')}</div>`
      + table(['Vorgang', 'Person', 'Verstoß', 'Maßnahme', 'Betrag', 'Aktionen'], list.slice(0, 200).map(v => { const p = payOf(v); return [v.id + '<br><small>' + de(v.createdAt) + ' · ' + esc(v.createdBy) + '</small>', `<a href="#" ${act(() => go('Akte', v.personId, 'Vorgänge'))}>${esc(name(v.personId))}</a>`, `${esc(v.code)} ${esc(v.title)}<br><small>${esc(v.category || '')}</small>`, esc(v.measure) + (v.signed === 'Verweigert' ? '<br>' + badge('warn', 'Unterschrift verweigert') : ''), v.paymentNo ? money(v.amount) + (p ? '<br>' + badge('mute', p.status) + payInfo(p) : '') : '–', btn('Protokoll', () => docs.violationPdf(v), 'sec', 'file') + receiptBtn(p) + (v.warningNo ? btn('Verwarnung', () => docs.violationPdf(v, v.measure, v.warningNo)) : '') + (canManage() ? btn('Einspruch', () => objectionDialog(v), 'ghost') : '')]; }), 'Keine Verstöße für diese Auswahl.');
  },
  Einsprüche() {
    const f = ui.obj, list = S.objections.filter(o => f.st === 'alle' || (f.st === 'offen' ? ['Offen', 'In Prüfung', 'Rückfrage erforderlich'].includes(o.status) : !['Offen', 'In Prüfung', 'Rückfrage erforderlich'].includes(o.status))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return head('Einsprüche') + `<div class="filters">${sel('obj.st', [['offen', 'In Bearbeitung'], ['erledigt', 'Entschieden'], ['alle', 'Alle']], 'os')}</div>` + table(['Nummer', 'Vorgang', 'Person', 'Begründung', 'Status', ''], list.map(o => [o.id, o.violationId, esc(name(o.personId)), esc(o.reason).slice(0, 90), badge({ Stattgegeben: 'ok', Abgelehnt: 'bad', Abgeschlossen: 'mute' }[o.status] || 'warn', o.status), (canManage() ? btn('Bearbeiten', () => decideDialog(o)) : '') + btn('PDF', () => docs.objectionPdf(o), 'sec', 'file')]), 'Keine Einsprüche.');
  },
  Maßnahmenkatalog() {
    const defs = [['Ausweis nicht mitgeführt', 'Ausweis', 'leicht', 'Mündliche Verwarnung'], ['Ausweis beschädigt', 'Ausweis', 'leicht', 'Mündliche Verwarnung'], ['Ausweis unberechtigt weitergegeben', 'Ausweis', 'schwer', 'Schriftliche Verwarnung'], ['Missachtung von Anweisungen', 'Verhalten', 'mittel', 'Schriftliche Verwarnung'], ['Unberechtigter Zutrittsversuch', 'Zutritt', 'schwer', 'Schriftliche Verwarnung'], ['Sonstiger Verstoß', 'Allgemein', 'leicht', 'Mündliche Verwarnung']];
    return head('Maßnahmenkatalog', isAdmin() ? btn('Eintrag anlegen', () => catalogDialog(), '', 'plus') + (S.catalog.length ? '' : btn('Beispielkatalog laden', async () => { for (const [i, [title, category, severity, measure]] of defs.entries()) await create('catalog', 'VK-00' + (i + 1), { title, category, severity, measure, desc: '', amount: '', basis: '', active: true }); toast('Beispielkatalog geladen.', 'ok'); }, 'ghost')) : '')
      + `<p class="muted">Aus diesem Katalog wählt der Kontrolldienst die Verstoßart. Beschreibung, vorgesehene Maßnahme und Betrag werden dort angezeigt; der Betrag kann mit Begründung angepasst werden.</p>`
      + table(['Nummer', 'Bezeichnung', 'Kategorie', 'Maßnahme', 'Betrag', 'Schwere', 'Status', ''], S.catalog.sort((a, b) => a.id.localeCompare(b.id)).map(c => [c.id, `<b>${esc(c.title)}</b><br><small>${esc(c.desc || '')}</small>`, esc(c.category || '–'), esc(c.measure || '–'), +c.amount > 0 ? money(c.amount) : '–', c.severity ? badge(c.severity === 'schwer' ? 'bad' : c.severity === 'mittel' ? 'warn' : 'mute', c.severity) : '–', badge(c.active ? 'ok' : 'mute', c.active ? 'aktiv' : 'inaktiv'), isAdmin() ? btn('Bearbeiten', () => catalogDialog(c), 'sec', 'edit') : '']), 'Der Katalog ist leer.');
  },
  Berichte() {
    const rep = [['Monatsprotokoll', 'MP', 'Registrierungen, Ausweise, Sperren, Verstöße, Kontrollen und Besuche eines Zeitraums'], ['Sperrprotokoll', 'LP', 'Alle Sperrungen und Aufhebungen'], ['Verstoßprotokoll', 'VP', 'Verstöße, Maßnahmen und Einsprüche'], ['Kontrollprotokoll', 'KP', 'Sämtliche Ausweisprüfungen'], ['Besuchsprotokoll', 'BP', 'Besuche mit Verweildauer']];
    const csvs = [['Personen', ['ID', 'Vorname', 'Nachname', 'Kategorie', 'Firma', 'Telefon'], () => S.persons.map(p => [p.id, p.first, p.last, p.category, p.company, p.phone])], ['Ausweise', ['Nr.', 'Person', 'Von', 'Bis', 'Aktiv'], () => S.cards.map(c => [c.id, name(c.personId), c.from, c.to, c.active])], ['Verstöße', ['Nr.', 'Datum', 'Person', 'Verstoß', 'Maßnahme', 'Betrag'], () => S.violations.map(v => [v.id, de(v.createdAt), name(v.personId), v.title, v.measure, v.amount])],
      ['Sperren', ['Nr.', 'Person', 'Art', 'Grund', 'Von', 'Bis', 'Aufgehoben'], () => S.suspensions.map(s => [s.id, name(s.personId), s.type, s.reason, s.from, s.until, s.liftedAt || ''])], ['Kontrollen', ['Nr.', 'Zeit', 'Person', 'Ergebnis', 'Mitarbeiter'], () => S.controls.map(c => [c.id, de(c.createdAt), name(c.personId), c.result, c.createdBy])], ['Besuche', ['Nr.', 'Person', 'Eingang', 'Ausgang', 'Zweck', 'Ansprechpartner'], () => S.visits.map(v => [v.id, name(v.personId), de(v.createdAt), v.outAt ? de(v.outAt) : '', v.purpose, v.host])]];
    return head('Berichte und Protokolle') + `<div class="grid two">${rep.map(([t, p, d]) => `<div class="card"><h2>${t}</h2><p class="muted">${d}</p>${btn('PDF erstellen', () => reportDialog(t, p), '', 'file')}</div>`).join('')}
      <div class="card"><h2>Personenprotokoll</h2><p class="muted">Vollständige Akte einer Person mit allen Vorgängen</p>${btn('PDF erstellen', () => reportDialog('Personenprotokoll', 'PP', { l: 'Person', t: 'select', o: pOptions() }), '', 'file')}</div>
      ${isAdmin() ? `<div class="card"><h2>Mitarbeiter- und Änderungsprotokoll</h2><p class="muted">Aktivitäten einzelner Mitarbeiter bzw. alle Änderungen</p>${btn('Mitarbeiterprotokoll', () => reportDialog('Mitarbeiterprotokoll', 'MA', { l: 'Mitarbeiter', t: 'select', o: S.employees.map(e => e.no) }), '', 'file')}${btn('Änderungsprotokoll', () => reportDialog('Änderungsprotokoll', 'AP'), 'sec', 'file')}</div>` : ''}</div>
      <div class="card"><h2>Datenexport (Excel-kompatibel, CSV)</h2><div class="row">${csvs.map(([n, h, r]) => btn(n, () => csv(n.toLowerCase(), h, r()), 'ghost', 'download')).join('')}</div></div>`;
  },
  Revisionsprotokoll() {
    const f = ui.audit, rows = ui.auditRows; if (!rows) return head('Revisionsprotokoll') + '<div class="card">Wird geladen …</div>';
    const users = [...new Set(rows.map(r => r.createdBy))], q = f.q.toLowerCase();
    const list = rows.filter(r => (f.user === 'alle' || r.createdBy === f.user) && (!f.day || localDay(r.createdAt) === f.day) && (!q || `${r.action} ${r.ref} ${r.details}`.toLowerCase().includes(q))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return head('Revisionsprotokoll', btn('Neu laden', loadAudit, 'ghost') + btn('CSV-Export', () => csv('revisionsprotokoll', ['Nr.', 'Zeit', 'Mitarbeiter', 'Aktion', 'Objekt', 'Details'], list.map(r => [r.id, r.createdAt, r.createdBy, r.action, r.ref, r.details])), 'ghost', 'download'))
      + `<p class="muted">Lückenlose Aufzeichnung aller Anmeldungen und Änderungen. Einträge können über die Anwendung weder geändert noch gelöscht werden. (${rows.length} Einträge)</p><div class="filters">${bind('audit.q', 'Suchen …', 'aq')}${sel('audit.user', ['alle', ...users].map(x => [x, 'Mitarbeiter: ' + x]), 'au')}<input type="date" id="ad" data-bind="audit.day" value="${f.day}"></div>`
      + table(['Zeit', 'Nr.', 'Mitarbeiter', 'Aktion', 'Objekt', 'Details'], list.slice(0, 300).map(r => [de(r.createdAt), r.id, esc(r.createdBy), esc(r.action), esc(r.ref), `<small>${esc(String(r.details).slice(0, 160))}</small>`]));
  },
  Benutzer() {
    const addUser = () => form('Neuen Benutzer anlegen', [{ n: 'no', l: 'Mitarbeiternummer', v: 'EMP-DE-' + crypto.randomUUID().slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, 'A'), req: 1 }, { n: 'name', l: 'Name', req: 1 }, { n: 'role', l: 'Rolle', t: 'select', o: [['verwaltung', 'Verwaltung (Personen, Ausweise, Sperren, Berichte)'], ['kontrolle', 'Kontrolldienst (nur Diensthandy)'], ['admin', 'Administrator (Vollzugriff)']] }, { n: 'pin', l: 'Start-PIN (6 Ziffern)', t: 'password', req: 1, max: 6, h: 'Der Benutzer ändert die PIN nach der ersten Anmeldung selbst.' }], async v => {
      v.no = v.no.toUpperCase(); if (!/^EMP-DE-[A-Z0-9]{4}$/.test(v.no)) throw Error('Format: EMP-DE-XXXX'); if (S.employees.some(e => e.no === v.no)) throw Error('Diese Nummer ist bereits vergeben.'); if (!/^\d{6}$/.test(v.pin)) throw Error('Die PIN muss aus genau 6 Ziffern bestehen.');
      await createEmployee(v.no, v.name, v.role, v.pin); toast('Benutzer angelegt.', 'ok');
    });
    return head('Benutzerverwaltung', btn('Benutzer anlegen', addUser, '', 'plus')) + table(['Nummer', 'Name', 'Rolle', 'Status', ''], S.employees.map(e => [esc(e.no), esc(e.name), roleName(e.role), badge(e.active ? 'ok' : 'mute', e.active ? 'aktiv' : 'gesperrt'), e.id === me.uid ? '<small>(eigenes Konto)</small>' : btn(e.active ? 'Sperren' : 'Aktivieren', () => update('employees', e.id, { active: !e.active })) + btn('Rolle ändern', () => form('Rolle ändern – ' + e.no, [{ n: 'role', l: 'Rolle', t: 'select', v: e.role === 'staff' ? 'verwaltung' : e.role, o: [['verwaltung', 'Verwaltung'], ['kontrolle', 'Kontrolldienst'], ['admin', 'Administrator']] }], v => update('employees', e.id, { role: v.role })), 'ghost')]))
      + '<p class="muted">PIN vergessen? Firebase-Konsole → Authentication → Benutzer → „Passwort zurücksetzen“ bzw. Benutzer dort löschen und hier neu anlegen.</p>';
  },
  Einstellungen() {
    const o = org(), edit = (t, fields, wide) => form(t, fields, async v => { const cur = S.settings.find(s => s.id === 'org') || {}; const { id, createdAt, createdBy, ...rest } = cur; const next = { ...rest, ...v }; for (const k of ['validityDays', 'expiryWarnDays', 'idleMinutes']) if (k in next) next[k] = +next[k]; if ('logo' in v && !v.logo) next.logo = rest.logo || ''; await create('settings', 'org', next); setIdle(next.idleMinutes || 10); toast('Einstellungen gespeichert.', 'ok'); }, { wide });
    return head('Einstellungen') + `<div class="grid two"><div class="card"><h2>Organisation</h2><dl class="kv"><dt>Name</dt><dd>${esc(o.name)}</dd><dt>Anschrift</dt><dd>${esc(o.address || '–')}</dd><dt>Kontakt</dt><dd>${esc(o.contact || '–')}</dd><dt>Logo</dt><dd><img src="${o.logo || LOGO_URL}" style="max-height:56px;background:#fff;padding:4px;border-radius:6px"></dd></dl>
      ${btn('Bearbeiten', () => edit('Organisation', [{ n: 'name', l: 'Organisationsname', v: o.name, req: 1 }, { n: 'address', l: 'Anschrift (erscheint im Briefkopf und auf der Ausweisrückseite)', t: 'area', v: o.address }, { n: 'contact', l: 'Kontakt (Telefon, E-Mail)', t: 'area', v: o.contact }, { n: 'logo', l: 'Eigenes Logo (leer lassen = bisheriges bzw. Standardlogo)', t: 'file', imgMax: 300 }]), '', 'edit')}</div>
      <div class="card"><h2>Ausweise und Sicherheit</h2><dl class="kv"><dt>Standardgültigkeit</dt><dd>${o.validityDays} Tage</dd><dt>Ablaufwarnung</dt><dd>${o.expiryWarnDays} Tage vorher</dd><dt>Automatische Abmeldung</dt><dd>nach ${o.idleMinutes} Minuten</dd></dl>
      ${btn('Bearbeiten', () => edit('Ausweise und Sicherheit', [{ n: 'validityDays', l: 'Standardgültigkeit in Tagen', t: 'number', v: o.validityDays, req: 1 }, { n: 'expiryWarnDays', l: 'Warnung vor Ablauf (Tage)', t: 'number', v: o.expiryWarnDays, req: 1 }, { n: 'idleMinutes', l: 'Automatische Abmeldung nach (Minuten)', t: 'number', v: o.idleMinutes, req: 1 }]), '', 'edit')}</div>
      <div class="card"><h2>Auswahllisten</h2><p class="muted">Sperrgründe, Besuchszwecke und Bereiche (je eine Zeile pro Eintrag).</p>${btn('Bearbeiten', () => edit('Auswahllisten', [{ n: 'reasons', l: 'Sperrgründe', t: 'area', v: o.reasons }, { n: 'purposes', l: 'Besuchszwecke', t: 'area', v: o.purposes }, { n: 'areas', l: 'Bereiche', t: 'area', v: o.areas }], true), '', 'edit')}</div>
      <div class="card"><h2>Datensicherung</h2><p class="muted">Vollständiger JSON-Export (enthält personenbezogene Daten und Unterschriften – sicher aufbewahren, niemals öffentlich ablegen).</p>${btn('Sicherung herunterladen', async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ exportedAt: now(), data: S })])); a.download = `sicherung-${today()}.json`; a.click(); await audit('Datenexport'); }, '', 'download')}</div></div>`;
  },
  Suche() {
    const q = ui.arg.toLowerCase(), hit = o => Object.entries(o).some(([k, v]) => !/sig|photo|token|logo/i.test(k) && typeof v !== 'object' && String(v).toLowerCase().includes(q));
    const people = S.persons.filter(p => hit(p) || `${p.first} ${p.last}`.toLowerCase().includes(q)), ids = new Set(people.map(p => p.id)), rel = [];
    for (const [c, label] of [['cards', 'Ausweis'], ['applications', 'Antrag'], ['signatureSamples', 'Unterschriftenprobe'], ['suspensions', 'Sperre'], ['violations', 'Verstoß'], ['objections', 'Einspruch'], ['controls', 'Kontrolle'], ['visits', 'Besuch'], ['employees', 'Mitarbeiter'], ['catalog', 'Katalog']])
      for (const x of S[c] || []) if (hit(x) || (x.warningNo === ui.arg) || (x.paymentNo === ui.arg) || ids.has(x.personId)) rel.push([label, esc(c === 'employees' ? x.no : [x.id, x.warningNo, x.paymentNo].filter(Boolean).join(' / ')), x.personId ? `<a href="#" ${act(() => go('Akte', x.personId, 'Vorgänge'))}>${esc(name(x.personId))}</a>` : esc(x.name || x.title || '')]);
    return head(`Suchergebnisse für „${esc(ui.arg)}“`) + '<h2>Personen</h2>' + table(['Person', 'ID', ''], people.map(p => [esc(p.first + ' ' + p.last), p.id, btn('Akte öffnen', () => go('Akte', p.id, 'Stammdaten'), '', 'eye')]), 'Keine Person gefunden.') + '<h2>Verknüpfte Datensätze</h2>' + table(['Art', 'Nummer', 'Person'], rel.slice(0, 200), 'Keine Treffer.');
  }
};

login('Verwaltung', async () => {
  if (me.role === 'kontrolle') { $('#app').innerHTML = `<div class="loginwrap"><div class="loginbox"><div class="logomark">${icon('shield', 28)}</div><h2>Kein Zugriff</h2><p>Ihre Rolle (Kontrolldienst) nutzt das Diensthandy.</p><a class="btn block" href="../mobil/">Zum Diensthandy</a><br><button class="btn ghost block" id="lo">Abmelden</button></div></div>`; $('#lo').onclick = logout; return; }
  let ready = false;
  const cols = ['persons', 'cards', 'applications', 'suspensions', 'violations', 'payments', 'objections', 'controls', 'visits', 'catalog', 'settings']; if (isAdmin()) cols.push('employees', 'signatureSamples');
  await watch(cols, S, () => { docs.bind(S); if (ready) refresh(); });
  docs.bind(S); setIdle(org().idleMinutes); ready = true; shell(); document.title = org().name + ' – Verwaltung'; renderContent();
});
