// ตัวประเมินกฎแจ้งเตือน ใช้ตรรกะเดียวกับแอปเดิม (lib/alerts.js) แต่ไล่ทุกวันตลอดฤดู
function num(v) { return typeof v === 'number' && !isNaN(v) ? v : null; }
function inRange(v, r) { return v !== null && v >= r[0] && v <= r[1]; }

export function matchDay(d, c) {
  if (!c || d.none) return false;
  if (c.tmean && !inRange(num(d.tmean), c.tmean)) return false;
  if (c.tmax && !inRange(num(d.tmax), c.tmax)) return false;
  if (c.tmin && !inRange(num(d.tmin), c.tmin)) return false;
  if (c.tmaxGte !== undefined && !(num(d.tmax) !== null && d.tmax >= c.tmaxGte)) return false;
  if (c.rh && !inRange(num(d.rhMean), c.rh)) return false;
  if (c.rhGte !== undefined && !(num(d.rhMean) !== null && d.rhMean >= c.rhGte)) return false;
  if (c.rhLte !== undefined && !(num(d.rhMean) !== null && d.rhMean <= c.rhLte)) return false;
  if (c.rhNightGte !== undefined && !(num(d.rhNight) !== null && d.rhNight >= c.rhNightGte)) return false;
  if (c.wetGte !== undefined && !((d.wetHours || 0) >= c.wetGte)) return false;
  if (c.rhOrRain && !((num(d.rhMean) !== null && d.rhMean > c.rhOrRain.rh) || (d.rain || 0) >= c.rhOrRain.rain)) return false;
  if (c.rainGte !== undefined && !((d.rain || 0) >= c.rainGte)) return false;
  if (c.rainLte !== undefined && !((d.rain || 0) <= c.rainLte)) return false;
  if (c.dryGte !== undefined && !((d.dryStreak || 0) >= c.dryGte)) return false;
  return true;
}

function extraPass(rows, i, extra) {
  if (!extra || !extra.rainSumDays) return true;
  let s = 0;
  for (let k = Math.max(0, i - extra.rainSumDays + 1); k <= i; k++) s += rows[k].rain || 0;
  if (extra.rainSumGte !== undefined && !(s >= extra.rainSumGte)) return false;
  if (extra.rainSumLte !== undefined && !(s <= extra.rainSumLte)) return false;
  return true;
}

// ระดับรายวัน 0 ไม่เสี่ยง 1 เริ่มเข้าเงื่อนไข 2 แจ้งเตือน 3 เฝ้าระวังสูง
export function ruleLevels(rule, rows, stageKeyAt) {
  const out = new Array(rows.length).fill(0);
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].none) continue;
    if (rule.stages && rule.stages.indexOf(stageKeyAt(i)) < 0) continue;
    if (!extraPass(rows, i, rule.extra)) continue;
    let level = 0;
    if (rule.type === 'event' || rule.type === 'window') {
      const win = rule.windowDays || rule.within || 2;
      let hit = false;
      for (let k = Math.max(0, i - win + 1); k <= i; k++) if (matchDay(rows[k], rule.cond)) { hit = true; break; }
      if (hit) level = 2;
    } else {
      const need = rule.need || 1, win = rule.within || need;
      let c = 0;
      for (let k = Math.max(0, i - win + 1); k <= i; k++) if (matchDay(rows[k], rule.cond)) c++;
      if (c >= need) level = 2; else if (c > 0 && c >= Math.max(1, need - 2)) level = 1;
    }
    if (level === 2 && rule.conf === 'H') level = 3;
    out[i] = level;
  }
  return out;
}
