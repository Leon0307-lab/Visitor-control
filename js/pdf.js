// PDF-Erzeugung (DIN A4, DIN-5008-Marken) und Ausweiskarten
import { PDFDocument, StandardFonts, rgb } from 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
import JsBarcode from 'https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/+esm';
import { de, now } from './ui.js';
import { DEFAULT_LOGO } from './logo.js';

let org = { name: 'VISITOR CONTROL', address: '', contact: '', logo: '' }, staff = '';
export const setPdfContext = (o, s) => { org = { ...org, ...o, logo: (o && o.logo) || DEFAULT_LOGO }; staff = s; };
const barcode = (v, h = 60) => { const c = document.createElement('canvas'); JsBarcode(c, v, { format: 'CODE128', displayValue: false, margin: 8, height: h, width: 3 }); return c.toDataURL('image/png'); };
const mm = v => v * 72 / 25.4, navy = rgb(.07, .19, .35), grey = rgb(.4, .42, .47), light = rgb(.93, .94, .96);
const clean = s => String(s ?? '').replace(/\s+/g, ' ').replace(/[^\x20-\x7E\xA0-\xFF–—„“‚‘’”•…€]/g, '?');
const img = (doc, d) => d.startsWith('data:image/png') ? doc.embedPng(d) : doc.embedJpg(d);

function wrap(text, font, size, width) {
  const out = []; let line = '';
  for (let word of clean(text).split(' ')) {
    while (font.widthOfTextAtSize(word, size) > width) {
      let i = word.length - 1; while (i > 1 && font.widthOfTextAtSize(word.slice(0, i), size) > width) i--;
      if (line) { out.push(line); line = ''; } out.push(word.slice(0, i)); word = word.slice(i);
    }
    const t = line ? line + ' ' + word : word;
    if (font.widthOfTextAtSize(t, size) > width) { out.push(line); line = word; } else line = t;
  }
  out.push(line); return out;
}
function save(bytes, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })); a.download = name + '.pdf'; a.click(); }

/* blocks: ['h',Text] | ['t',Label,Wert] | ['p',Text] | ['img',Beschriftung,DataURL] | ['imgs',Beschriftung,[DataURL]] | ['tbl',[Kopf],[[Zeile]],[Breiten mm]] | ['sp'] */
export async function letter({ title, no, blocks, sub = '' }) {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const bar = await doc.embedPng(barcode(no, 50)), stamp = de(now()); let page, y;
  const logo = org.logo ? await img(doc, org.logo).catch(() => null) : null;
  const text = (s, x, top, size = 10, f = font, color = rgb(0, 0, 0)) => page.drawText(clean(s), { x: mm(x), y: mm(297 - top), size, font: f, color });
  const add = () => {
    page = doc.addPage([mm(210), mm(297)]);
    for (const [top, len] of [[105, 5], [210, 5], [148.5, 8]]) page.drawLine({ start: { x: mm(4), y: mm(297 - top) }, end: { x: mm(4 + len), y: mm(297 - top) }, thickness: .5, color: grey });
    let x = 25; if (logo) { const k = Math.min(mm(19) / logo.height, mm(30) / logo.width); page.drawImage(logo, { x: mm(25), y: mm(297 - 30), width: logo.width * k, height: logo.height * k }); x = 25 + logo.width * k * 25.4 / 72 + 4; }
    text(org.name, x, 16, 14, bold, navy); if (org.address) text(org.address.replace(/\n/g, ', '), x, 21, 8, font, grey); if (org.contact) text(org.contact.replace(/\n/g, ' | '), x, 25, 8, font, grey);
    page.drawRectangle({ x: mm(25), y: mm(297 - 41), width: mm(165), height: mm(9), color: light });
    text(title, 27, 38.5, 12, bold, navy); text(no, 125, 38.5, 10, bold, navy);
    page.drawImage(bar, { x: mm(150), y: mm(297 - 27), width: mm(40), height: mm(11) }); text(no, 150 + 20 - (no.length * 1.05), 31, 7, font, grey); y = 50;
    if (sub) { text(sub, 25, y, 9, font, grey); y += 7; }
  };
  const need = h => { if (y + h > 272) add(); };
  add();
  for (const [type, a, b, c] of blocks) {
    if (type === 'h') { need(16); y += 4; text(a, 25, y, 11, bold, navy); page.drawLine({ start: { x: mm(25), y: mm(297 - y - 1.5) }, end: { x: mm(190), y: mm(297 - y - 1.5) }, thickness: .4, color: grey }); y += 7; }
    else if (type === 'sp') y += 4;
    else if (type === 'img' || type === 'imgs') {
      const list = (type === 'img' ? [b] : b || []).filter(Boolean); if (!list.length) continue; need(40); text(a, 25, y, 8, font, grey); let x = mm(25);
      for (const d of list) { const i = await img(doc, d), k = Math.min(mm(70) / i.width, mm(30) / i.height); if (x + i.width * k > mm(190)) break; page.drawImage(i, { x, y: mm(297 - y - 32), width: i.width * k, height: i.height * k }); x += i.width * k + mm(5); }
      y += 38;
    } else if (type === 'tbl') {
      const head = a, rows = b, w = c || head.map(() => 165 / head.length), xs = w.reduce((r, v, i) => [...r, r[i] + v], [25]);
      const row = (cells, f, shade) => { const ls = cells.map((t, i) => wrap(t, f, 8, mm(w[i] - 2))), n = Math.max(...ls.map(l => l.length)); need(n * 3.8 + 3); if (shade) page.drawRectangle({ x: mm(25), y: mm(297 - y - n * 3.8 - .5), width: mm(165), height: mm(n * 3.8 + 1.5), color: light });
        ls.forEach((l, i) => l.forEach((t, k) => text(t, xs[i] + 1, y + 3 + k * 3.8, 8, f))); y += n * 3.8 + 2; };
      row(head, bold, true); rows.forEach((r, i) => row(r.map(x => String(x ?? '')), font, false)); if (!rows.length) { text('Keine Einträge im gewählten Zeitraum.', 26, y + 3, 8, font, grey); y += 6; } y += 2;
    } else {
      const x = type === 't' ? 72 : 25, lines = wrap(type === 't' ? b || '–' : a, font, 10, mm(190 - x));
      lines.forEach((l, n) => { need(5.2); if (type === 't' && !n) text(a, 25, y, 10, bold); text(l, x, y); y += 5; }); y += 1;
    }
  }
  const pages = doc.getPages();
  pages.forEach((p, i) => { page = p; page.drawLine({ start: { x: mm(25), y: mm(297 - 284) }, end: { x: mm(190), y: mm(297 - 284) }, thickness: .3, color: grey }); text(`${no}  |  Erstellt ${stamp}  |  Mitarbeiter ${staff}  |  Vertraulich`, 25, 288, 7.5, font, grey); text(`Seite ${i + 1} von ${pages.length}`, 170, 288, 7.5, font, grey); });
  save(await doc.save(), no);
}

export async function card(p, c, format = 'Scheckkarte', back = true) {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const dims = { Scheckkarte: [85.6, 54], A6: [105, 148], A4: [210, 297] }[format], single = format === 'Scheckkarte', W = mm(85.6), H = mm(54);
  const logo = org.logo ? await img(doc, org.logo).catch(() => null) : null, bc = await doc.embedPng(barcode(c.id, 70));
  const pages = single ? [doc.addPage(dims.map(mm)), ...(back ? [doc.addPage(dims.map(mm))] : [])] : [doc.addPage(dims.map(mm))];
  const origin = i => single ? [0, 0] : [(mm(dims[0]) - W) / 2, mm(dims[1]) - mm(14) - H - (i ? H + mm(8) : 0)];
  const put = (page, i, s, x, y, sz, f = font, color = rgb(0, 0, 0), max = 83) => { const [ox, oy] = origin(i); let t = clean(s); while (f.widthOfTextAtSize(t, sz) > mm(max - x) && t.length > 3) t = t.slice(0, -1); page.drawText(t, { x: ox + mm(x), y: oy + mm(y), size: sz, font: f, color }); };
  const frame = (page, i) => { const [ox, oy] = origin(i); page.drawRectangle({ x: ox, y: oy, width: W, height: H, color: rgb(1, 1, 1), borderWidth: .6, borderColor: grey }); return [ox, oy]; };
  const header = (page, i, label) => { const [ox, oy] = origin(i); let lx = 4; if (logo) { const k = Math.min(mm(11) / logo.height, mm(24) / logo.width); page.drawImage(logo, { x: ox + mm(2.5), y: oy + mm(41.5), width: logo.width * k, height: logo.height * k }); lx = 4 + logo.width * k * 25.4 / 72; }
    put(page, i, org.name, lx + 1, 48, 8.5, bold, navy, 62); put(page, i, label, lx + 1, 44.3, 6, bold, grey, 70); page.drawRectangle({ x: ox, y: oy + mm(40.2), width: W, height: mm(1.1), color: navy }); };
  { const page = pages[0], [ox, oy] = frame(page, 0); header(page, 0, 'BESUCHERAUSWEIS');
    page.drawRectangle({ x: ox + mm(4), y: oy + mm(14.5), width: mm(21), height: mm(23.5), color: light });
    if (p.photo) { const i = await img(doc, p.photo), k = Math.min(mm(21) / i.width, mm(23.5) / i.height); page.drawImage(i, { x: ox + mm(4), y: oy + mm(14.5), width: i.width * k, height: i.height * k }); }
    put(page, 0, p.first + ' ' + p.last, 28, 34, 11, bold); put(page, 0, [p.category, p.company].filter(Boolean).join(' · '), 28, 29.8, 7, font, grey);
    put(page, 0, 'Personen-ID  ' + p.id, 28, 24.5, 7.5); put(page, 0, 'Ausweis-Nr.  ' + c.id, 28, 20.7, 7.5, bold); put(page, 0, `Gültig  ${de(c.from)} – ${de(c.to)}`, 28, 16.9, 7.5);
    page.drawImage(bc, { x: ox + mm(5), y: oy + mm(2), width: mm(75.6), height: mm(10) }); }
  if (back) { const page = single ? pages[1] : pages[0], [ox, oy] = frame(page, 1); header(page, 1, 'RÜCKSEITE');
    const info = [...(org.address ? org.address.split('\n') : []), ...(org.contact ? org.contact.split('\n') : [])]; info.slice(0, 4).forEach((l, k) => put(page, 1, l, 4, 34 - k * 4, 7));
    ['Der Ausweis bleibt Eigentum des Ausstellers und ist nicht übertragbar.', 'Er ist auf Verlangen vorzuzeigen.', 'Verlust bitte sofort melden. Fundstücke bitte zurücksenden.'].forEach((l, k) => put(page, 1, l, 4, 19 - k * 3.6, 6.2, font, grey, 84));
    page.drawImage(bc, { x: ox + mm(5), y: oy + mm(1.5), width: mm(52), height: mm(7) }); put(page, 1, c.id, 59, 3.5, 6, bold, rgb(0, 0, 0), 85); }
  save(await doc.save(), c.id);
}
