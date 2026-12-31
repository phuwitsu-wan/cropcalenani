import { ymd } from './lib/date.js';

const ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive';
function addD(s, n) { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function addY(s, n) { const d = new Date(s + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() + n); return d.toISOString().slice(0, 10); }

async function archive(lat, lon, from, to) {
  const q = 'latitude=' + lat + '&longitude=' + lon + '&start_date=' + from + '&end_date=' + to +
    '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&hourly=relative_humidity_2m&timezone=Asia%2FBangkok';
  const r = await fetch(ARCHIVE + '?' + q);
  if (!r.ok) throw new Error('archive ' + r.status);
  const j = await r.json();
  const map = {};
  (j.daily.time || []).forEach(function (t, i) {
    map[t] = { date: t, tmax: j.daily.temperature_2m_max[i], tmin: j.daily.temperature_2m_min[i], rain: j.daily.precipitation_sum[i] || 0, wet: 0, nS: 0, nN: 0, sum: 0, n: 0 };
  });
  (j.hourly.time || []).forEach(function (t, i) {
    const rh = j.hourly.relative_humidity_2m[i];
    const r = map[t.slice(0, 10)];
    if (!r || rh === null || rh === undefined) return;
    const h = +t.slice(11, 13);
    r.sum += rh; r.n++;
    if (rh >= 90) r.wet++;
    if (h <= 6 || h >= 22) { r.nS += rh; r.nN++; }
  });
  Object.keys(map).forEach(function (k) {
    const r = map[k];
    r.tmean = (r.tmax + r.tmin) / 2;
    r.rhMean = r.n ? Math.round(r.sum / r.n) : null;
    r.rhNight = r.nN ? Math.round(r.nS / r.nN) : r.rhMean;
    r.wetHours = r.wet;
  });
  return map;
}

// ชุดอากาศรายวันตลอดฤดู: วันที่ผ่านมาแล้วใช้ข้อมูลจริง ส่วนอนาคตใช้อากาศช่วงเดียวกันของปีที่ผ่านมา
export async function loadClimate(lat, lon, startStr, days) {
  const limit = addD(ymd(new Date()), -6);
  const end = addD(startStr, days);
  const jobs = [];
  let actual = {}, analog = {};
  if (startStr <= limit) jobs.push(archive(lat, lon, startStr, end < limit ? end : limit).then(function (m) { actual = m; }));
  const aStart = addY(startStr, -1), aEnd = addY(end, -1);
  const aLimit = aEnd < limit ? aEnd : limit;
  if (aStart <= limit) jobs.push(archive(lat, lon, aStart, aLimit).then(function (m) { analog = m; }));
  await Promise.all(jobs);
  const rows = [];
  let dry = 0, nActual = 0, nAnalog = 0;
  for (let d = 0; d <= days; d++) {
    const date = addD(startStr, d);
    let r = actual[date], src = 'actual';
    if (!r) { r = analog[addY(date, -1)] || analog[addY(date, -1).replace(/-02-29$/, '-02-28')]; src = 'analog'; }
    if (!r) { rows.push({ date: date, none: true }); continue; }
    dry = r.rain < 1 ? dry + 1 : 0;
    if (src === 'actual') nActual++; else nAnalog++;
    rows.push({ date: date, tmax: r.tmax, tmin: r.tmin, tmean: r.tmean, rhMean: r.rhMean, rhNight: r.rhNight, wetHours: r.wetHours, rain: r.rain, dryStreak: dry, src: src });
  }
  return { rows: rows, nActual: nActual, nAnalog: nAnalog };
}

// ข้อมูลจำลองสำหรับทดสอบหน้าตา (?mock=1)
export function mockClimate(startStr, days) {
  const rows = [];
  let dry = 0;
  for (let d = 0; d <= days; d++) {
    const date = addD(startStr, d);
    const mo = +date.slice(5, 7);
    const rainy = mo >= 5 && mo <= 10;
    const rain = rainy ? ((d * 7) % 5 === 0 ? 30 : ((d % 3) ? 4 : 0)) : (d % 23 === 0 ? 6 : 0);
    dry = rain < 1 ? dry + 1 : 0;
    rows.push({ date: date, tmax: rainy ? 32 : 31, tmin: rainy ? 23 : 17, tmean: rainy ? 27 : 24, rhMean: rainy ? 86 : 62, rhNight: rainy ? 93 : 75, wetHours: rainy ? 10 : 2, rain: rain, dryStreak: dry, src: d < 20 ? 'actual' : 'analog' });
  }
  return { rows: rows, nActual: 20, nAnalog: days - 19 };
}
