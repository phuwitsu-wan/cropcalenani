// บันทึกสถิติการใช้งาน (พืช + ตำแหน่งแปลง) ส่งไป Google Apps Script → Google Sheet
// ตั้งค่า URL ผ่านตัวแปร VITE_LOG_URL (และ VITE_LOG_TOKEN) ตอน build ถ้าไม่ตั้ง ระบบจะไม่ส่งอะไรเลย
const URL_ = import.meta.env.VITE_LOG_URL || '';
const TOKEN = import.meta.env.VITE_LOG_TOKEN || '';

function sid() {
  try {
    let s = sessionStorage.getItem('cca:sid');
    if (!s) { s = Math.random().toString(36).slice(2, 10); sessionStorage.setItem('cca:sid', s); }
    return s;
  } catch (e) { return ''; }
}
function refHost() { try { return document.referrer ? new URL(document.referrer).host : ''; } catch (e) { return ''; } }

export function logUsage(d) {
  if (!URL_ || d.mock || new URLSearchParams(location.search).get('nolog') === '1') return;
  const body = {
    token: TOKEN,
    crop: d.crop, cropName: d.cropName, start: d.start, basis: d.basis,
    lat: d.lat === null || d.lat === undefined ? '' : +d.lat.toFixed(3),   // ปัดเศษประมาณ 100 ม. ไม่เก็บตำแหน่งละเอียดกว่านี้
    lon: d.lon === null || d.lon === undefined ? '' : +d.lon.toFixed(3),
    place: d.place || '', session: sid(), embed: document.body.classList.contains('embed') ? 1 : 0, ref: refHost()
  };
  try {
    // text/plain เพื่อไม่ต้อง preflight (Apps Script ไม่รองรับ CORS preflight)
    fetch(URL_, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), keepalive: true }).catch(function () { /* ignore */ });
  } catch (e) { /* ไม่ให้กระทบการใช้งานหลัก */ }
}
