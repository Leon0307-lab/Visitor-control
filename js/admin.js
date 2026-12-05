import { $, esc, de, today, now, localDay, login, logout, me, watch, nextNo, create, update, audit, form, confirmFields, confirmPin, createEmployee, activeSusp, cardStatus, addViolation } from './core.js';
import * as pdf from './pdf.js';

const S = {}; let view = 'Dashboard', arg = '';
const menu = ['Dashboard', 'Personen', 'Sperren', 'Verstöße', 'Katalog', 'Protokolle', 'Mitarbeiter', 'Einstellungen'];
const adminOnly = ['Mitarbeiter', 'Einstellungen'];
const org = () => S.settings.find(s => s.id === 'org')?.name || 'VISITOR CONTROL';
const person = id => S.persons.find(p => p.id === id);
const name = id => { const p = person(id); return p ? p.first + ' ' + p.last : id; };
const cardsOf = id => S.cards.filter(c => c.personId === id).sort((a, b) => b.id.localeCompare(a.id));
let actions = [];
const btn = (label, fn, cls = '') => `<button class="${cls}" data-a="${actions.push(fn) - 1}">${label}</button>`;
const table = (head, rows) => `<div class="card scroll"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${head.length}">Keine Einträge.</td></tr>`}</table></div>`;
const letter = o => pdf.letter({ org: org(), staff: me.no, ...o });
const go = (v, a = '') => { view = v; arg = a; render(); };

function render() {
  actions = [];
  const body = views[view]();
  $('#app').innerHTML = `<div class="layout"><nav><h3>${esc(org())}</h3><p>${esc(me.name)}<br>${esc(me.no)}</p>
  ${menu.filter(m => me.role === 'admin' || !adminOnly.includes(m)).map(m => btn(m, () => go(m), m === view ? 'on' : '')).join('')}${btn('Abmelden', logout)}</nav>
  <main><input id="q" placeholder="Suche: Name, ID oder Nummer, dann Enter" value="${view === 'Suche' ? esc(arg) : ''}"><h1>${view}</h1>${body}</main></div>`;
  document.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => { try { await actions[b.dataset.a](); } catch (e) { alert('Fehler: ' + e.message); } });
  $('#q').onkeydown = e => { if (e.key === 'Enter' && e.target.value.trim()) go('Suche', e.target.value.trim()); };
}

const personFields = (p = {}) => [{ n: 'first', l: 'Vorname', v: p.first, req: 1 }, { n: 'last', l: 'Nachname', v: p.last, req: 1 }, { n: 'birth', l: 'Geburtsdatum', t: 'date', v: p.birth },
  { n: 'phone', l: 'Telefon', v: p.phone }, { n: 'email', l: 'E-Mail', v: p.email }, { n: 'address', l: 'Anschrift', v: p.address }, { n: 'note', l: 'Bemerkungen', t: 'area', v: p.note }, { n: 'photo', l: 'Foto', t: 'file' }];
const inYear = () => localDay(Date.now() + 365 * 864e5);
const validity = () => [{ n: 'from', l: 'Gültig ab', t: 'date', v: today(), req: 1 }, { n: 'to', l: 'Gültig bis', t: 'date', v: inYear(), req: 1 }];
const issue = async (personId, from, to) => create('cards', await nextNo('AUS'), { personId, from, to, active: true, token: crypto.randomUUID() });

function newPerson() {
  form('Neue Person mit Ausweisantrag', [...personFields(), ...validity(),
    { n: 'appSig', l: '1. Unterschrift: Ausweisantrag („Ich beantrage einen Ausweis.“)', t: 'sig', req: 1 },
    { n: 'sample', l: '2. Unterschrift: Unterschriftenprobe', t: 'sig', req: 1 }, ...confirmFields()], async v => {
    if (v.to < v.from) throw Error('Gültigkeitsende liegt vor Beginn.');
    const dup = S.persons.some(p => `${p.first}|${p.last}|${p.birth}`.toLowerCase() === `${v.first}|${v.last}|${v.birth}`.toLowerCase());
    if (dup && !confirm('Person mit gleichem Namen und Geburtsdatum existiert. Trotzdem anlegen?')) throw Error('Abgebrochen.');
    const sign = await confirmPin(v), { appSig, sample, from, to, staffSig, ...data } = v;
    const id = await nextNo('ID'), p = await create('persons', id, { ...data, archived: false });
    const c = await issue(id, from, to), ant = await nextNo('ANT'), usp = await nextNo('USP');
    const a = await create('applications', ant, { personId: id, cardNo: c.id, from, to, sig: appSig, ...sign });
    await create('signatureSamples', usp, { personId: id, cardNo: c.id, sig: sample });
    await applicationPdf(p, a);
    await samplePdf(p, { id: usp, cardNo: c.id, sig: sample, createdAt: now() });
    await pdf.card(p, c, 'Scheckkarte', org());
    go('Akte', id);
  }, 'Anlegen und PDFs erzeugen');
}
const base = p => [['t', 'Name', p.first + ' ' + p.last], ['t', 'Personen-ID', p.id], ['t', 'Geburtsdatum', de(p.birth)], ['t', 'Anschrift', p.address]];
const applicationPdf = (p, a) => letter({ title: 'Ausweisantrag', no: a.id, blocks: [...base(p), ['t', 'Ausweis', a.cardNo], ['t', 'Gültigkeit', `${de(a.from)} bis ${de(a.to)}`], ['t', 'Datum', de(a.createdAt)], ['p', 'Ich beantrage die Ausstellung eines Ausweises und bestätige die Richtigkeit der Angaben.'], ['img', 'Unterschrift Antragsteller', a.sig], ['img', 'Unterschrift Mitarbeiter ' + a.staffNo, a.staffSig]] });
const samplePdf = (p, s) => letter({ title: 'Unterschriftenprobe', no: s.id, blocks: [...base(p), ['t', 'Ausweis', s.cardNo], ['t', 'Datum', de(s.createdAt)], ['img', 'Unterschriftenprobe', s.sig], ['p', 'Unterstützende Referenz, kein automatischer Identitäts- oder Fälschungsnachweis.']] });
const violationPdf = (v, kind = 'Verstoßprotokoll', no = v.id) => letter({ title: kind, no, blocks: [...base(person(v.personId)), ['t', 'Vorgang', v.id], ['t', 'Verstoß', v.code + ' – ' + v.title], ['t', 'Zeitpunkt', de(v.createdAt)], ['t', 'Ort', v.place], ['t', 'Sachverhalt', v.text], ['t', 'Maßnahme', v.measure],
  ...(v.paymentNo ? [['t', 'Betrag', v.amount.toFixed(2).replace('.', ',') + ' €'], ['t', 'Rechtsgrundlage', v.basis]] : []), ['t', 'Unterschrift Person', v.signed + (v.refusal ? ' – ' + v.refusal : '')],
  ['img', 'Unterschrift betroffene Person', v.personSig], ['img', 'Beweisfoto', v.photo], ['img', `Unterschrift Mitarbeiter ${v.staffNo} (PIN geprüft)`, v.staffSig]] });
const suspPdf = s => letter({ title: 'Sperrbestätigung', no: s.id, blocks: [...base(person(s.personId)), ['t', 'Art', s.type], ['t', 'Grund', s.reason], ['t', 'Zeitraum', `${de(s.from)} bis ${s.until ? de(s.until) : 'unbefristet'}`], ['t', 'Begründung', s.note], ['t', 'Aufgehoben', s.liftedAt ? `${de(s.liftedAt)} durch ${s.liftedBy}: ${s.liftReason}` : 'nein'], ['img', 'Unterschrift Mitarbeiter ' + s.staffNo, s.staffSig]] });

function block(id) {
  form('Person sperren: ' + name(id), [{ n: 'type', l: 'Art', t: 'select', o: ['Dauerhaft', 'Temporär', 'Vorläufige Prüfung'] }, { n: 'reason', l: 'Sperrgrund', t: 'select', o: ['Missbrauch des Ausweises', 'Missachtung von Anweisungen', 'Unberechtigter Zutritt', 'Sonstiges'] },
    { n: 'note', l: 'Begründung', t: 'area', req: 1 }, { n: 'from', l: 'Von', t: 'date', v: today(), req: 1 }, { n: 'until', l: 'Bis (nur temporär/vorläufig)', t: 'date' }, ...confirmFields()], async v => {
    if (v.type === 'Temporär' && !v.until) throw Error('Temporäre Sperre braucht ein Enddatum.');
    if (v.type === 'Dauerhaft') v.until = '';
    const sign = await confirmPin(v), s = await create('suspensions', await nextNo('SP'), { ...v, ...sign, personId: id, liftedAt: null });
    await suspPdf(s);
  });
}
const lift = s => form('Sperre aufheben ' + s.id, [{ n: 'liftReason', l: 'Begründung', t: 'area', req: 1 }, ...confirmFields()], async v => {
  await confirmPin(v); await update('suspensions', s.id, { liftedAt: now(), liftedBy: me.no, liftReason: v.liftReason });
});
const suspRows = list => table(['Nummer', 'Person', 'Art / Grund', 'Zeitraum', 'Status', ''], list.map(s => {
  const st = s.liftedAt ? 'aufgehoben' : s.until && s.until < today() ? 'abgelaufen' : s.from > today() ? 'geplant' : 'aktiv';
  return [s.id, esc(name(s.personId)), esc(s.type + ' / ' + s.reason), `${de(s.from)} – ${s.until ? de(s.until) : 'offen'}`, st, btn('PDF', () => suspPdf(s)) + (st === 'aktiv' || st === 'geplant' ? btn('Aufheben', () => lift(s), 'sec') : '')];
}));
const objection = v => form('Einspruch zu ' + v.id, [{ n: 'reason', l: 'Begründung', t: 'area', req: 1 }], async x => {
  await create('objections', await nextNo('EI'), { ...x, violationId: v.id, personId: v.personId, status: 'Offen', decision: '', history: [] });
});
const decide = o => form('Einspruch ' + o.id, [{ n: 'status', l: 'Status', t: 'select', v: o.status, o: ['Offen', 'In Prüfung', 'Stattgegeben', 'Teilweise stattgegeben', 'Abgelehnt', 'Abgeschlossen'] }, { n: 'decision', l: 'Entscheidung', t: 'area', v: o.decision }], async x => {
  await update('objections', o.id, { ...x, history: [...o.history, { ...x, at: now(), by: me.no }] });
});
const objectionPdf = o => letter({ title: 'Einspruch', no: o.id, blocks: [...base(person(o.personId)), ['t', 'Vorgang', o.violationId], ['t', 'Eingang', de(o.createdAt)], ['t', 'Begründung', o.reason], ['t', 'Status', o.status], ['t', 'Entscheidung', o.decision], ['h', 'Verlauf'], ...o.history.map(h => ['p', `${de(h.at)} ${h.by}: ${h.status} ${h.decision}`])] });
const payStatus = p => form('Zahlungsstatus', [{ n: 'status', l: 'Status', t: 'select', v: p.status, o: ['Offen', 'Bezahlt', 'Angefochten', 'In Prüfung', 'Storniert', 'Erledigt'] }], async x => update('payments', p.id, { ...x, changedBy: me.no, changedAt: now() }));
const vioRows = list => table(['Nummer', 'Person', 'Verstoß', 'Maßnahme', 'Zahlung', 'Aktionen'], list.map(v => {
  const p = S.payments.find(x => x.id === v.id);
  return [v.id + '<br>' + de(v.createdAt), esc(name(v.personId)), esc(v.code + ' ' + v.title), esc(v.measure), p ? btn(esc(p.status), () => payStatus(p), 'sec') : '–',
    btn('Protokoll', () => violationPdf(v)) + (v.warningNo ? btn('Verwarnung', () => violationPdf(v, v.measure, v.warningNo)) : '') + (v.paymentNo ? btn('Zahlungsaufforderung', () => violationPdf(v, 'Zahlungsaufforderung', v.paymentNo)) : '') + btn('Einspruch', () => objection(v), 'sec')];
}));
const objRows = list => table(['Nummer', 'Vorgang', 'Person', 'Status', ''], list.map(o => [o.id, o.violationId, esc(name(o.personId)), esc(o.status), btn('Bearbeiten', () => decide(o), 'sec') + btn('PDF', () => objectionPdf(o))]));

function report(title, prefix, extra) {
  form(title, [{ n: 'from', l: 'Von', t: 'date', v: prefix === 'PP' ? '2020-01-01' : today().slice(0, 8) + '01', req: 1 }, { n: 'to', l: 'Bis', t: 'date', v: today(), req: 1 },
    ...(extra ? [{ n: 'key', ...extra }] : [])], async v => {
    const inR = at => { const d = localDay(at); return d >= v.from && d <= v.to; };
    const forP = x => prefix !== 'PP' || x.personId === v.key || x.id === v.key;
    const sec = (h, list, line, at = 'createdAt') => { const l = (list || []).filter(x => x[at] && inR(x[at]) && forP(x)).sort((a, b) => a[at].localeCompare(b[at])); return [['h', `${h} (${l.length})`], ...l.map(x => ['p', `${de(x[at])} | ${x.id} | ${line(x)}`])]; };
    const all = {
      reg: () => sec('Registrierungen', S.persons, x => `${x.first} ${x.last}`),
      card: () => sec('Ausweise', S.cards, x => `${name(x.personId)}, ${de(x.from)}–${de(x.to)}, ${x.active ? 'aktiv' : 'deaktiviert'}`),
      app: () => sec('Anträge und Unterschriftenstatus', S.applications, x => `${name(x.personId)}, Antrag unterschrieben, Probe erfasst`),
      sus: () => sec('Sperrungen', S.suspensions, x => `${name(x.personId)}, ${x.type}, ${x.reason}, durch ${x.createdBy}`),
      lif: () => sec('Entsperrungen (manuell)', S.suspensions, x => `${name(x.personId)}, durch ${x.liftedBy}: ${x.liftReason}`, 'liftedAt'),
      vio: () => sec('Verstöße und Verwarnungen', S.violations, x => `${name(x.personId)}, ${x.code} ${x.title}, ${x.measure} ${x.warningNo}, ${x.createdBy}: ${x.text}`),
      obj: () => sec('Einsprüche', S.objections, x => `${x.violationId}, ${x.status}`),
      con: () => sec('Kontrollen', S.controls, x => `${name(x.personId)}, ${x.cardNo}, ${x.result}, ${x.createdBy}`),
      aud: () => me.role !== 'admin' ? [] : sec('Aktivitäten und Änderungen', S.audit.filter(a => prefix !== 'MA' || a.createdBy === v.key).map(a => ({ ...a, personId: a.ref })), x => `${x.createdBy}, ${x.action} ${x.ref} ${x.details}`)
    };
    const parts = { PP: ['card', 'app', 'sus', 'lif', 'vio', 'obj', 'con', 'aud'], MP: ['reg', 'card', 'sus', 'lif', 'vio', 'con', 'aud'], LP: ['sus', 'lif'], VP: ['vio', 'obj'], KP: ['con'], MA: ['aud'], AP: ['aud'] }[prefix];
    const blocks = [['t', 'Zeitraum', `${de(v.from)} bis ${de(v.to)}`], ...(prefix === 'PP' ? base(person(v.key)) : []), ...(prefix === 'MA' ? [['t', 'Mitarbeiter', v.key]] : []), ...parts.flatMap(k => all[k]())];
    const no = await nextNo(prefix); await audit('Protokoll erstellt', no); await letter({ title, no, blocks });
  }, 'PDF erstellen');
}

const views = {
  Dashboard() {
    const valid = S.cards.filter(c => cardStatus(c, person(c.personId), S.suspensions)[0] === 'green').length;
    const blocked = S.persons.filter(p => activeSusp(S.suspensions, p.id).length);
    const stats = [['Personen', S.persons.length], ['Gültige Ausweise', valid], ['Gesperrt', blocked.length], ['Temporär gesperrt', blocked.filter(p => activeSusp(S.suspensions, p.id).some(s => s.type === 'Temporär')).length],
      ['Abgelaufene Ausweise', S.cards.filter(c => c.active && c.to < today()).length], ['Verstöße im Monat', S.violations.filter(v => localDay(v.createdAt).startsWith(today().slice(0, 7))).length], ['Offene Einsprüche', S.objections.filter(o => ['Offen', 'In Prüfung'].includes(o.status)).length], ['Offene Zahlungen', S.payments.filter(p => p.status === 'Offen').length]];
    const last = [...S.controls.map(c => [c.createdAt, c.id, name(c.personId) + ': ' + c.result]), ...S.violations.map(v => [v.createdAt, v.id, name(v.personId)]), ...S.suspensions.map(s => [s.createdAt, s.id, name(s.personId)])].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12);
    return `<div class="grid">${stats.map(([l, n]) => `<div class="card stat">${l}<b>${n}</b></div>`).join('')}</div><h2>Letzte Aktivitäten</h2>` + table(['Zeit', 'Vorgang', 'Details'], last.map(r => [de(r[0]), r[1], esc(r[2])]));
  },
  Personen: () => btn('+ Neue Person', newPerson) + table(['ID', 'Name', 'Ausweis', ''], S.persons.map(p => [p.id, esc(p.first + ' ' + p.last) + (p.archived ? ' (archiviert)' : ''), cardStatus(cardsOf(p.id)[0], p, S.suspensions)[1], btn('Akte öffnen', () => go('Akte', p.id))])),
  Akte() {
    const p = person(arg); if (!p) return 'Wird geladen oder nicht gefunden.';
    const own = l => (l || []).filter(x => x.personId === p.id);
    return `<div class="card">${p.photo ? `<img class="photo" src="${esc(p.photo)}">` : ''}<h2>${esc(p.first + ' ' + p.last)}</h2><p>ID ${p.id}<br>Geboren ${de(p.birth)}<br>${esc(p.phone)} ${esc(p.email)}<br>${esc(p.address)}<br>${esc(p.note)}</p>
    ${btn('Bearbeiten', () => form('Person bearbeiten', personFields(p), async v => { if (!v.photo) delete v.photo; const { photo, id, ...old } = p; await update('persons', p.id, v, 'Vorher: ' + JSON.stringify(old)); }))}
    ${btn('Neuer Ausweis / Verlängern', () => form('Neuer Ausweis (alte werden deaktiviert)', validity(), async v => { if (v.to < v.from) throw Error('Ende liegt vor Beginn.'); for (const c of own(S.cards).filter(c => c.active)) await update('cards', c.id, { active: false }); await pdf.card(p, await issue(p.id, v.from, v.to), 'Scheckkarte', org()); }))}
    ${btn('Sperren', () => block(p.id), 'bad')}${btn('Verstoß erfassen', () => addViolation(S, p, cardsOf(p.id)[0]))}${btn('Personenprotokoll', () => report('Personenprotokoll', 'PP', { l: 'Personen-ID', v: p.id }))}
    ${btn(p.archived ? 'Reaktivieren' : 'Archivieren', () => confirm('Sicher?') && update('persons', p.id, { archived: !p.archived }), 'sec')}</div>
    <h2>Ausweise</h2>` + table(['Nummer', 'Gültig', 'Status', ''], cardsOf(p.id).map(c => [c.id, `${de(c.from)} – ${de(c.to)}`, cardStatus(c, p, S.suspensions)[1], ['Scheckkarte', 'A6', 'A4'].map(f => btn(f, () => pdf.card(p, c, f, org()))).join('') + (c.active ? btn('Deaktivieren', () => confirm('Ausweis deaktivieren?') && update('cards', c.id, { active: false }), 'bad') : '')]))
      + '<h2>Anträge und Unterschriften</h2>' + table(['Nummer', 'Datum', ''], own(S.applications).map(a => [a.id, de(a.createdAt), btn('Antrag PDF', () => applicationPdf(p, a))]).concat(own(S.signatureSamples).map(s => [s.id, de(s.createdAt), btn('Probe PDF', async () => { await audit('Unterschriftenprobe geöffnet', s.id); await samplePdf(p, s); })])))
      + '<h2>Sperren</h2>' + suspRows(own(S.suspensions)) + '<h2>Verstöße</h2>' + vioRows(own(S.violations)) + '<h2>Einsprüche</h2>' + objRows(own(S.objections))
      + '<h2>Kontrollen</h2>' + table(['Nummer', 'Zeit', 'Ergebnis'], own(S.controls).map(c => [c.id, de(c.createdAt), esc(c.result)]));
  },
  Sperren: () => suspRows(S.suspensions),
  Verstöße: () => vioRows(S.violations) + '<h2>Einsprüche</h2>' + objRows(S.objections),
  Katalog() {
    const edit = c => form(c ? c.id : 'Neuer Katalogeintrag', [...(c ? [] : [{ n: 'id', l: 'Verstoßnummer', v: 'VK-' + String(S.catalog.length + 1).padStart(3, '0'), req: 1 }]), { n: 'title', l: 'Bezeichnung', v: c?.title, req: 1 }, { n: 'desc', l: 'Beschreibung', t: 'area', v: c?.desc }, { n: 'measure', l: 'Vorgesehene Maßnahme', v: c?.measure }, { n: 'amount', l: 'Geldbetrag € (optional)', t: 'number', v: c?.amount }, { n: 'active', l: 'Aktiv', t: 'select', o: ['ja', 'nein'], v: c && !c.active ? 'nein' : 'ja' }], async v => {
      const { id, ...d } = v; d.active = d.active === 'ja';
      if (c) return update('catalog', c.id, d);
      if (!/^VK-\d{3,}$/.test(id) || S.catalog.some(x => x.id === id)) throw Error('Nummer ungültig oder vergeben.'); await create('catalog', id, d);
    });
    const defaults = ['Ausweis nicht mitgeführt', 'Ausweis beschädigt', 'Ausweis unberechtigt weitergegeben', 'Missachtung von Anweisungen', 'Unberechtigter Zutrittsversuch', 'Sonstiger Verstoß'];
    const admin = me.role === 'admin';
    return (admin ? btn('+ Eintrag', () => edit()) + (S.catalog.length ? '' : btn('6 Beispiele laden', async () => { for (const [i, title] of defaults.entries()) await create('catalog', 'VK-00' + (i + 1), { title, desc: '', measure: '', amount: '', active: true }); })) : '')
      + table(['Nummer', 'Bezeichnung', 'Betrag', 'Aktiv', ''], S.catalog.map(c => [esc(c.id), esc(c.title), esc(c.amount || '–'), c.active ? 'ja' : 'nein', admin ? btn('Bearbeiten', () => edit(c), 'sec') : '']));
  },
  Protokolle() {
    const list = [['Monatsprotokoll', 'MP'], ['Sperrprotokoll', 'LP'], ['Verstoßprotokoll', 'VP'], ['Kontrollprotokoll', 'KP']];
    const admin = me.role === 'admin' ? btn('Mitarbeiterprotokoll', () => report('Mitarbeiterprotokoll', 'MA', { l: 'Mitarbeiter', t: 'select', o: S.employees.map(e => e.no) })) + btn('Änderungsprotokoll', () => report('Änderungsprotokoll', 'AP')) : '';
    return `<div class="card">${list.map(([n, p]) => btn(n, () => report(n, p))).join('')}${btn('Personenprotokoll', () => report('Personenprotokoll', 'PP', { l: 'Person', t: 'select', o: S.persons.map(p => [p.id, p.first + ' ' + p.last]) }))}${admin}</div>`;
  },
  Mitarbeiter: () => btn('+ Mitarbeiter', () => form('Neuer Mitarbeiter', [{ n: 'no', l: 'Mitarbeiternummer', v: 'EMP-DE-' + crypto.randomUUID().slice(0, 4).toUpperCase(), req: 1 }, { n: 'name', l: 'Name', req: 1 }, { n: 'role', l: 'Rolle', t: 'select', o: [['staff', 'Mitarbeiter'], ['admin', 'Administrator']] }, { n: 'pin', l: 'PIN (6 Ziffern)', t: 'password', req: 1 }], async v => {
    v.no = v.no.toUpperCase(); if (!/^EMP-DE-[A-Z0-9]{4}$/.test(v.no)) throw Error('Format: EMP-DE-XXXX'); if (!/^\d{6}$/.test(v.pin)) throw Error('PIN: genau 6 Ziffern.');
    await createEmployee(v.no, v.name, v.role, v.pin);
  })) + table(['Nummer', 'Name', 'Rolle', 'Aktiv', ''], S.employees.map(e => [esc(e.no), esc(e.name), e.role === 'admin' ? 'Administrator' : 'Mitarbeiter', e.active ? 'ja' : 'nein', e.id === me.uid ? '' : btn(e.active ? 'Sperren' : 'Aktivieren', () => update('employees', e.id, { active: !e.active }), 'sec')])),
  Einstellungen: () => `<div class="card"><p>Organisation: <b>${esc(org())}</b></p>${btn('Ändern', () => form('Organisation', [{ n: 'name', l: 'Name', v: org(), req: 1 }], async v => { await create('settings', 'org', v); }))}${btn('Datensicherung (JSON)', async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)])); a.download = `backup-${today()}.json`; a.click(); await audit('Datenexport'); })}</div>`,
  Suche() {
    const q = arg.toLowerCase(), hit = o => Object.entries(o).some(([k, v]) => !/sig|photo|token/i.test(k) && String(v).toLowerCase().includes(q));
    const people = new Set(S.persons.filter(p => hit(p) || `${p.first} ${p.last}`.toLowerCase().includes(q)).map(p => p.id));
    const rel = [];
    for (const [c, label] of [['cards', 'Ausweis'], ['applications', 'Antrag'], ['signatureSamples', 'Unterschriftenprobe'], ['suspensions', 'Sperre'], ['violations', 'Verstoß'], ['objections', 'Einspruch'], ['controls', 'Kontrolle'], ['employees', 'Mitarbeiter'], ['catalog', 'Katalog']])
      for (const x of S[c] || []) if (hit(x) || people.has(x.personId)) rel.push([label, esc(c === 'employees' ? x.no : [x.id, x.warningNo, x.paymentNo].filter(Boolean).join(' ')), x.personId ? btn(esc(name(x.personId)), () => go('Akte', x.personId)) : esc(x.name || x.title || '')]);
    return table(['Person', 'ID', ''], [...people].map(id => [esc(name(id)), id, btn('Akte', () => go('Akte', id))])) + table(['Art', 'Nummer', 'Bezug'], rel);
  }
};

login('Verwaltung', async () => {
  let ready = false;
  const cols = ['persons', 'cards', 'applications', 'suspensions', 'violations', 'payments', 'objections', 'controls', 'catalog', 'settings'];
  if (me.role === 'admin') cols.push('employees', 'signatureSamples', 'audit');
  await watch(cols, S, c => { if (ready && c !== 'audit') render(); });
  ready = true; render();
});
