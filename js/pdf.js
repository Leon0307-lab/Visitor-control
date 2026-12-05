import { PDFDocument, StandardFonts, rgb } from 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
import QR from 'https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm';
import JsBarcode from 'https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/+esm';
import { de, now } from './core.js';

const mm = v => v * 72 / 25.4, navy = rgb(.06, .14, .25), grey = rgb(.4, .4, .45);
const clean = s => String(s ?? '').replace(/\s+/g, ' ').replace(/[^\x20-\x7E\xA0-\xFF–—„“‚‘’”•…€]/g, '?');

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
function save(bytes, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })); a.download = name + '.pdf'; a.click();
}
// blocks: ['h',Text] | ['t',Label,Wert] | ['p',Text] | ['img',Bildunterschrift,DataURL]
export async function letter({ title, no, staff, org = 'VISITOR CONTROL', blocks }) {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const qr = await doc.embedPng(await QR.toDataURL(no, { margin: 0 })), stamp = de(now()); let page, y;
  const text = (s, x, top, size = 10, f = font, color = rgb(0, 0, 0)) => page.drawText(clean(s), { x: mm(x), y: mm(297 - top), size, font: f, color });
  const add = () => {
    page = doc.addPage([mm(210), mm(297)]);
    // DIN 5008 Form B: Falzmarken 105 / 210 mm, Lochmarke 148,5 mm
    for (const [top, len] of [[105, 5], [210, 5], [148.5, 8]]) page.drawLine({ start: { x: mm(4), y: mm(297 - top) }, end: { x: mm(4 + len), y: mm(297 - top) }, thickness: .5, color: grey });
    text(org, 25, 15, 14, bold, navy); text(title, 25, 24, 12, bold); text(no, 25, 30, 10);
    page.drawImage(qr, { x: mm(170), y: mm(297 - 32), width: mm(20), height: mm(20) });
    page.drawLine({ start: { x: mm(25), y: mm(297 - 35) }, end: { x: mm(190), y: mm(297 - 35) }, thickness: .8, color: navy }); y = 44;
  };
  const need = h => { if (y + h > 275) add(); };
  add();
  for (const [type, a, b] of blocks) {
    if (type === 'h') { need(14); y += 3; text(a, 25, y, 11, bold, navy); y += 7; }
    else if (type === 'img') {
      if (!b) continue; need(38); text(a, 25, y, 8, font, grey);
      const i = await (b.startsWith('data:image/png') ? doc.embedPng(b) : doc.embedJpg(b)), k = Math.min(mm(80) / i.width, mm(28) / i.height);
      page.drawImage(i, { x: mm(25), y: mm(297 - y - 31), width: i.width * k, height: i.height * k }); y += 38;
    } else {
      const x = type === 't' ? 70 : 25, lines = wrap(type === 't' ? b || '–' : a, font, 10, mm(190 - x));
      lines.forEach((l, n) => { need(5); if (type === 't' && !n) text(a, 25, y, 10, bold); text(l, x, y); y += 5; }); y += 1;
    }
  }
  const pages = doc.getPages();
  pages.forEach((p, i) => { page = p; text(`${no} | ${stamp} | ${staff} | Vertraulich`, 25, 287, 8, font, grey); text(`Seite ${i + 1} von ${pages.length}`, 170, 287, 8, font, grey); });
  save(await doc.save(), no);
}
export async function card(p, c, format, org = 'VISITOR CONTROL') {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const size = { Scheckkarte: [85.6, 54], A6: [105, 148], A4: [210, 297] }[format].map(mm);
  const page = doc.addPage(size), ox = format === 'Scheckkarte' ? 0 : (size[0] - mm(85.6)) / 2, oy = format === 'Scheckkarte' ? 0 : size[1] - mm(74);
  const text = (s, x, y, sz, f = font, color = rgb(0, 0, 0)) => { let t = clean(s); while (f.widthOfTextAtSize(t, sz) > mm(82 - x) && t.length > 3) t = t.slice(0, -1); page.drawText(t, { x: ox + mm(x), y: oy + mm(y), size: sz, font: f, color }); };
  page.drawRectangle({ x: ox, y: oy, width: mm(85.6), height: mm(54), borderWidth: .5, borderColor: grey });
  page.drawRectangle({ x: ox, y: oy + mm(44), width: mm(85.6), height: mm(10), color: navy });
  text(org, 4, 47.5, 10, bold, rgb(1, 1, 1));
  if (p.photo) { const i = await doc.embedJpg(p.photo), k = Math.min(mm(20) / i.width, mm(25) / i.height); page.drawImage(i, { x: ox + mm(4), y: oy + mm(16), width: i.width * k, height: i.height * k }); }
  text(p.first + ' ' + p.last, 27, 38, 10, bold); text('ID ' + p.id, 27, 32, 7); text(c.id, 27, 28, 7); text(`Gültig ${de(c.from)} – ${de(c.to)}`, 27, 24, 7);
  const url = new URL('../mobil/', location.href); url.search = new URLSearchParams({ c: c.id, t: c.token });
  const qr = await doc.embedPng(await QR.toDataURL(url.href, { margin: 0, width: 400 }));
  page.drawImage(qr, { x: ox + mm(63), y: oy + mm(3), width: mm(19), height: mm(19) });
  const cv = document.createElement('canvas'); JsBarcode(cv, c.id, { format: 'CODE128', displayValue: false, margin: 10, height: 60, width: 3 });
  page.drawImage(await doc.embedPng(cv.toDataURL('image/png')), { x: ox + mm(2), y: oy + mm(3), width: mm(58), height: mm(10) });
  save(await doc.save(), c.id);
}
