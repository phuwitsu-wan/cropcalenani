import { stageAt, waterCurve, nutrientCurves } from './model.js';
import { ruleLevels } from './risk.js';

export const W = 1600;
const X0 = 292, X1 = 1560;
const TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const STAGE_COL = ['#bfe8c9', '#d9efae', '#f7eaa0', '#fbd79a', '#f7b9a0', '#e3c9ea', '#c5d9f0', '#c9ece9', '#f0d9c0', '#d6e6b8', '#f5e3a8', '#ecc8c8', '#cfe3d0'];
const LV_COL = ['', '#f6d365', '#f59e0b', '#dc2626'];
const FONT = "'Noto Sans Thai', 'Noto Sans', sans-serif";

export function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
export function addDays(s, n) { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export function thaiDate(s) { return +s.slice(8, 10) + ' ' + TH_M[+s.slice(5, 7) - 1] + ' ' + (+s.slice(0, 4) + 543); }
function tw(s, fs) { let w = 0; for (const ch of String(s)) w += /[\u0E00-\u0E7F]/.test(ch) ? (/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(ch) ? 0 : 0.5) : 0.56; return w * fs; }
function fit(s, fs, maxW) {
  s = String(s);
  if (tw(s, fs) <= maxW) return s;
  while (s.length > 1 && tw(s + '…', fs) > maxW) s = s.slice(0, -1);
  return s + '…';
}
function txt(x, y, s, fs, fill, extra) { return '<text x="' + x + '" y="' + y + '" font-size="' + fs + '" fill="' + fill + '" ' + (extra || '') + '>' + esc(s) + '</text>'; }

// ลวดลายต้นพืชแต่ละระยะ (วาดแบบง่าย ใช้ทดแทนภาพจริงได้ภายหลัง)
function glyph(form, p, cx, by, size) {
  let g = '<ellipse cx="' + cx + '" cy="' + by + '" rx="' + (size * 0.42) + '" ry="5" fill="#a0642d"/>';
  const green = p > 0.85 && form === 'grass' ? '#d4a82a' : '#3aa655';
  const h = 14 + p * (size - 22);
  if (form === 'grass') {
    const n = 1 + Math.round(p * 5);
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * 7, lean = (i - (n - 1) / 2) * 5, hh = h * (0.7 + 0.3 * ((i * 37) % 10) / 10);
      g += '<path d="M' + (cx + o) + ' ' + by + ' Q' + (cx + o + lean * 0.2) + ' ' + (by - hh * 0.6) + ' ' + (cx + o + lean) + ' ' + (by - hh) + '" stroke="' + green + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
    }
    if (p > 0.55) g += '<ellipse cx="' + (cx + 4) + '" cy="' + (by - h - 3) + '" rx="3.5" ry="9" fill="#d9b13b" transform="rotate(12 ' + (cx + 4) + ' ' + (by - h) + ')"/>';
  } else if (form === 'bush') {
    g += '<path d="M' + cx + ' ' + by + ' L' + cx + ' ' + (by - h) + '" stroke="#5b8f3a" stroke-width="3" stroke-linecap="round"/>';
    const n = 1 + Math.round(p * 5);
    for (let i = 0; i < n; i++) {
      const yy = by - 6 - (h - 8) * (i + 1) / (n + 0.5), s = i % 2 ? 1 : -1;
      g += '<ellipse cx="' + (cx + s * 9) + '" cy="' + yy + '" rx="9" ry="4.5" fill="#3aa655" transform="rotate(' + (-s * 25) + ' ' + (cx + s * 9) + ' ' + yy + ')"/>';
    }
    if (p > 0.4 && p < 0.7) g += '<circle cx="' + (cx + 8) + '" cy="' + (by - h + 2) + '" r="3.5" fill="#fff" stroke="#e48fb5"/><circle cx="' + (cx - 8) + '" cy="' + (by - h * 0.6) + '" r="3.5" fill="#fff" stroke="#e48fb5"/>';
    if (p >= 0.7) g += '<ellipse cx="' + (cx + 9) + '" cy="' + (by - h * 0.55) + '" rx="3" ry="7" fill="#e5533d"/><ellipse cx="' + (cx - 9) + '" cy="' + (by - h * 0.8) + '" rx="3" ry="7" fill="#e5533d"/>';
  } else if (form === 'bulb') {
    const n = 2 + Math.round(p * 4);
    for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 5; g += '<path d="M' + (cx + o) + ' ' + by + ' Q' + (cx + o * 1.8) + ' ' + (by - h * 0.6) + ' ' + (cx + o * 2.4) + ' ' + (by - h) + '" stroke="#3aa655" stroke-width="3" fill="none" stroke-linecap="round"/>'; }
    g += '<ellipse cx="' + cx + '" cy="' + (by + 1) + '" rx="' + (4 + p * 11) + '" ry="' + (3 + p * 9) + '" fill="#fbf6ea" stroke="#d8cdb0"/>';
  } else if (form === 'head') {
    const r = 7 + p * 27;
    g += '<circle cx="' + cx + '" cy="' + (by - r + 2) + '" r="' + r + '" fill="#7cc576"/><circle cx="' + cx + '" cy="' + (by - r + 2) + '" r="' + (r * 0.62) + '" fill="#a5dc9c"/><circle cx="' + cx + '" cy="' + (by - r + 2) + '" r="' + (r * 0.3) + '" fill="#d4f0c8"/>';
  } else {
    const tr = 10 + p * 38;
    g += '<rect x="' + (cx - 3) + '" y="' + (by - tr) + '" width="6" height="' + tr + '" fill="#8a5a2b"/>';
    const r = 12 + p * 20;
    g += '<circle cx="' + cx + '" cy="' + (by - tr - r * 0.5) + '" r="' + r + '" fill="#3f9d57"/><circle cx="' + (cx - r * 0.6) + '" cy="' + (by - tr) + '" r="' + (r * 0.6) + '" fill="#4fb067"/>';
    if (p > 0.4 && p < 0.7) g += '<circle cx="' + (cx + 6) + '" cy="' + (by - tr - r * 0.7) + '" r="2.5" fill="#fff"/><circle cx="' + (cx - 8) + '" cy="' + (by - tr - r * 0.3) + '" r="2.5" fill="#fff"/>';
    if (p >= 0.7) g += '<circle cx="' + (cx + 8) + '" cy="' + (by - tr - r * 0.1) + '" r="6" fill="#b7c94a" stroke="#6f8a1f"/><circle cx="' + (cx - 9) + '" cy="' + (by - tr + 4) + '" r="6" fill="#b7c94a" stroke="#6f8a1f"/>';
  }
  return g;
}

function packLanes(items, gap) {
  const laneEnd = [];
  items.forEach(function (it) {
    let l = 0;
    while (laneEnd[l] !== undefined && laneEnd[l] + gap > it.x) l++;
    it.lane = l; laneEnd[l] = it.x + it.w;
  });
  return laneEnd.length;
}

export function render(model, opts) {
  opts = opts || {};
  const m = model, total = m.total;
  const X = function (d) { return X0 + (X1 - X0) * d / total; };
  const items = {};
  let body = '', labels = '', y = 0;
  const SH = Object.assign({ water: true, n: true, p: true, k: true, stage: true, glyph: true, fert: true, critical: true, pest: true, weather: true }, opts.show || {});
  const edit = !!opts.edit;
  const BASE = opts.base || '/';
  const mode = SH.water && (SH.n || SH.p || SH.k) ? 'both' : (SH.water ? 'water' : 'nutrient');
  const hitA = function (k, kind, i, s) { return 'data-k="' + k + '" data-kind="' + kind + '" data-i="' + i + '"' + (s !== undefined ? ' data-s="' + s + '"' : ''); };
  function handles(xa, xb, yy, hh, kind, i, sIdx) {
    if (!edit) return '';
    const a = hitA('', kind, i, sIdx).replace('data-k="" ', '');
    const w = Math.max(xb - xa, 8);
    return '<rect class="hm" ' + a + ' data-h="m" x="' + xa + '" y="' + yy + '" width="' + w + '" height="' + hh + '" fill="transparent"/>' +
      '<rect class="hl" ' + a + ' data-h="l" x="' + (xa - 2) + '" y="' + yy + '" width="9" height="' + hh + '" rx="3" fill="#0b3d40" opacity="0.55"/>' +
      '<rect class="hr" ' + a + ' data-h="r" x="' + (xa + w - 7) + '" y="' + yy + '" width="9" height="' + hh + '" rx="3" fill="#0b3d40" opacity="0.55"/>';
  }
  const startStr = m.start;
  const stageKeyAt = function (i) { return stageAt(m, i).key; };

  // ── ส่วนหัว ──
  const head = 118;
  y = head + 8;
  function rowLabel(yy, hh, text, color) {
    labels += '<rect x="22" y="' + yy + '" width="' + (X0 - 40) + '" height="' + hh + '" rx="10" fill="' + (color || '#2bb5b8') + '"/>' +
      '<text x="' + (22 + (X0 - 40) / 2) + '" y="' + (yy + hh / 2 + 7) + '" font-size="21" font-weight="700" fill="#fff" text-anchor="middle">' + esc(fit(text, 21, X0 - 48)) + '</text>';
  }

  // ── แถวเดือน ──
  const monY = y, monH = 54;
  rowLabel(monY, monH, 'เดือน');
  let cur = startStr, d0 = 0, mi = 0;
  while (d0 <= total) {
    const mo = +cur.slice(5, 7), yr = +cur.slice(0, 4);
    const dim = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
    const dayOfMonth = +cur.slice(8, 10);
    const len = Math.min(dim - dayOfMonth + 1, total - d0 + 1);
    const xa = X(d0), xb = X(Math.min(total, d0 + len));
    body += '<rect x="' + xa + '" y="' + monY + '" width="' + (xb - xa) + '" height="' + monH + '" fill="' + (mi % 2 ? '#e6f4f4' : '#d3ecec') + '" stroke="#fff"/>';
    const wide = xb - xa;
    if (wide > 40) body += txt((xa + xb) / 2, monY + 20, TH_M[mo - 1] + (wide > 80 ? ' ' + (yr + 543) : ''), 15, '#0f6b6e', 'text-anchor="middle" font-weight="700"');
    if (wide > 130 && len >= 28) {
      ['ต้น', 'กลาง', 'ปลาย'].forEach(function (t, k) { body += txt(xa + wide * (k + 0.5) / 3, monY + 42, t, 12, '#3b8c8f', 'text-anchor="middle"'); });
    }
    d0 += len; mi++; cur = addDays(cur, len);
  }
  y += monH + 6;

  // ── แถวอายุพืช ──
  const ageY = y;
  rowLabel(ageY, 38, 'อายุพืช (วัน)');
  m.stages.forEach(function (s) { body += '<line x1="' + X(s.from) + '" y1="' + ageY + '" x2="' + X(s.from) + '" y2="' + (ageY + 38) + '" stroke="#2bb5b8" stroke-dasharray="3 3"/>' + txt(X(s.from) + 4, ageY + 25, s.from, 14, '#0f6b6e', 'font-weight="700"'); });
  body += txt(X(total) - 4, ageY + 25, total, 14, '#0f6b6e', 'text-anchor="end" font-weight="700"');
  y += 38;

  // ── กราฟ ──
  if (SH.water || SH.n || SH.p || SH.k) {
  const chY = y + 6, chH = 210;
  rowLabel(chY, chH, mode === 'water' ? 'ความต้องการน้ำ' : (mode === 'nutrient' ? 'ธาตุอาหาร (N P K)' : 'น้ำ และ ธาตุอาหาร'));
  body += '<rect x="' + X0 + '" y="' + chY + '" width="' + (X1 - X0) + '" height="' + chH + '" fill="#ffffff" stroke="#cfe3e3"/>';
  for (let g = 1; g < 4; g++) body += '<line x1="' + X0 + '" x2="' + X1 + '" y1="' + (chY + chH * g / 4) + '" y2="' + (chY + chH * g / 4) + '" stroke="#e8f1f1"/>';
  m.stages.forEach(function (s) { body += '<line x1="' + X(s.from) + '" x2="' + X(s.from) + '" y1="' + chY + '" y2="' + (chY + chH) + '" stroke="#dbeaea" stroke-dasharray="4 4"/>'; });
  const pad = 22, ih = chH - pad * 2;
  const wc = waterCurve(m), nc = nutrientCurves(m);
  const maxKc = 1.3;
  function path(arr, scale) {
    let p = '';
    arr.forEach(function (v, i) { p += (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + (chY + pad + ih - ih * Math.min(1, v / scale)).toFixed(1); });
    return p;
  }
  if (SH.water) {
    body += '<path d="' + path(wc, maxKc) + 'L' + X(total) + ' ' + (chY + chH - pad) + 'L' + X(0) + ' ' + (chY + chH - pad) + 'Z" fill="#2f7fd0" opacity="0.12"/>';
    body += '<path d="' + path(wc, maxKc) + '" fill="none" stroke="#1f5fa8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  {
    [['n', '#2e9e4f', 'N'], ['p', '#e6892b', 'P'], ['k', '#8b4fc2', 'K']].forEach(function (c) {
      if (!SH[c[0]]) return;
      body += '<path d="' + path(nc[c[0]], 1) + '" fill="none" stroke="' + c[1] + '" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" ' + (mode === 'both' ? 'stroke-dasharray="9 5"' : '') + '/>';
    });
  }
  // คำอธิบายสัญลักษณ์
  let lx = X0 + 12;
  function leg(color, label, dash) { body += '<line x1="' + lx + '" x2="' + (lx + 26) + '" y1="' + (chY + 14) + '" y2="' + (chY + 14) + '" stroke="' + color + '" stroke-width="4" ' + (dash ? 'stroke-dasharray="7 4"' : '') + '/>' + txt(lx + 32, chY + 19, label, 13, '#35525a'); lx += 40 + tw(label, 13); }
  if (SH.water) leg('#1f5fa8', 'ความต้องการน้ำ (Kc, สูงสุด ' + maxKc + ')');
  const anyNut = SH.n || SH.p || SH.k;
  if (SH.n) leg('#2e9e4f', 'N', mode === 'both'); if (SH.p) leg('#e6892b', 'P', mode === 'both'); if (SH.k) leg('#8b4fc2', 'K', mode === 'both');
  if (anyNut) body += txt(lx, chY + 19, '(ความเข้มการให้ธาตุอาหารตามแผนปุ๋ย)', 12, '#6b7f85');
  y = chY + chH + 8;
  }

  // ── แถบระยะ ──
  if (SH.stage) {
  const stY = y, stH = 40;
  rowLabel(stY, stH, 'ระยะการเจริญเติบโต');
  m.stages.forEach(function (s, i) {
    const xa = X(s.from), xb = X(s.to), wd = xb - xa;
    const id = 's' + i;
    items[id] = { title: 'ระยะ' + s.name, rows: [['ช่วงอายุ', s.from + '–' + s.to + ' วัน (' + thaiDate(addDays(startStr, s.from)) + ' – ' + thaiDate(addDays(startStr, Math.min(total, s.to))) + ')'], ['ค่า Kc (ความต้องการน้ำ)', s.kc]].concat(m.basis === 'gdd' && s.gdd != null ? [['GDD สะสมที่เริ่มระยะนี้', s.gdd + ' (Tbase ' + m.crop.tbase + '°C / Tcap ' + m.crop.tcap + '°C)']] : []) };
    body += '<g class="hit" ' + hitA(id, 'stage', i) + '><rect x="' + xa + '" y="' + stY + '" width="' + wd + '" height="' + stH + '" fill="' + STAGE_COL[i % STAGE_COL.length] + '" stroke="#fff" stroke-width="2"/>' +
      txt(xa + wd / 2, stY + 25, fit(s.name, 15, wd - 8), 15, '#27484d', 'text-anchor="middle" font-weight="600"') + '</g>';
  });
  if (edit) m.stages.forEach(function (s, i) { if (i > 0) body += '<rect class="hb" data-kind="stage" data-i="' + i + '" data-h="b" x="' + (X(s.from) - 6) + '" y="' + (stY - 2) + '" width="12" height="' + (stH + 4) + '" rx="4" fill="#0b3d40" opacity="0.6"/>'; });
  y = stY + stH + 6;
  }

  // ── ภาพต้นพืช ──
  if (SH.glyph) {
  const glY = y, glH = 118;
  rowLabel(glY, glH, 'ลักษณะต้นพืช', '#5bb07a');
  const iw = 92, ih = 108;
  let lastR = X0 - 99;
  m.stages.forEach(function (s, i) {
    const p = m.stages.length > 1 ? i / (m.stages.length - 1) : 1;
    const xa = X(s.from), xb = X(s.to), cx = (xa + xb) / 2;
    if (s.img) {
      const w = Math.min(iw, Math.max(40, xb - xa - 2));
      if (cx - w / 2 < lastR + 2 && xb - xa < iw) return;
      body += '<image href="' + BASE + 'plants/' + s.img + '.png" x="' + (cx - w / 2) + '" y="' + (glY + glH - ih - 4) + '" width="' + w + '" height="' + ih + '" preserveAspectRatio="xMidYMax meet"/>';
      lastR = cx + w / 2;
    } else {
      body += glyph(m.form, p, cx, glY + glH - 14, Math.min(86, Math.max(40, (xb - xa) * 0.9)));
    }
  });
  y = glY + glH + 8;
  }

  // ── การจัดการปุ๋ย ──
  if (SH.fert && m.ferts.length) {
  const fe = m.ferts.map(function (f, i) {
    const lab = fit('ปุ๋ย ' + String(f.formula || '').replace(/\s*\(.*$/, '') + (f.rate && f.rate !== '-' ? ' · ' + f.rate : ''), 13, 330);
    return { f: f, i: i, x: Math.min(X(f.dap) - 6, X1 - tw(lab, 13) - 24), w: tw(lab, 13) + 14, lab: lab };
  });
  const nl = packLanes(fe, 6);
  const feY = y, feH = Math.max(46, nl * 26 + 10);
  rowLabel(feY, feH, 'การจัดการปุ๋ย', '#e6892b');
  body += '<rect x="' + X0 + '" y="' + feY + '" width="' + (X1 - X0) + '" height="' + feH + '" fill="#fff8ee" stroke="#f3dcb8"/>';
  fe.forEach(function (e) { const yy = feY + 6 + e.lane * 26; body += '<line x1="' + X(e.f.dap) + '" x2="' + X(e.f.dap) + '" y1="' + feY + '" y2="' + (yy + 10) + '" stroke="#e6892b" stroke-width="2"/>'; });
  fe.forEach(function (e) {
    const id = 'f' + e.i, f = e.f, yy = feY + 6 + e.lane * 26, lx0 = X(f.dap) + 9 + e.w > X1 ? X(f.dap) - 9 - e.w : X(f.dap) + 9;
    items[id] = { title: 'การใส่ปุ๋ย: ' + (f.when || f.formula), rows: [['วันที่โดยประมาณ', 'อายุ ' + f.dap + ' วัน (' + thaiDate(addDays(startStr, Math.min(total, Math.max(0, f.dap)))) + ')'], ['สูตรหลัก', f.formula + (f.rate ? ' · ' + f.rate : '')], ['สูตรทางเลือก', f.alt], ['วิธีใส่', f.method], ['ปรับตามดิน/ใบ', f.soilNote]] };
    body += '<g class="hit" ' + hitA(id, 'fert', e.i) + '><circle cx="' + X(f.dap) + '" cy="' + (yy + 11) + '" r="6" fill="#e6892b" stroke="#fff" stroke-width="2"/>' +
      '<rect x="' + lx0 + '" y="' + (yy + 1) + '" width="' + (e.w) + '" height="21" rx="6" fill="#fff" stroke="#e6b37a"/>' + txt(lx0 + 7, yy + 16, e.lab, 13, '#7a4a12', 'font-weight="600"') + '</g>';
    if (edit) body += '<rect class="hm" data-kind="fert" data-i="' + e.i + '" data-h="m" x="' + (X(f.dap) - 8) + '" y="' + (yy - 2) + '" width="' + (e.w + 18) + '" height="26" fill="transparent"/>';
  });
  y = feY + feH + 8;
  }

  // ── จุดวิกฤต ──
  if (SH.critical && m.critical.length) {
    const cl = m.critical.map(function (c, i) { return c.spans.map(function (sp) { return { c: c, i: i, sp: sp, x: X(sp[0]), w: Math.max(X(sp[1]) - X(sp[0]), tw(c.label, 14) + 16) }; }); }).reduce(function (a, b) { return a.concat(b); }, []);
    const n = packLanes(cl, 6);
    const cY = y, cH = n * 32 + 8;
    rowLabel(cY, cH, 'จุดวิกฤตต่อผลผลิต', '#d0342c');
    body += '<rect x="' + X0 + '" y="' + cY + '" width="' + (X1 - X0) + '" height="' + cH + '" fill="#fff3f2" stroke="#f1c5c1"/>';
    cl.forEach(function (e) {
      const c = e.c, id = 'c' + e.i, yy = cY + 6 + e.lane * 32, wd = X(e.sp[1]) - X(e.sp[0]);
      items[id] = { title: 'จุดวิกฤต: ' + c.label, rows: [['ช่วงอายุ', e.sp[0] + '–' + e.sp[1] + ' วัน (' + thaiDate(addDays(startStr, e.sp[0])) + ' – ' + thaiDate(addDays(startStr, Math.min(total, e.sp[1]))) + ')'], ['ผลกระทบ/ข้อควรระวัง', c.why], ['ที่มาข้อมูล', c.basis === 'ref' ? 'อ้างอิงข้อมูลเดิมในแอป (' + c.ref + ')' : (c.basis === 'draft' ? 'ประเมินเบื้องต้นจากหลักการทั่วไป ต้องให้นักวิชาการตรวจทาน' : 'ผู้ใช้เพิ่มหรือแก้ไขเอง')]] };
      const spIdx = c.spans.indexOf(e.sp);
      body += '<g class="hit" ' + hitA(id, 'crit', e.i, spIdx) + '><rect x="' + X(e.sp[0]) + '" y="' + yy + '" width="' + Math.max(wd, 8) + '" height="26" rx="6" fill="#e5473f" opacity="0.92" ' + (c.basis === 'draft' ? 'stroke="#7a1410" stroke-dasharray="4 3"' : '') + '/>' +
        txt(X(e.sp[0]) + 8, yy + 18, (c.basis === 'draft' ? '*' : '') + c.label, 14, '#fff', 'font-weight="700"') + '</g>' + handles(X(e.sp[0]), X(e.sp[1]), yy, 26, 'crit', e.i, spIdx);
    });
    y = cY + cH + 8;
  }

  // ── ศัตรูพืชตามระยะ ──
  const pestAll = m.pests.map(function (p, i) { return p.spans.map(function (sp) { return { p: p, i: i, sp: sp }; }); }).reduce(function (a, b) { return a.concat(b); }, []);
  const pestSel = opts.pestSel || m.pests.map(function (p, i) { return i; }).slice(0, 8);
  const shownIdx = {};
  const pe = (SH.pest ? pestAll : []).filter(function (e) { if (pestSel.indexOf(e.i) < 0) return false; shownIdx[e.i] = 1; return true; }).map(function (e) {
    const fs = 13, lab = e.p.name, bw = X(e.sp[1]) - X(e.sp[0]);
    const inside = tw(lab, fs) + 12 <= bw;
    return { e: e, x: X(e.sp[0]), w: inside ? bw : bw + tw(lab, fs) + 10, inside: inside, bw: bw, lab: lab };
  });
  if (pe.length) {
    const n = packLanes(pe, 5);
    const pY = y, pH = Math.max(n * 25 + 8, 42);
    rowLabel(pY, pH, m.pestFromRules ? 'โรค/แมลงที่ต้องเฝ้าระวัง' : 'ศัตรูพืชตามระยะ', '#7b3fa0');
    body += '<rect x="' + X0 + '" y="' + pY + '" width="' + (X1 - X0) + '" height="' + pH + '" fill="#f8f3fb" stroke="#dccbe8"/>';
    pe.forEach(function (q) {
      const p = q.e.p, id = 'p' + q.e.i, yy = pY + 5 + q.lane * 25, col = p.kind === 'disease' ? '#8e44ad' : '#e08a00';
      items[id] = { title: (p.kind === 'disease' ? 'โรค: ' : 'แมลง: ') + p.name, rows: [['ช่วงที่พบบ่อย', p.spans.map(function (s) { return s[0] + '–' + s[1] + ' วัน'; }).join(', ')], ['สภาพที่เอื้อ', p.cond], ['อาการ/สิ่งที่ต้องสังเกต', p.watch], ['การจัดการ', p.manage], ['สารที่ใช้ได้ (ตรวจฉลากและ PHI ก่อนใช้)', (p.chem || []).join('\n')]] };
      const spIdx = p.spans.indexOf(q.e.sp);
      body += '<g class="hit" ' + hitA(id, 'pest', q.e.i, spIdx) + '><rect x="' + q.x + '" y="' + yy + '" width="' + Math.max(q.bw, 6) + '" height="21" rx="5" fill="' + col + '" opacity="' + (q.inside ? 0.9 : 0.8) + '"/>' +
        (q.inside ? txt(q.x + 6, yy + 15, q.lab, 13, '#fff', 'font-weight="600"') : txt(q.x + q.bw + 5, yy + 15, q.lab, 13, '#4a2a60', 'font-weight="600"')) + '</g>' + handles(q.x, q.x + q.bw, yy, 21, 'pest', q.e.i, spIdx);
    });
    y = pY + pH + 8;
  }

  // ── ความเสี่ยงตามสภาพอากาศ ──
  const cl = opts.climate;
  const lanes = [];
  if (cl && cl.rows) {
    m.rules.forEach(function (r, i) {
      const lv = ruleLevels(r, cl.rows, stageKeyAt);
      const hits = lv.filter(function (v) { return v >= 2; }).length;
      if (hits > 0) lanes.push({ r: r, lv: lv, hits: hits, i: i });
    });
    lanes.sort(function (a, b) { return b.hits - a.hits; });
  }
  const ruleList = lanes.map(function (q) { return { i: q.i, name: q.r.name, kind: q.r.kind, hits: q.hits }; });
  const ruleSel = opts.ruleSel || lanes.slice(0, 8).map(function (q) { return q.i; });
  const wl = SH.weather ? lanes.filter(function (q) { return ruleSel.indexOf(q.i) >= 0; }) : [];
  if (SH.weather) {
  const wY = y;
  const wH = Math.max(2, wl.length) * 20 + 10;
  rowLabel(wY, wH, 'ความเสี่ยงตามอากาศ', '#c2571a');
  body += '<rect x="' + X0 + '" y="' + wY + '" width="' + (X1 - X0) + '" height="' + wH + '" fill="#fffaf5" stroke="#f0d6c0"/>';
  if (!cl) body += txt(X0 + 12, wY + 22, 'ยังไม่มีข้อมูลอากาศ — เลือกตำแหน่งแปลงเพื่อแสดงช่วงเสี่ยงตามอากาศ', 14, '#8a5a3a');
  else if (!wl.length) body += txt(X0 + 12, wY + 22, 'ไม่พบช่วงที่อากาศเข้าเกณฑ์เสี่ยงตามกฎที่ใช้', 14, '#8a5a3a');
  wl.forEach(function (q, k) {
    const yy = wY + 5 + k * 20, id = 'w' + q.i, r = q.r;
    items[id] = { title: (r.kind === 'disease' ? 'โรค: ' : 'แมลง: ') + r.name + ' (เสี่ยงตามอากาศ)', rows: [['เงื่อนไขอากาศ', r.risk], ['เกณฑ์แจ้งเตือน', r.rule], ['จำนวนวันที่เข้าเกณฑ์', q.hits + ' วัน จากทั้งฤดู'], ['สิ่งที่ควรทำ', (r.act || []).join('\n')], ['สารที่ใช้ได้ (ตรวจฉลากและ PHI ก่อนใช้)', (r.chem || []).join('\n')]] };
    let i = 0;
    body += '<g class="hit" ' + hitA(id, 'rule', q.i) + '>';
    while (i < q.lv.length) {
      if (!q.lv[i]) { i++; continue; }
      let j = i; while (j + 1 < q.lv.length && q.lv[j + 1] === q.lv[i]) j++;
      body += '<rect x="' + X(i) + '" y="' + yy + '" width="' + Math.max(2, Math.min(X1, X(j + 1)) - X(i)) + '" height="15" fill="' + LV_COL[q.lv[i]] + '"/>';
      i = j + 1;
    }
    body += '</g>';
    body += '<text x="' + (X0 + 6) + '" y="' + (yy + 12.5) + '" font-size="12" font-weight="600" fill="#3a1d08" stroke="#fffaf5" stroke-width="3" paint-order="stroke" style="pointer-events:none">' + esc(r.name) + '</text>';
  });
  y = wY + wH + 6;
  if (cl) {
    const note = 'ข้อมูลอากาศ: ใช้ค่าจริง ' + cl.nActual + ' วัน และอากาศช่วงเดียวกันของปีที่ผ่านมา ' + cl.nAnalog + ' วัน (เป็นแนวโน้ม ไม่ใช่พยากรณ์)';
    body += txt(X0, y + 12, note, 12, '#6b7f85');
    [['เริ่มเข้าเงื่อนไข', 1], ['แจ้งเตือน', 2], ['เฝ้าระวังสูง', 3]].forEach(function (l, k) { const bx = X1 - 330 + k * 112; body += '<rect x="' + bx + '" y="' + (y + 2) + '" width="14" height="12" fill="' + LV_COL[l[1]] + '"/>' + txt(bx + 19, y + 13, l[0], 12, '#6b7f85'); });
    y += 22;
  }
  }
  // ท้ายภาพ
  const foot = y + 6;
  const hasDraft = m.critical.some(function (c) { return c.basis === 'draft'; });
  body += txt(22, foot + 14, 'ที่มา: ฐานข้อมูลปฏิทินเพาะปลูกเท่าทันสภาพภูมิอากาศ · ศัตรูพืช/ปุ๋ยตามคำแนะนำกรมวิชาการเกษตรที่รวบรวมในแอป · อัตราสารเคมีตรวจฉลากและ PHI ก่อนใช้ทุกครั้ง' + (hasDraft ? ' · * = จุดวิกฤตที่ประเมินเบื้องต้น รอตรวจทาน' : ''), 12, '#5b7479');
  body += txt(22, foot + 32, 'จัดทำโดย สำนักงานเกษตรจังหวัดเพชรบูรณ์ · กลุ่มอารักขาพืช', 12, '#5b7479');
  const H = foot + 48 + 14;

  const title = 'ปฏิทินการปลูก' + m.name + (m.crop.perennial ? ' เริ่มรอบการผลิต ' : ' เริ่มปลูก ') + thaiDate(startStr);
  const sub = (opts.place ? 'พื้นที่: ' + opts.place + ' · ' : '') + 'ระยะเวลา ' + total + ' วัน · เก็บเกี่ยว/สิ้นสุดรอบ ประมาณ ' + thaiDate(addDays(startStr, total)) + ' · ' + (m.basis === 'gdd' ? 'ระยะคำนวณตามหน่วยความร้อนสะสม (GDD)' : (m.crop.perennial ? 'ระยะนับจากวันเริ่มรอบการผลิต' : 'ระยะตามจำนวนวันหลังปลูก'));
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" id="infog" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" font-family="' + FONT + '">' +
    '<defs><clipPath id="rv"><rect id="rvRect" x="0" y="0" width="' + (opts.reveal === undefined ? W : opts.reveal) + '" height="' + H + '"/></clipPath></defs>' +
    '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="26" fill="#2bb5b8"/>' +
    '<rect x="10" y="' + head + '" width="' + (W - 20) + '" height="' + (H - head - 10) + '" rx="18" fill="#f4fbfb"/>' +
    '<text x="28" y="50" font-size="32" font-weight="700" fill="#fff">' + esc(title) + '</text>' +
    '<text x="28" y="88" font-size="17" fill="#e8ffff">' + esc(sub) + '</text>' +
    labels +
    '<g clip-path="url(#rv)">' + body + '</g>' +
    '</svg>';
  return { svg: svg, items: items, H: H, X0: X0, X1: X1, ruleList: ruleList, total: total };
}
