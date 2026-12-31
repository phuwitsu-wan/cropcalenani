import './style.css';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { CROP_IDS, SHORT, FORM, buildModel, stageAt, snapshotEdits, applyEdits, parseNPK } from './model.js';
import { render, W, thaiDate, addDays, esc } from './render.js';
import { loadClimate, mockClimate } from './climate.js';

const $ = function (id) { return document.getElementById(id); };
const qs = new URLSearchParams(location.search);
const todayStr = function () { const d = new Date(Date.now() + 7 * 3600e3); return d.toISOString().slice(0, 10); };
function lsGet(k, f) { try { const v = localStorage.getItem('cca:' + k); return v === null ? f : JSON.parse(v); } catch (e) { return f; } }
function lsSet(k, v) { try { localStorage.setItem('cca:' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }

const S = {
  crop: qs.get('crop') || lsGet('crop', 'rice'),
  date: qs.get('date') || todayStr(),
  lat: qs.get('lat') ? +qs.get('lat') : lsGet('lat', null),
  lon: qs.get('lon') ? +qs.get('lon') : lsGet('lon', null),
  place: lsGet('place', ''),
  mode: qs.get('mode') || 'both',
  show: { water: true, n: true, p: true, k: true, stage: true, glyph: true, fert: true, critical: true, pest: true, weather: true },
  pestSel: null, ruleSel: null, edit: false, cur: null, t: 0, playing: false, speed: 1,
  model: null, climate: null, out: null, mock: qs.get('mock') === '1'
};
if (CROP_IDS.indexOf(S.crop) < 0) S.crop = 'rice';
if (qs.get('embed') === '1') document.body.classList.add('embed');

// ── ปุ่มเลือกพืช ──
function miniIcon(form) {
  const m = { grass: '<path d="M10 30 Q10 16 6 8M16 30 Q16 14 16 4M22 30 Q22 16 26 8" stroke="#3aa655" stroke-width="3" fill="none" stroke-linecap="round"/>', bush: '<path d="M16 30V10" stroke="#5b8f3a" stroke-width="3"/><ellipse cx="9" cy="18" rx="7" ry="3.5" fill="#3aa655"/><ellipse cx="23" cy="13" rx="7" ry="3.5" fill="#3aa655"/>', bulb: '<path d="M12 22 Q10 12 8 6M20 22 Q22 12 24 6" stroke="#3aa655" stroke-width="3" fill="none"/><ellipse cx="16" cy="25" rx="9" ry="6" fill="#fbf6ea" stroke="#d8cdb0"/>', head: '<circle cx="16" cy="19" r="11" fill="#7cc576"/><circle cx="16" cy="19" r="6.5" fill="#a5dc9c"/>', tree: '<rect x="14" y="16" width="4" height="14" fill="#8a5a2b"/><circle cx="16" cy="12" r="10" fill="#3f9d57"/>' };
  return '<svg width="32" height="32" viewBox="0 0 32 32">' + m[form] + '</svg>';
}
CROP_IDS.forEach(function (id) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'crop' + (id === S.crop ? ' on' : ''); b.dataset.id = id;
  b.innerHTML = miniIcon(FORM[id]) + SHORT[id];
  b.onclick = function () { S.crop = id; lsSet('crop', id); document.querySelectorAll('.crop').forEach(function (x) { x.classList.toggle('on', x.dataset.id === id); }); updateDateLabel(); };
  $('crops').appendChild(b);
});
function updateDateLabel() {
  const isTree = S.crop === 'durian';
  $('dateLabel').textContent = isTree ? 'เริ่มรอบการผลิต (วันตัดแต่งกิ่งหลังเก็บเกี่ยว)' : 'ปลูก';
  $('dateHint').textContent = isTree ? 'ทุเรียนเป็นไม้ยืนต้น ให้ใส่วันที่เก็บเกี่ยวปีที่แล้ว หรือวันที่แต่งกิ่งรอบใหม่' : 'ข้าวหว่าน/ปักดำ ให้ใช้วันที่หว่านหรือวันที่เริ่มตกกล้า · พืชย้ายกล้าใช้วันย้ายปลูก';
}
$('date').value = S.date;
$('date').onchange = function () { S.date = $('date').value; };
function setPlace(lat, lon, label) {
  S.lat = lat; S.lon = lon; S.place = label || (lat.toFixed(3) + ', ' + lon.toFixed(3));
  lsSet('lat', lat); lsSet('lon', lon); lsSet('place', S.place);
  $('place').textContent = 'ตำแหน่ง: ' + S.place;
}
if (S.lat !== null && S.lon !== null) $('place').textContent = 'ตำแหน่ง: ' + (S.place || (S.lat.toFixed(3) + ', ' + S.lon.toFixed(3)));
async function reverse(lat, lon) {
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + lat + '&lon=' + lon + '&accept-language=th&zoom=12');
    if (!r.ok) return null;
    const a = (await r.json()).address || {};
    return [a.village || a.suburb || a.town || a.city_district, a.county || a.city, a.state].filter(Boolean).slice(0, 2).join(' · ');
  } catch (e) { return null; }
}
$('btnGps').onclick = function () {
  if (!navigator.geolocation) { $('place').textContent = 'อุปกรณ์ไม่รองรับการระบุตำแหน่ง'; return; }
  $('place').textContent = 'กำลังค้นหาตำแหน่ง…';
  navigator.geolocation.getCurrentPosition(async function (p) {
    const la = p.coords.latitude, lo = p.coords.longitude;
    setPlace(la, lo, null); const n = await reverse(la, lo); if (n) setPlace(la, lo, n);
  }, function () { $('place').textContent = 'ไม่สามารถระบุตำแหน่งได้ ลองเลือกบนแผนที่แทน'; }, { enableHighAccuracy: true, timeout: 12000 });
};

// ── แผนที่ ──
let map = null, pin = null, picked = null;
$('btnMap').onclick = function () {
  $('modal').hidden = false;
  if (!map) {
    map = L.map('map').setView([S.lat !== null ? S.lat : 16.42, S.lon !== null ? S.lon : 101.16], S.lat !== null ? 11 : 9);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map);
    map.on('click', function (e) {
      picked = e.latlng;
      if (pin) pin.setLatLng(e.latlng); else pin = L.circleMarker(e.latlng, { radius: 9, color: '#fff', weight: 3, fillColor: '#e5473f', fillOpacity: 1 }).addTo(map);
      $('mInfo').textContent = 'เลือก: ' + e.latlng.lat.toFixed(4) + ', ' + e.latlng.lng.toFixed(4); $('mOk').disabled = false;
    });
  }
  setTimeout(function () { map.invalidateSize(); }, 50);
};
$('mClose').onclick = function () { $('modal').hidden = true; };
$('mOk').onclick = async function () {
  $('modal').hidden = true;
  setPlace(picked.lat, picked.lng, null); const n = await reverse(picked.lat, picked.lng); if (n) setPlace(picked.lat, picked.lng, n);
};

// ── สร้างและวาด ──
const BASE = import.meta.env.BASE_URL;
function ropts(extra) { return Object.assign({ show: S.show, pestSel: S.pestSel, ruleSel: S.ruleSel, climate: S.climate, place: S.place, edit: S.edit, base: BASE }, extra); }
function draw() {
  S.out = render(S.model, ropts({ reveal: 0 }));
  $('svgwrap').innerHTML = S.out.svg;
  apply();
}
let raf = 0;
function redrawSoon() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; draw(); }); }
function apply() {
  const m = S.model; if (!m || !S.out) return;
  const day = S.t * m.total;
  const x = S.out.X0 + (S.out.X1 - S.out.X0) * S.t;
  const rect = $('rvRect');
  rect.setAttribute('width', S.t >= 1 ? W : x);
  const ph = $('ph');
  if (ph) { ph.setAttribute('opacity', S.t > 0 && S.t < 1 ? 1 : 0); ph.setAttribute('transform', 'translate(' + x + ' 0)'); $('pht').textContent = thaiDate(addDays(m.start, Math.round(day))); }
  $('scrub').value = Math.round(S.t * 1000);
  now(Math.round(day));
}
function now(d) {
  const m = S.model, st = stageAt(m, d);
  const date = thaiDate(addDays(m.start, d));
  let h = '<b>' + date + '</b> · อายุ ' + d + ' วัน · ระยะ<b>' + esc(st.name) + '</b>';
  const fe = m.ferts.filter(function (f) { return Math.abs(d - f.dap) <= Math.max(3, f.win / 2); });
  const ps = m.pests.filter(function (p) { return p.spans.some(function (s) { return d >= s[0] && d < s[1]; }); });
  const cr = m.critical.filter(function (c) { return c.spans.some(function (s) { return d >= s[0] && d < s[1]; }); });
  if (cr.length) h += '<br>จุดวิกฤต: ' + cr.map(function (c) { return '<span class="t" style="background:#e5473f">' + esc(c.label) + '</span>'; }).join('') + esc(cr[0].why);
  if (fe.length) h += '<br>ปุ๋ย: ' + fe.map(function (f) { return '<span class="t" style="background:#e6892b">' + esc(f.formula.slice(0, 24)) + '</span>'; }).join('');
  if (ps.length) h += '<br>เฝ้าระวัง: ' + ps.slice(0, 6).map(function (p) { return '<span class="t" style="background:' + (p.kind === 'disease' ? '#8e44ad' : '#e08a00') + '">' + esc(p.name) + '</span>'; }).join('') + (ps.length > 6 ? ' +' + (ps.length - 6) : '');
  $('now').innerHTML = h;
}
async function generate() {
  S.date = $('date').value || todayStr();
  lsSet('crop', S.crop);
  S.model = buildModel(S.crop, S.date);
  S.editsApplied = applyEdits(S.model, lsGet('edit:' + S.crop, null));
  const sv = lsGet('sel:' + S.crop, null);
  if (sv) { Object.assign(S.show, sv.show || {}); S.pestSel = sv.pests || null; S.ruleSel = sv.rules || null; }
  else { S.pestSel = null; S.ruleSel = null; }
  S.edit = false; document.body.classList.remove('editing'); $('editbar').hidden = true; $('btnEdit').textContent = 'โหมดแก้ไขแถบ';
  S.climate = null; S.t = 0; S.playing = false;
  $('stage').hidden = false;
  draw();
  $('btnPlay').textContent = 'เล่น';
  $('detail').innerHTML = '<div class="muted">แตะที่แถบในภาพ (ระยะ ปุ๋ย จุดวิกฤต ศัตรูพืช) เพื่อดูรายละเอียดและสารที่ใช้ได้</div>';
  buildSel();
  $('stage').scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (S.editsApplied) $('status').textContent = 'ใช้ค่าที่คุณปรับแก้ไว้ก่อนหน้า (กด "รีเซ็ตการแก้ไข" ในโหมดแก้ไขเพื่อกลับเป็นค่าเดิม)';
  if (S.mock) { S.climate = mockClimate(S.date, S.model.total); $('status').textContent = 'โหมดทดสอบ: ใช้อากาศจำลอง'; }
  else if (S.lat !== null && S.lon !== null) {
    $('status').textContent = 'กำลังดึงข้อมูลอากาศ…';
    try { S.climate = await loadClimate(S.lat, S.lon, S.date, S.model.total); $('status').textContent = ''; }
    catch (e) { $('status').textContent = 'ดึงข้อมูลอากาศไม่สำเร็จ (' + e.message + ') แสดงเฉพาะข้อมูลตามระยะพืช'; }
  } else $('status').textContent = 'ยังไม่ได้เลือกตำแหน่งแปลง จึงแสดงเฉพาะข้อมูลตามระยะพืช';
  if (S.climate) { const t = S.t; draw(); S.t = t; apply(); }
  buildSel();
  play();
}
$('btnGo').onclick = generate;

// ── เล่น ──
let last = 0;
function tick(ts) {
  if (!S.playing) return;
  const dt = (ts - last) / 1000; last = ts;
  S.t = Math.min(1, S.t + dt * S.speed / 16);
  apply();
  if (S.t >= 1) { S.playing = false; $('btnPlay').textContent = 'เล่นซ้ำ'; return; }
  requestAnimationFrame(tick);
}
function play() { if (S.t >= 1) S.t = 0; S.playing = true; last = performance.now(); $('btnPlay').textContent = 'หยุด'; requestAnimationFrame(tick); }
$('btnPlay').onclick = function () { if (S.playing) { S.playing = false; $('btnPlay').textContent = 'เล่นต่อ'; } else play(); };
$('scrub').oninput = function () { S.playing = false; $('btnPlay').textContent = 'เล่นต่อ'; S.t = $('scrub').value / 1000; apply(); };
$('speed').onchange = function () { S.speed = +$('speed').value; };

// ── รายละเอียด / ฟอร์มแก้ไข ──
function saveEdits() { lsSet('edit:' + S.crop, snapshotEdits(S.model)); }
function saveSel() { lsSet('sel:' + S.crop, { show: S.show, pests: S.pestSel, rules: S.ruleSel }); }
function dayDate(d) { return thaiDate(addDays(S.model.start, Math.max(0, Math.min(S.model.total, d)))); }
function fld(label, type, val, f, extra) {
  if (type === 'area') return '<label>' + label + '<textarea rows="3" data-f="' + f + '">' + esc(val) + '</textarea></label>';
  return '<label>' + label + (extra ? ' <span class="dt">' + extra + '</span>' : '') + '<input type="' + type + '" data-f="' + f + '" value="' + esc(val) + '"' + (type === 'number' ? ' min="0" max="' + S.model.total + '"' : '') + '></label>';
}
function showForm(c) {
  const m = S.model; S.cur = c;
  let h = '', t = '';
  if (c.kind === 'stage') {
    const st = m.stages[c.i]; t = 'แก้ไขระยะ: ' + st.name;
    h = fld('ชื่อระยะ', 'text', st.name, 'name') + (c.i > 0 ? fld('เริ่มที่อายุ (วัน)', 'number', st.from, 'from', dayDate(st.from)) : '<div class="hint">ระยะแรกเริ่มที่วันปลูก</div>');
  } else if (c.kind === 'pest') {
    const p = m.pests[c.i], sp = p.spans[c.s]; if (!sp) return;
    t = 'แก้ไข: ' + p.name;
    h = fld('ชื่อ', 'text', p.name, 'name') + '<div class="two">' + fld('เริ่มอายุ (วัน)', 'number', sp[0], 'from', dayDate(sp[0])) + fld('สิ้นสุดอายุ (วัน)', 'number', sp[1], 'to', dayDate(sp[1])) + '</div><button type="button" class="btn del" data-act="del">ลบช่วงนี้</button>';
  } else if (c.kind === 'crit') {
    const x = m.critical[c.i], sp = x.spans[c.s]; if (!sp) return;
    t = 'แก้ไขจุดวิกฤต: ' + x.label;
    h = fld('ชื่อช่วง', 'text', x.label, 'name') + fld('ผลกระทบ/ข้อควรระวัง', 'area', x.why, 'why') + '<div class="two">' + fld('เริ่มอายุ (วัน)', 'number', sp[0], 'from', dayDate(sp[0])) + fld('สิ้นสุดอายุ (วัน)', 'number', sp[1], 'to', dayDate(sp[1])) + '</div><button type="button" class="btn del" data-act="del">ลบแถบนี้</button>';
  } else if (c.kind === 'fert') {
    const f = m.ferts[c.i]; t = 'แก้ไขการใส่ปุ๋ย';
    h = fld('สูตรปุ๋ย', 'text', f.formula, 'formula') + fld('อัตราใช้ (เช่น 25 กก./ไร่)', 'text', f.rate || '', 'rate') + fld('ใส่ที่อายุ (วัน)', 'number', f.dap, 'dap', dayDate(f.dap)) + '<button type="button" class="btn del" data-act="del">ลบรายการนี้</button>';
  } else return;
  $('detail').innerHTML = '<div class="form"><h3>' + esc(t) + '</h3>' + h + '</div>';
}
function showInfo(k) {
  const it = S.out && S.out.items[k]; if (!it) return;
  S.cur = null;
  $('detail').innerHTML = '<h3>' + esc(it.title) + '</h3><dl>' + it.rows.filter(function (r) { return r[1] !== undefined && r[1] !== '' && r[1] !== null; }).map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl>';
}
const num = function (v, a, b) { v = Math.round(+v); if (isNaN(v)) v = a; return Math.max(a, Math.min(b, v)); };
$('detail').addEventListener('input', function (e) {
  const f = e.target.dataset && e.target.dataset.f, c = S.cur; if (!f || !c) return;
  const m = S.model, T = m.total, v = e.target.value;
  if (c.kind === 'stage') {
    const st = m.stages[c.i];
    if (f === 'name') st.name = v;
    else if (f === 'from' && c.i > 0) { const nv = num(v, m.stages[c.i - 1].from + 1, st.to - 1); st.from = nv; m.stages[c.i - 1].to = nv; }
  } else if (c.kind === 'pest') {
    const p = m.pests[c.i], sp = p.spans[c.s];
    if (f === 'name') p.name = v; else if (f === 'from') sp[0] = num(v, 0, sp[1] - 1); else if (f === 'to') sp[1] = num(v, sp[0] + 1, T);
  } else if (c.kind === 'crit') {
    const x = m.critical[c.i], sp = x.spans[c.s];
    if (f === 'name') x.label = v; else if (f === 'why') x.why = v; else if (f === 'from') sp[0] = num(v, 0, sp[1] - 1); else if (f === 'to') sp[1] = num(v, sp[0] + 1, T);
    x.basis = 'user';
  } else if (c.kind === 'fert') {
    const x = m.ferts[c.i];
    if (f === 'formula') { x.formula = v; x.npk = parseNPK(v); } else if (f === 'rate') x.rate = v; else if (f === 'dap') x.dap = num(v, 0, T);
  }
  saveEdits(); redrawSoon();
});
$('detail').addEventListener('click', function (e) {
  if (!e.target.dataset || e.target.dataset.act !== 'del' || !S.cur) return;
  const c = S.cur, m = S.model;
  if (c.kind === 'pest') m.pests[c.i].spans.splice(c.s, 1);
  else if (c.kind === 'crit') { m.critical[c.i].spans.splice(c.s, 1); if (!m.critical[c.i].spans.length) m.critical.splice(c.i, 1); }
  else if (c.kind === 'fert') m.ferts.splice(c.i, 1);
  S.cur = null; $('detail').innerHTML = '<div class="muted">ลบแล้ว</div>'; saveEdits(); draw();
});
let dragged = false;
$('svgwrap').addEventListener('click', function (e) {
  if (dragged) { dragged = false; return; }
  const g = e.target.closest && e.target.closest('[data-kind]'); if (!g || !S.out) return;
  const kind = g.dataset.kind, i = +g.dataset.i, s = g.dataset.s === undefined ? 0 : +g.dataset.s;
  if (S.edit && ['stage', 'pest', 'crit', 'fert'].indexOf(kind) >= 0) showForm({ kind: kind, i: i, s: s });
  else { const hit = e.target.closest('.hit'); if (hit) showInfo(hit.dataset.k); }
});

// ── โหมดแก้ไข: ลากเลื่อน / ปรับขอบ ──
let drag = null;
$('svgwrap').addEventListener('pointerdown', function (e) {
  if (!S.edit) return;
  const h = e.target.closest && e.target.closest('[data-h]'); if (!h) return;
  const m = S.model, kind = h.dataset.kind, i = +h.dataset.i, s = +(h.dataset.s || 0), mode = h.dataset.h;
  let orig;
  if (kind === 'stage') orig = m.stages[i].from;
  else if (kind === 'fert') orig = m.ferts[i].dap;
  else if (kind === 'pest') orig = m.pests[i].spans[s].slice();
  else orig = m.critical[i].spans[s].slice();
  const svg = $('infog').getBoundingClientRect();
  drag = { kind: kind, i: i, s: s, mode: mode, x0: e.clientX, orig: orig, moved: false, dpp: m.total / ((S.out.X1 - S.out.X0) * svg.width / W) };
  e.preventDefault();
});
window.addEventListener('pointermove', function (e) {
  if (!drag) return;
  const dx = e.clientX - drag.x0; if (Math.abs(dx) > 3) drag.moved = true; if (!drag.moved) return;
  const d = Math.round(dx * drag.dpp), m = S.model, T = m.total;
  if (drag.kind === 'stage') { const lo = m.stages[drag.i - 1].from + 1, hi = m.stages[drag.i].to - 1; const nv = Math.max(lo, Math.min(hi, drag.orig + d)); m.stages[drag.i].from = nv; m.stages[drag.i - 1].to = nv; }
  else if (drag.kind === 'fert') m.ferts[drag.i].dap = Math.max(0, Math.min(T, drag.orig + d));
  else {
    const sp = drag.kind === 'pest' ? m.pests[drag.i].spans[drag.s] : m.critical[drag.i].spans[drag.s], o = drag.orig, len = o[1] - o[0];
    if (drag.mode === 'm') { const a = Math.max(0, Math.min(T - len, o[0] + d)); sp[0] = a; sp[1] = a + len; }
    else if (drag.mode === 'l') sp[0] = Math.max(0, Math.min(o[1] - 1, o[0] + d));
    else sp[1] = Math.max(o[0] + 1, Math.min(T, o[1] + d));
    if (drag.kind === 'crit') m.critical[drag.i].basis = 'user';
  }
  redrawSoon();
});
window.addEventListener('pointerup', function () {
  if (!drag) return;
  if (drag.moved) { dragged = true; saveEdits(); setTimeout(function () { dragged = false; }, 50); if (S.cur) showForm(S.cur); }
  drag = null;
});
$('btnEdit').onclick = function () {
  S.edit = !S.edit; document.body.classList.toggle('editing', S.edit); $('editbar').hidden = !S.edit;
  $('btnEdit').textContent = S.edit ? 'ออกจากโหมดแก้ไข' : 'โหมดแก้ไขแถบ';
  if (S.edit) { S.playing = false; S.t = 1; $('btnPlay').textContent = 'เล่นซ้ำ'; }
  draw();
};
$('addCrit').onclick = function () { const m = S.model, mid = Math.round(m.total / 2); m.critical.push({ label: 'จุดวิกฤตใหม่', why: '', spans: [[Math.max(0, mid - 10), mid + 10]], basis: 'user' }); saveEdits(); draw(); showForm({ kind: 'crit', i: m.critical.length - 1, s: 0 }); };
$('addFert').onclick = function () { const m = S.model; m.ferts.push({ dap: Math.round(m.total / 2), win: 7, when: 'เพิ่มเอง', formula: 'สูตรปุ๋ย', rate: '', npk: { n: 0, p: 0, k: 0 } }); saveEdits(); draw(); showForm({ kind: 'fert', i: m.ferts.length - 1, s: 0 }); };
$('btnReset').onclick = function () {
  if (!confirm('กลับเป็นค่าเดิมของพืชนี้ทั้งหมด (ลบการแก้ไขที่บันทึกไว้)?')) return;
  try { localStorage.removeItem('cca:edit:' + S.crop); } catch (e) { /* ignore */ }
  const edit = S.edit; S.model = buildModel(S.crop, S.date); S.cur = null; draw(); S.edit = edit; $('detail').innerHTML = '<div class="muted">คืนค่าเดิมแล้ว</div>';
};

// ── เลือกข้อมูลที่แสดง ──
const ROWS_SEL = [['water', 'ความต้องการน้ำ'], ['n', 'ธาตุอาหาร N'], ['p', 'ธาตุอาหาร P'], ['k', 'ธาตุอาหาร K'], ['stage', 'ระยะการเจริญเติบโต'], ['glyph', 'ภาพต้นพืช'], ['fert', 'การจัดการปุ๋ย'], ['critical', 'จุดวิกฤต'], ['pest', 'ศัตรูพืชตามระยะ'], ['weather', 'ความเสี่ยงตามอากาศ']];
function curPests() { return S.pestSel || S.model.pests.map(function (p, i) { return i; }).slice(0, 8); }
function curRules() { return S.ruleSel || (S.out ? S.out.ruleList.slice().sort(function (a, b) { return b.hits - a.hits; }).slice(0, 8).map(function (r) { return r.i; }) : []); }
function chk(id, label, on, extra) { return '<label><input type="checkbox" data-sel="' + id + '"' + (on ? ' checked' : '') + '> ' + (extra || '') + esc(label) + '</label>'; }
function buildSel() {
  const m = S.model; if (!m) return;
  let h = '<div class="grp">แถวที่แสดง</div><div class="checks">' + ROWS_SEL.map(function (r) { return chk('show:' + r[0], r[1], S.show[r[0]]); }).join('') + '</div>';
  const ps = curPests();
  h += '<div class="grp">ศัตรูพืชตามระยะ (' + m.pests.length + ' ชนิด) <button type="button" class="mini" data-bulk="p:all">ทั้งหมด</button><button type="button" class="mini" data-bulk="p:none">ล้าง</button><button type="button" class="mini" data-bulk="p:pest">เฉพาะแมลง</button><button type="button" class="mini" data-bulk="p:disease">เฉพาะโรค</button><button type="button" class="mini" data-bulk="p:top">8 รายการแรก</button></div><div class="checks">' +
    m.pests.map(function (p, i) { return chk('p:' + i, p.name, ps.indexOf(i) >= 0, '<span class="tag" style="background:' + (p.kind === 'disease' ? '#8e44ad' : '#e08a00') + '">' + (p.kind === 'disease' ? 'โรค' : 'แมลง') + '</span>'); }).join('') + '</div>';
  const rl = S.out ? S.out.ruleList : [], rs = curRules();
  h += '<div class="grp">ความเสี่ยงตามอากาศ ' + (S.climate ? '(' + rl.length + ' ชนิดที่เข้าเกณฑ์)' : '(ต้องเลือกตำแหน่งแปลงก่อน)') + ' <button type="button" class="mini" data-bulk="r:all">ทั้งหมด</button><button type="button" class="mini" data-bulk="r:none">ล้าง</button><button type="button" class="mini" data-bulk="r:top">8 รายการแรก</button></div><div class="checks">' +
    rl.map(function (r) { return chk('r:' + r.i, r.name + ' (' + r.hits + ' วัน)', rs.indexOf(r.i) >= 0, '<span class="tag" style="background:' + (r.kind === 'disease' ? '#8e44ad' : '#e08a00') + '">' + (r.kind === 'disease' ? 'โรค' : 'แมลง') + '</span>'); }).join('') + '</div>';
  $('selbody').innerHTML = h;
}
$('selbody').addEventListener('change', function (e) {
  const id = e.target.dataset && e.target.dataset.sel; if (!id) return;
  const on = e.target.checked, k = id.slice(2);
  if (id.indexOf('show:') === 0) S.show[id.slice(5)] = on;
  else if (id[0] === 'p') { const a = curPests().slice(); const i = +k, at = a.indexOf(i); if (on && at < 0) a.push(i); if (!on && at >= 0) a.splice(at, 1); S.pestSel = a; }
  else { const a = curRules().slice(); const i = +k, at = a.indexOf(i); if (on && at < 0) a.push(i); if (!on && at >= 0) a.splice(at, 1); S.ruleSel = a; }
  saveSel(); draw();
});
$('selbody').addEventListener('click', function (e) {
  const b = e.target.dataset && e.target.dataset.bulk; if (!b) return;
  const m = S.model, parts = b.split(':');
  if (parts[0] === 'p') {
    const all = m.pests.map(function (p, i) { return i; });
    S.pestSel = parts[1] === 'all' ? all : parts[1] === 'none' ? [] : parts[1] === 'top' ? all.slice(0, 8) : all.filter(function (i) { return m.pests[i].kind === parts[1]; });
  } else {
    const rl = S.out.ruleList.slice().sort(function (a, b) { return b.hits - a.hits; });
    S.ruleSel = parts[1] === 'all' ? rl.map(function (r) { return r.i; }) : parts[1] === 'none' ? [] : rl.slice(0, 8).map(function (r) { return r.i; });
  }
  saveSel(); draw(); buildSel();
});

// ── บันทึกภาพ PNG ──
let fontCss = null;
async function b64(url) { const r = await fetch(url); const buf = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); return btoa(s); }
async function getFontCss() {
  if (fontCss) return fontCss;
  const rng = { thai: 'U+0E01-0E5B,U+200C-200D,U+25CC', latin: 'U+0000-00FF,U+2000-206F,U+20AC' };
  let css = '';
  for (const w of [400, 600, 700]) for (const s of ['thai', 'latin']) {
    css += "@font-face{font-family:'Noto Sans Thai';font-weight:" + w + ';src:url(data:font/woff2;base64,' + await b64('/fonts/noto-sans-thai-' + s + '-' + w + '-normal.woff2') + ") format('woff2');unicode-range:" + rng[s] + '}';
  }
  fontCss = css; return css;
}
$('btnPng').onclick = async function () {
  const btn = $('btnPng'); btn.disabled = true; btn.textContent = 'กำลังสร้างภาพ…';
  try {
    const full = render(S.model, ropts({ edit: false }));
    const doc = new DOMParser().parseFromString(full.svg, 'image/svg+xml');
    const svg = doc.documentElement;
    const st = doc.createElementNS('http://www.w3.org/2000/svg', 'style'); st.textContent = await getFontCss();
    svg.insertBefore(st, svg.firstChild);
    const imgs = Array.prototype.slice.call(svg.querySelectorAll('image'));
    const cache = {};
    for (const el of imgs) { const u = el.getAttribute('href'); if (!cache[u]) cache[u] = 'data:image/png;base64,' + await b64(u); el.setAttribute('href', cache[u]); }
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    await new Promise(function (res, rej) { img.onload = res; img.onerror = rej; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml); });
    const sc = 2, c = document.createElement('canvas'); c.width = W * sc; c.height = full.H * sc;
    const ctx = c.getContext('2d'); ctx.scale(sc, sc); ctx.drawImage(img, 0, 0, W, full.H);
    const blob = await new Promise(function (r) { c.toBlob(r, 'image/png'); });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'ปฏิทิน' + SHORT[S.crop].replace(/[^\u0E00-\u0E7Fa-zA-Z0-9 ]/g, '') + '-' + S.date + '.png';
    a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  } catch (e) { $('status').textContent = 'บันทึกภาพไม่สำเร็จ: ' + e.message; }
  btn.disabled = false; btn.textContent = 'บันทึกเป็นภาพ PNG';
};

updateDateLabel();
if (qs.get('crop') && qs.get('date')) generate();
