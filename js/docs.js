// Dokumente und Berichte (PDF), gemeinsam für Verwaltung und Diensthandy
import * as pdf from './pdf.js';
import { de, time, money, dur, today, addDays, localDay, now, cfg, nextNo, audit, me } from './core.js';

let S = {};
export const bind = s => { S = s; pdf.setPdfContext(cfg(S), me?.no || ''); };
export const person = id => S.persons.find(p => p.id === id);
export const pname = id => { const p = person(id); return p ? p.first + ' ' + p.last : id || '–'; };
const base = p => p ? [['t', 'Name', p.first + ' ' + p.last], ['t', 'Personen-ID', p.id], ['t', 'Kategorie / Firma', [p.category, p.company].filter(Boolean).join(' / ')], ['t', 'Geburtsdatum', de(p.birth)], ['t', 'Anschrift', p.address], ['t', 'Telefon', p.phone]] : [['t', 'Person', 'nicht gefunden']];
const L = o => { pdf.setPdfContext(cfg(S), me?.no || ''); return pdf.letter(o); };

export const applicationPdf = (p, a) => L({ title: 'Ausweisantrag', no: a.id, blocks: [['h', 'Antragsteller'], ...base(p), ['h', 'Antrag'], ['t', 'Ausweis-Nr.', a.cardNo], ['t', 'Gültigkeit', `${de(a.from)} bis ${de(a.to)}`], ['t', 'Antragsdatum', de(a.createdAt)],
  ['p', 'Ich beantrage die Ausstellung eines Ausweises und bestätige die Richtigkeit meiner Angaben. Mir ist bekannt, dass der Ausweis nicht übertragbar ist und bei Verstößen gesperrt werden kann.'], ['sp'], ['img', 'Unterschrift Antragsteller', a.sig], ['img', `Bearbeitet und bestätigt durch ${a.staffName || ''} (${a.staffNo})`, a.staffSig]] });
export const samplePdf = (p, s) => L({ title: 'Unterschriftenprobe', no: s.id, blocks: [['h', 'Person'], ...base(p), ['t', 'Ausweis-Nr.', s.cardNo], ['t', 'Erfasst am', de(s.createdAt)], ['sp'], ['img', 'Unterschriftenprobe (Referenz)', s.sig], ['p', 'Hinweis: Diese Probe dient als unterstützende Referenz. Sie ersetzt keinen Identitäts- oder Fälschungsnachweis.']] });
export function violationPdf(v, kind = 'Verstoßprotokoll', no = v.id) {
  const pay = kind === 'Zahlungsaufforderung';
  return L({ title: kind, no, blocks: [['h', 'Betroffene Person'], ...base(person(v.personId)), ['h', 'Sachverhalt'], ['t', 'Vorgangsnummer', v.id], ['t', 'Verstoß', `${v.code} – ${v.title}`], ['t', 'Kategorie', v.category], ['t', 'Tatzeit', de(v.occurredAt || v.createdAt)], ['t', 'Ort', v.place], ['t', 'Beschreibung', v.text], ['t', 'Zeugen', v.witness],
    ['h', 'Maßnahme'], ['t', 'Maßnahme', v.measure], ...(v.paymentNo ? [['t', 'Betrag', money(v.amount) + (v.amountCatalog !== undefined && +v.amountCatalog !== +v.amount ? ` (Katalog: ${money(v.amountCatalog)})` : '')], ['t', 'Begründung Abweichung', v.amountReason], ['t', 'Rechtsgrundlage', v.basis], ...(pay ? [['t', 'Zahlungsfrist', 'bis ' + de(addDays(localDay(v.createdAt), 14))], ['p', 'Bitte begleichen Sie den Betrag innerhalb der Frist. Gegen diesen Vorgang kann Einspruch eingelegt werden.']] : [])] : []),
    ['h', 'Bestätigungen'], ['t', 'Unterschrift Person', v.signed + (v.refusal ? ' – ' + v.refusal : '')], ['img', 'Unterschrift der betroffenen Person', v.personSig], ['imgs', 'Beweisfotos', v.photos || (v.photo ? [v.photo] : [])], ['img', `Mitarbeiter ${v.staffName || ''} (${v.staffNo}), PIN-Prüfung erfolgreich`, v.staffSig]] });
}
export const suspPdf = s => L({ title: 'Sperrbestätigung', no: s.id, blocks: [['h', 'Betroffene Person'], ...base(person(s.personId)), ['h', 'Sperre'], ['t', 'Art', s.type], ['t', 'Grund', s.reason], ['t', 'Zeitraum', `${de(s.from)} bis ${s.until ? de(s.until) : 'unbefristet'}`], ['t', 'Begründung', s.note],
  ...(s.extensions || []).map(e => ['t', 'Verlängerung', `${de(e.at)} durch ${e.by}: bis ${de(e.to)} (${e.reason})`]), ['t', 'Aufhebung', s.liftedAt ? `${de(s.liftedAt)} durch ${s.liftedBy}: ${s.liftReason}` : 'nicht aufgehoben'], ['sp'], ['img', `Mitarbeiter ${s.staffName || ''} (${s.staffNo})`, s.staffSig]] });
export const objectionPdf = o => L({ title: 'Einspruch', no: o.id, blocks: [['h', 'Betroffene Person'], ...base(person(o.personId)), ['h', 'Einspruch'], ['t', 'Vorgang', o.violationId], ['t', 'Eingang', de(o.createdAt)], ['t', 'Begründung', o.reason], ['t', 'Status', o.status], ['t', 'Entscheidung', o.decision], ['h', 'Bearbeitungsverlauf'], ...(o.history || []).map(h => ['p', `${de(h.at)} · ${h.by} · ${h.status}${h.decision ? ' · ' + h.decision : ''}`])] });
export async function visitsPdf(list, title, sub = '') {
  const no = await nextNo('BL'); await audit('Protokoll erstellt', no);
  return L({ title, no, sub, blocks: [['tbl', ['Eingang', 'Nr.', 'Person / Firma', 'Zweck / Ansprechpartner', 'Ausgang'], [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(v => [de(v.createdAt), v.id, pname(v.personId) + (person(v.personId)?.company ? ' / ' + person(v.personId).company : ''), [v.purpose, v.host, v.area].filter(Boolean).join(', '), v.outAt ? time(v.outAt) + ' (' + dur(v.createdAt, v.outAt) + ')' : 'anwesend']), [26, 30, 40, 42, 27]], ['p', `Anzahl Einträge: ${list.length}`]] });
}
export async function dayReport(own) {
  const d = today(), mine = x => x.createdBy === me.no && localDay(x.createdAt) === d, no = await nextNo('TB'); await audit('Protokoll erstellt', no);
  const c = S.controls.filter(mine), v = S.violations.filter(mine), b = (S.visits || []).filter(mine);
  return L({ title: 'Tagesbericht Kontrolldienst', no, sub: `${de(d)} · ${me.name} (${me.no})`, blocks: [['h', 'Kennzahlen'], ['t', 'Kontrollen', String(c.length)], ['t', '… davon auffällig', String(c.filter(x => x.result !== 'GÜLTIG').length)], ['t', 'Verstöße erfasst', String(v.length)], ['t', 'Besucher registriert', String(b.length)],
    ['h', 'Kontrollen'], ['tbl', ['Zeit', 'Nr.', 'Person', 'Ergebnis'], c.map(x => [time(x.createdAt), x.id, pname(x.personId), x.result]), [22, 38, 60, 45]], ['h', 'Verstöße'], ['tbl', ['Zeit', 'Nr.', 'Person', 'Verstoß', 'Maßnahme'], v.map(x => [time(x.createdAt), x.id, pname(x.personId), x.code + ' ' + x.title, x.measure]), [16, 34, 38, 42, 35]]] });
}

/* Berichte: prefix PP, MP, LP, VP, KP, BP, MA, AP */
export async function report(title, prefix, { from, to, key }, auditRows = null) {
  const inR = at => { const d = localDay(at); return d >= from && d <= to; }, forP = x => prefix !== 'PP' || x.personId === key || x.id === key;
  const pick = (list, at = 'createdAt') => (list || []).filter(x => x[at] && inR(x[at]) && forP(x)).sort((a, b) => a[at].localeCompare(b[at]));
  const sec = (h, list, head, row, w, at) => { const l = pick(list, at); return { n: l.length, blocks: [['h', `${h} (${l.length})`], ['tbl', head, l.map(row), w]] }; };
  const parts = {
    reg: () => sec('Registrierungen', S.persons, ['Datum', 'Personen-ID', 'Name', 'Kategorie'], x => [de(x.createdAt), x.id, x.first + ' ' + x.last, x.category || ''], [30, 40, 55, 40]),
    card: () => sec('Ausweise', S.cards, ['Datum', 'Nr.', 'Person', 'Gültigkeit', 'Status'], x => [de(x.createdAt), x.id, pname(x.personId), `${de(x.from)}–${de(x.to)}`, x.active ? 'aktiv' : 'inaktiv'], [28, 30, 40, 40, 27]),
    app: () => sec('Anträge und Unterschriftenstatus', S.applications, ['Datum', 'Antrag', 'Person', 'Bearbeiter'], x => [de(x.createdAt), x.id, pname(x.personId), x.staffNo], [30, 40, 55, 40]),
    sus: () => sec('Sperrungen', S.suspensions, ['Datum', 'Nr.', 'Person', 'Art / Grund', 'Zeitraum'], x => [de(x.createdAt), x.id, pname(x.personId), x.type + ' / ' + x.reason, `${de(x.from)}–${x.until ? de(x.until) : 'offen'}`], [26, 28, 36, 45, 30]),
    lif: () => sec('Aufhebungen', S.suspensions, ['Datum', 'Nr.', 'Person', 'Durch', 'Begründung'], x => [de(x.liftedAt), x.id, pname(x.personId), x.liftedBy, x.liftReason], [28, 30, 36, 28, 43], 'liftedAt'),
    vio: () => sec('Verstöße und Maßnahmen', S.violations, ['Datum', 'Nr.', 'Person', 'Verstoß', 'Maßnahme', 'Betrag'], x => [de(x.createdAt), x.id, pname(x.personId), x.code + ' ' + x.title, x.measure, x.paymentNo ? money(x.amount) : ''], [24, 28, 30, 36, 28, 19]),
    obj: () => sec('Einsprüche', S.objections, ['Datum', 'Nr.', 'Vorgang', 'Person', 'Status'], x => [de(x.createdAt), x.id, x.violationId, pname(x.personId), x.status], [28, 32, 32, 40, 33]),
    con: () => sec('Kontrollen', S.controls, ['Datum', 'Nr.', 'Person', 'Ergebnis', 'Mitarbeiter'], x => [de(x.createdAt), x.id, pname(x.personId), x.result, x.createdBy], [28, 32, 44, 31, 30]),
    vis: () => sec('Besuche', S.visits, ['Eingang', 'Nr.', 'Person', 'Zweck', 'Dauer'], x => [de(x.createdAt), x.id, pname(x.personId), x.purpose || '', x.outAt ? dur(x.createdAt, x.outAt) : 'anwesend'], [28, 30, 40, 40, 27]),
    aud: () => sec('Aktivitäten und Änderungen', (auditRows || []).filter(a => prefix !== 'MA' || a.createdBy === key).map(a => ({ ...a, personId: a.ref })), ['Zeit', 'Nr.', 'Mitarbeiter', 'Aktion', 'Objekt'], x => [de(x.createdAt), x.id, x.createdBy, x.action, x.ref], [28, 32, 30, 45, 30])
  };
  const set = { PP: ['card', 'app', 'sus', 'lif', 'vio', 'obj', 'con', 'vis', 'aud'], MP: ['reg', 'card', 'sus', 'lif', 'vio', 'obj', 'con', 'vis', 'aud'], LP: ['sus', 'lif'], VP: ['vio', 'obj'], KP: ['con'], BP: ['vis'], MA: ['aud'], AP: ['aud'] }[prefix].filter(k => k !== 'aud' || auditRows);
  const out = set.map(k => [k, parts[k]()]), no = await nextNo(prefix); await audit('Protokoll erstellt', no, title);
  const stat = out.map(([k, p]) => ['t', p.blocks[0][1].replace(/ \(\d+\)$/, ''), String(p.n)]);
  return L({ title, no, sub: `Zeitraum ${de(from)} bis ${de(to)}` + (prefix === 'PP' ? ` · ${pname(key)}` : prefix === 'MA' ? ` · ${key}` : ''), blocks: [...(prefix === 'PP' ? [['h', 'Stammdaten'], ...base(person(key))] : []), ['h', 'Zusammenfassung'], ...stat, ...out.flatMap(([, p]) => p.blocks)] });
}
export const card = (p, c, f, back) => { pdf.setPdfContext(cfg(S), me?.no || ''); return pdf.card(p, c, f, back); };
