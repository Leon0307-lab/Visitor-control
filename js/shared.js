// Dialoge, die Verwaltung und Diensthandy gemeinsam nutzen
import { esc, de, time, money, today, now, addDays, dur, form, ask, toast, badge, cfg, lines, me, canManage, nextNo, create, update, confirmFields, confirmPin, personStats, activeSusp, F } from './core.js';
import * as docs from './docs.js';

export const MEASURES = ['Keine Maßnahme', 'Mündliche Verwarnung', 'Schriftliche Verwarnung', 'Zahlungsaufforderung'];
export const guessMeasure = t => { t = String(t || '').toLowerCase(); return /zahl|geld|bu(ß|ss)|vertragsstrafe|entgelt/.test(t) ? 'Zahlungsaufforderung' : /schriftl/.test(t) ? 'Schriftliche Verwarnung' : /mündl|muendl/.test(t) ? 'Mündliche Verwarnung' : /keine/.test(t) ? 'Keine Maßnahme' : ''; };
const localInput = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

export function violationDialog(S, person, card, done) {
  const cat = (S.catalog || []).filter(c => c.active).sort((a, b) => a.id.localeCompare(b.id));
  if (!cat.length) return toast('Es ist noch kein aktiver Verstoß im Maßnahmenkatalog hinterlegt (Verwaltung → Maßnahmenkatalog).', 'error');
  const st = personStats(S, person.id), entry = id => cat.find(c => c.id === id);
  const history = `<b>Vorgeschichte:</b> ${st.total} Verstöße gesamt, ${st.year} in den letzten 12 Monaten${st.open ? `, offene Forderungen ${money(st.open)}` : ''}.` + (st.year >= 3 ? ' ' + badge('bad', 'Wiederholungsfall') : '');
  const detail = c => `<div><b>${esc(c.id)} · ${esc(c.title)}</b>${c.severity ? ' ' + badge(c.severity === 'schwer' ? 'bad' : c.severity === 'mittel' ? 'warn' : 'mute', c.severity) : ''}</div>`
    + (c.desc ? `<div style="margin-top:6px"><span class="muted">Beschreibung:</span> ${esc(c.desc)}</div>` : '') + `<div><span class="muted">Vorgesehene Maßnahme:</span> ${esc(c.measure || 'nicht festgelegt')}</div>`
    + (+c.amount > 0 ? `<div><span class="muted">Betrag laut Katalog:</span> <b>${money(c.amount)}</b></div>` : '') + (c.basis ? `<div><span class="muted">Rechtsgrundlage:</span> ${esc(c.basis)}</div>` : '');
  const apply = (c, api) => { api.html('detail', detail(c)); const m = guessMeasure(c.measure); if (m) api.set('measure', m); api.set('amount', +c.amount > 0 ? +c.amount : ''); api.set('basis', c.basis || ''); };
  form(`Verstoß erfassen: ${person.first} ${person.last}`, [
    { t: 'info', n: 'hist', html: history },
    { n: 'code', l: 'Verstoßart (Maßnahmenkatalog)', t: 'select', o: cat.map(c => [c.id, `${c.id} – ${c.title}`, c.category || 'Allgemein']), req: 1, on: (v, api) => apply(entry(v.code), api) },
    { t: 'info', n: 'detail', html: '' },
    { n: 'text', l: 'Sachverhalt (sachlich und nachvollziehbar)', t: 'area', req: 1 }, { n: 'occurredAt', l: 'Tatzeit', t: 'datetime', v: localInput(), req: 1 }, { n: 'place', l: 'Ort / Bereich', v: S._lastPlace || '' }, { n: 'witness', l: 'Zeugen (optional)' },
    { n: 'photos', l: 'Beweisfotos (optional, max. 2)', t: 'file', multiple: true, max: 2, imgMax: 640 },
    { n: 'measure', l: 'Maßnahme', t: 'select', o: MEASURES, req: 1 },
    { n: 'amount', l: 'Betrag in € (änderbar)', t: 'number', show: v => v.measure === 'Zahlungsaufforderung', h: 'Vorbelegt aus dem Katalog. Abweichungen werden dokumentiert.' },
    { n: 'amountReason', l: 'Begründung der Abweichung vom Katalogbetrag', t: 'area', show: v => v.measure === 'Zahlungsaufforderung' && +v.amount !== +(entry(v.code)?.amount || 0) },
    { n: 'basis', l: 'Rechtsgrundlage / Vereinbarung', show: v => v.measure === 'Zahlungsaufforderung', h: 'Pflichtangabe: Eine Forderung braucht eine wirksame vertragliche oder gesetzliche Grundlage.' },
    { n: 'signed', l: 'Unterschrift der betroffenen Person', t: 'select', o: [['Geleistet', 'Unterschrift geleistet'], ['Verweigert', 'Unterschrift verweigert']] },
    { n: 'personSig', l: 'Unterschrift der betroffenen Person', t: 'sig', show: v => v.signed === 'Geleistet' },
    { n: 'refusal', l: 'Begründung der Verweigerung (optional)', show: v => v.signed === 'Verweigert' }, ...confirmFields()
  ], async v => {
    const c = entry(v.code), pay = v.measure === 'Zahlungsaufforderung';
    if (v.signed === 'Geleistet' && !v.personSig) throw Error('Unterschrift der Person fehlt. Bitte unterschreiben lassen oder „verweigert“ wählen.');
    if (pay) { if (!(+v.amount > 0)) throw Error('Bitte einen Betrag größer 0 angeben.'); if (!v.basis) throw Error('Rechtsgrundlage ist bei einer Zahlungsaufforderung Pflicht.'); if (+v.amount !== +(c.amount || 0) && !v.amountReason) throw Error('Bitte die Abweichung vom Katalogbetrag begründen.'); }
    if (JSON.stringify(v).length > 880000) throw Error('Die Fotos sind zu groß. Bitte weniger oder kleinere Fotos verwenden.');
    const sign = await confirmPin(v); if (v.signed === 'Verweigert') v.personSig = null;
    S._lastPlace = v.place; const no = await nextNo('VS'), { photos, ...rest } = v;
    const o = await create('violations', no, { ...rest, photos: photos || [], ...sign, occurredAt: new Date(v.occurredAt).toISOString(), title: c.title, category: c.category || '', personId: person.id, cardNo: card?.id || '', amountCatalog: +c.amount || 0,
      amount: pay ? +v.amount : 0, amountReason: v.amountReason || '', basis: v.basis || '', warningNo: v.measure.includes('Verwarnung') ? await nextNo('VW') : '', paymentNo: pay ? await nextNo('ZA') : '' });
    if (pay) await create('payments', no, { personId: person.id, status: 'Offen' });
    toast(`Verstoß ${no} wurde gespeichert.`, 'ok'); done?.(o);
  }, { okText: 'Verbindlich bestätigen', wide: true, init: (v, api) => apply(cat[0], api) });
}

export function blockDialog(S, personId, done) {
  const mgr = canManage(), p = docs.person(personId), reasons = lines(cfg(S).reasons);
  form('Zutrittssperre: ' + docs.pname(personId), [
    { n: 'type', l: 'Art der Sperre', t: 'select', o: mgr ? ['Dauerhaft', 'Temporär', 'Vorläufige Prüfung'] : ['Vorläufige Prüfung'], h: mgr ? '' : 'Der Kontrolldienst kann nur eine vorläufige Sperre zur Prüfung melden.' },
    { n: 'reason', l: 'Sperrgrund', t: 'select', o: reasons }, { n: 'note', l: 'Begründung / Sachverhalt', t: 'area', req: 1 },
    { n: 'from', l: 'Beginn', t: 'date', v: today(), req: 1 }, { n: 'until', l: 'Ende', t: 'date', v: addDays(today(), 3), show: v => v.type !== 'Dauerhaft', h: 'Bei „Temporär“ und „Vorläufige Prüfung“ erforderlich.' }, ...confirmFields()
  ], async v => {
    if (v.type !== 'Dauerhaft' && !v.until) throw Error('Bitte ein Enddatum angeben.'); if (v.until && v.until < v.from) throw Error('Das Ende liegt vor dem Beginn.'); if (v.type === 'Dauerhaft') v.until = '';
    const sign = await confirmPin(v), s = await create('suspensions', await nextNo('SP'), { ...v, ...sign, personId, liftedAt: null });
    toast(`Sperre ${s.id} wurde angelegt.`, 'ok'); done?.(s);
  }, { okText: 'Sperre verbindlich anlegen' });
}

export function checkInDialog(S, person, card, status, done) {
  const open = (S.visits || []).find(v => v.personId === person.id && !v.outAt);
  if (open) return toast('Diese Person ist bereits eingecheckt (' + open.id + ').', 'error');
  if (status[0] === 'red') return toast('Einlass nicht möglich: Ausweis ist ' + status[1].toLowerCase() + '.', 'error');
  form(`Besuch erfassen: ${person.first} ${person.last}`, [
    ...(status[0] !== 'green' ? [{ t: 'info', n: 'w', html: badge('warn', status[1]) + ' Bitte vor dem Einlass klären.' }] : []),
    { n: 'purpose', l: 'Besuchszweck', t: 'select', o: lines(cfg(S).purposes), req: 1 }, { n: 'host', l: 'Ansprechpartner / besuchte Person' }, { n: 'area', l: 'Bereich', t: 'select', o: lines(cfg(S).areas) }, { n: 'note', l: 'Bemerkung (optional)' }
  ], async v => { const o = await create('visits', await nextNo('BS'), { ...v, personId: person.id, cardNo: card?.id || '', outAt: null }); toast(`Besuch ${o.id} erfasst.`, 'ok'); done?.(o); }, { okText: 'Einchecken' });
}
export async function checkOut(v, done) {
  if (!(await ask(`${docs.pname(v.personId)} jetzt austragen?`, { ok: 'Austragen' }))) return;
  await update('visits', v.id, { outAt: now(), outBy: me.no }); toast('Besucher wurde ausgetragen (' + dur(v.createdAt) + ').', 'ok'); done?.();
}
