/**
 * รับข้อมูลการใช้งานจากเว็บปฏิทินเพาะปลูก แล้วเพิ่มเป็นแถวใน Google Sheet
 * ติดตั้ง: เปิด Google Sheet → ส่วนขยาย → Apps Script → วางโค้ดนี้ → ตั้ง TOKEN → Deploy เป็น Web app
 * (Execute as: Me, Who has access: Anyone) แล้วนำ URL ที่ลงท้าย /exec ไปใส่ VITE_LOG_URL
 */
var TOKEN = 'เปลี่ยนเป็นรหัสที่คุณตั้งเอง';   // ต้องตรงกับ VITE_LOG_TOKEN
var SHEET = 'log';
var HEAD = ['เวลา', 'รหัสพืช', 'พืช', 'วันเริ่ม/รอบ', 'ฐานคำนวณระยะ', 'ละติจูด', 'ลองจิจูด', 'สถานที่', 'session', 'ฝังในเว็บ', 'มาจากเว็บ'];

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.token !== TOKEN) return out('denied');
    lock.waitLock(10000);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
    if (sh.getLastRow() === 0) { sh.appendRow(HEAD); sh.setFrozenRows(1); }
    var s = function (v, n) { return String(v === undefined || v === null ? '' : v).slice(0, n || 80); };
    var num = function (v) { var x = parseFloat(v); return isFinite(x) ? x : ''; };
    sh.appendRow([new Date(), s(d.crop, 30), s(d.cropName, 60), s(d.start, 12), s(d.basis, 6), num(d.lat), num(d.lon), s(d.place, 120), s(d.session, 16), d.embed ? 'ใช่' : '', s(d.ref, 80)]);
    return out('ok');
  } catch (err) {
    return out('error');
  } finally {
    try { lock.releaseLock(); } catch (x) { /* ignore */ }
  }
}
function doGet() { return out('ok'); }
function out(t) { return ContentService.createTextOutput(t); }
