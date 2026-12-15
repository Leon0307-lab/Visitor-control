// Allgemeine Oberflächen-Bausteine (ohne Firebase)
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const today = () => new Date().toLocaleDateString('sv-SE');
export const now = () => new Date().toISOString();
export const localDay = v => new Date(v).toLocaleDateString('sv-SE');
export const de = v => !v ? '–' : v.length > 10 ? new Date(v).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : v.split('-').reverse().join('.');
export const time = v => v ? new Date(v).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '–';
export const money = n => (+n || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
export const addDays = (d, n) => localDay(new Date(new Date((d || today()) + 'T12:00:00').getTime() + n * 864e5));
export const daysUntil = d => Math.round((new Date(d + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5);
export const dur = (a, b) => { const m = Math.max(0, Math.round((new Date(b || Date.now()) - new Date(a)) / 6e4)); return m < 60 ? m + ' Min.' : Math.floor(m / 60) + ' Std. ' + String(m % 60).padStart(2, '0') + ' Min.'; };
export const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

const P = {
  home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z', users: 'M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M21 21v-2a4 4 0 0 0-3-3.9 M16 3.1a4 4 0 0 1 0 7.8',
  card: 'M3 5h18v14H3z M7 10h4 M7 14h3 M16 11a2 2 0 1 0 0-.01', ban: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M5 5l14 14', alert: 'M12 3L2 20h20L12 3z M12 10v4 M12 17h.01',
  msg: 'M4 4h16v12H8l-4 4z', list: 'M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01', file: 'M6 2h9l5 5v15H6z M14 2v6h6 M9 13h6 M9 17h6', shield: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z',
  settings: 'M4 6h10 M18 6h2 M4 12h4 M12 12h8 M4 18h12 M20 18h0 M14 4v4 M8 10v4 M16 16v4', key: 'M14 10a4 4 0 1 0-3.5 4L21 14v4h-3v3h-3v-3h-2.5 M7 10h.01',
  scan: 'M4 8V5a1 1 0 0 1 1-1h3 M16 4h3a1 1 0 0 1 1 1v3 M20 16v3a1 1 0 0 1-1 1h-3 M8 20H5a1 1 0 0 1-1-1v-3 M4 12h16', search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.3-4.3',
  plus: 'M12 5v14 M5 12h14', out: 'M9 21H5V3h4 M16 17l5-5-5-5 M21 12H9', moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z', door: 'M15 3h4v18h-4 M10 17l5-5-5-5 M15 12H3',
  chart: 'M4 20V10 M10 20V4 M16 20v-8 M22 20H2', euro: 'M18 7a6 6 0 1 0 0 10 M4 10h10 M4 14h10', x: 'M6 6l12 12 M18 6L6 18', menu: 'M4 6h16 M4 12h16 M4 18h16',
  check: 'M5 12l5 5 9-10', clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 7v5l3 2', print: 'M7 9V3h10v6 M7 17H4v-7h16v7h-3 M7 14h10v7H7z', download: 'M12 3v12 M7 10l5 5 5-5 M4 21h16',
  edit: 'M4 20h4L19 9l-4-4L4 16z', back: 'M15 5l-7 7 7 7', flash: 'M13 2L4 14h7l-1 8 9-12h-7z', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  wifi: 'M2 9a15 15 0 0 1 20 0 M5.5 12.5a10 10 0 0 1 13 0 M9 16a5 5 0 0 1 6 0 M12 19.5h.01', more: 'M5 12h.01 M12 12h.01 M19 12h.01', trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 14h10l1-14'
};
export const icon = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(P[n] || '').split(' M').map((d, i) => `<path d="${i ? 'M' : ''}${d}"/>`).join('')}</svg>`;
export const badge = (kind, text) => `<span class="badge ${kind}">${esc(text)}</span>`;
export const statusBadge = ([c, l]) => badge({ green: 'ok', red: 'bad', orange: 'warn', gray: 'mute' }[c], l);

export function toast(msg, type = 'info') {
  let box = $('#toasts'); if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); document.body.append(box); }
  const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg; box.append(t); setTimeout(() => t.remove(), type === 'error' ? 7000 : 3500);
}
export function modal(title, html, { wide = false } = {}) {
  const d = document.createElement('dialog'); d.className = 'modal' + (wide ? ' wide' : '');
  d.innerHTML = `<header><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-x aria-label="Schließen">${icon('x')}</button></header><div class="mbody">${html}</div>`;
  document.body.append(d); d.showModal(); d.addEventListener('close', () => d.remove()); d.querySelector('[data-x]').onclick = () => d.close(); return d;
}
export const ask = (text, { ok = 'Bestätigen', danger = false } = {}) => new Promise(res => {
  const d = modal('Bitte bestätigen', `<p>${esc(text)}</p><div class="actions"><button class="btn ${danger ? 'danger' : ''}" data-ok>${esc(ok)}</button><button class="btn ghost" data-no>Abbrechen</button></div>`); let r = false;
  d.querySelector('[data-ok]').onclick = () => { r = true; d.close(); }; d.querySelector('[data-no]').onclick = () => d.close(); d.addEventListener('close', () => res(r));
});

export function sigPad(canvas) {
  canvas.width = 700; canvas.height = 240; const c = canvas.getContext('2d'); c.lineWidth = 3.2; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#111'; let down = false, used = 0;
  const pos = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * 700 / r.width, (e.clientY - r.top) * 240 / r.height]; };
  canvas.onpointerdown = e => { down = true; canvas.setPointerCapture(e.pointerId); c.beginPath(); c.moveTo(...pos(e)); c.lineTo(...pos(e)); c.stroke(); used++; e.preventDefault(); };
  canvas.onpointermove = e => { if (down) { c.lineTo(...pos(e)); c.stroke(); used++; } };
  canvas.onpointerup = canvas.onpointercancel = () => down = false;
  return { data: () => used > 5 ? canvas.toDataURL('image/png') : null, clear: () => { c.clearRect(0, 0, 700, 240); used = 0; } };
}
export async function shrink(file, max = 480, q = .8) {
  const img = await createImageBitmap(file), k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL(file.type === 'image/png' && max < 300 ? 'image/png' : 'image/jpeg', q);
}

/* Formular-Dialog.
   Feld: {n, l, t: text|area|date|datetime|number|select|password|sig|file|info, o: Optionen [wert, text, gruppe?], v, req, show:(werte)=>bool,
          on:(werte, api)=>void, h: Hinweistext, max, multiple, imgMax} */
export function form(title, fields, onSave, o = {}) {
  const { okText = 'Speichern', wide = false, init } = o;
  const d = modal(title, '<form novalidate></form>', { wide }), f = d.querySelector('form');
  const input = x => {
    const v = esc(x.v ?? ''), a = `name="${x.n}" id="f_${x.n}"`;
    if (x.t === 'info') return `<div class="info" data-info="${x.n}">${x.html || ''}</div>`;
    if (x.t === 'select') { let g = '', out = ''; for (const op of x.o) { const [val, txt, grp] = Array.isArray(op) ? op : [op, op]; if (grp && grp !== g) { if (g) out += '</optgroup>'; out += `<optgroup label="${esc(grp)}">`; g = grp; } out += `<option value="${esc(val)}" ${String(val) === String(x.v ?? '') ? 'selected' : ''}>${esc(txt)}</option>`; } return `<select ${a}>${out}${g ? '</optgroup>' : ''}</select>`; }
    if (x.t === 'area') return `<textarea ${a} rows="3" ${x.ph ? `placeholder="${esc(x.ph)}"` : ''}>${v}</textarea>`;
    if (x.t === 'sig') return `<canvas class="sig" data-sig="${x.n}"></canvas><button type="button" class="btn ghost sm" data-clear="${x.n}">Feld leeren</button>`;
    if (x.t === 'file') return `<input ${a} type="file" accept="image/*" ${x.multiple ? 'multiple' : ''}>`;
    const type = { datetime: 'datetime-local' }[x.t] || x.t || 'text';
    return `<input ${a} type="${type}" value="${v}" ${x.ph ? `placeholder="${esc(x.ph)}"` : ''} ${x.max ? `maxlength="${x.max}"` : ''} ${x.t === 'number' ? 'step="0.01" inputmode="decimal"' : ''} autocomplete="off">`;
  };
  f.innerHTML = fields.map(x => `<div class="fld" data-f="${x.n}">${x.l ? `<label for="f_${x.n}">${esc(x.l)}${x.req ? ' <b>*</b>' : ''}</label>` : ''}${input(x)}${x.h ? `<small>${esc(x.h)}</small>` : ''}</div>`).join('')
    + `<p class="err" role="alert"></p><div class="actions"><button type="submit" class="btn" data-ok>${esc(okText)}</button><button type="button" class="btn ghost" data-cancel>Abbrechen</button></div>`;
  const pads = {}; $$('[data-sig]', f).forEach(c => pads[c.dataset.sig] = sigPad(c));
  $$('[data-clear]', f).forEach(b => b.onclick = () => pads[b.dataset.clear].clear());
  f.querySelector('[data-cancel]').onclick = () => d.close();
  const el = n => f.querySelector(`[name="${n}"]`), wrap = n => f.querySelector(`[data-f="${n}"]`);
  const vals = () => { const v = {}; for (const x of fields) { if (['info', 'sig', 'file'].includes(x.t)) continue; const e = el(x.n); v[x.n] = x.t === 'number' ? (e.value === '' ? '' : +e.value) : e.value.trim(); } return v; };
  const api = { get: n => vals()[n], set: (n, val) => { const e = el(n); if (e) e.value = val ?? ''; refresh(); }, html: (n, h) => { const e = f.querySelector(`[data-info="${n}"]`); if (e) e.innerHTML = h; }, show: (n, on) => { wrap(n).hidden = !on; } };
  const refresh = () => { const v = vals(); for (const x of fields) if (x.show) wrap(x.n).hidden = !x.show(v); };
  f.addEventListener('input', e => { const x = fields.find(z => z.n === e.target.name); refresh(); x?.on?.(vals(), api); });
  f.addEventListener('change', e => { const x = fields.find(z => z.n === e.target.name); refresh(); x?.on?.(vals(), api); });
  init?.(vals(), api); refresh();
  f.onsubmit = async e => {
    e.preventDefault(); const ok = f.querySelector('[data-ok]'), err = f.querySelector('.err'), label = ok.textContent; ok.disabled = true; ok.textContent = 'Wird verarbeitet …'; err.textContent = '';
    try {
      const v = vals();
      for (const x of fields) {
        if (x.t === 'info' || wrap(x.n).hidden) { if (wrap(x.n)?.hidden) delete v[x.n]; continue; }
        if (x.t === 'sig') v[x.n] = pads[x.n].data();
        if (x.t === 'file') { const fl = [...el(x.n).files]; const imgs = await Promise.all(fl.slice(0, x.max || 5).map(z => shrink(z, x.imgMax || 480))); v[x.n] = x.multiple ? imgs : imgs[0] || null; }
        const empty = v[x.n] == null || v[x.n] === '' || (Array.isArray(v[x.n]) && !v[x.n].length);
        if (x.req && empty) throw Error('Bitte ausfüllen: ' + x.l);
      }
      await onSave(v, api); d.close();
    } catch (er) { err.textContent = er.message || String(er); ok.disabled = false; ok.textContent = label; }
  };
  setTimeout(() => f.querySelector('input:not([type=hidden]),select,textarea')?.focus(), 50);
  return d;
}
export function csv(name, head, rows) {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"', text = '﻿' + [head, ...rows].map(r => r.map(q).join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); a.download = name + '.csv'; a.click();
}
export function barChart(labels, series, h = 170) {
  const max = Math.max(1, ...series.flatMap(s => s.values)), w = 560, bw = (w - 30) / labels.length, g = series.length;
  const bars = labels.map((l, i) => series.map((s, j) => { const v = s.values[i], bh = Math.round((h - 34) * v / max); const x = 30 + i * bw + (bw / g) * j + 2; return `<rect x="${x}" y="${h - 22 - bh}" width="${Math.max(3, bw / g - 4)}" height="${bh}" rx="2" fill="${s.color}"><title>${esc(l)}: ${v} ${esc(s.name)}</title></rect>`; }).join('') + (i % 2 === 0 || labels.length < 9 ? `<text x="${30 + i * bw + bw / 2}" y="${h - 6}" text-anchor="middle" class="ax">${esc(l)}</text>` : '')).join('');
  return `<svg viewBox="0 0 ${w} ${h}" class="chart" role="img"><text x="0" y="12" class="ax">${max}</text><line x1="26" x2="${w}" y1="${h - 22}" y2="${h - 22}" class="axl"/>${bars}</svg><div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>`;
}
export function hBars(items) {
  const max = Math.max(1, ...items.map(i => i[1]));
  return items.length ? items.map(([l, n]) => `<div class="hbar"><span>${esc(l)}</span><div><i style="width:${Math.max(4, 100 * n / max)}%"></i></div><b>${n}</b></div>`).join('') : '<p class="muted">Noch keine Daten.</p>';
}
