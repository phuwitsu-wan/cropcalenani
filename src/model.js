import { CROPS } from './data/crops.js';
import { PEST_GUIDE } from './data/pestGuide.js';
import { FERTILIZER_PLAN } from './data/fertilizer.js';
import { ALERT_RULES } from './data/alertRules.js';
import { CRITICAL } from './data/criticalPoints.js';
import { SCOUT_TARGETS } from './data/scoutTargets.js';
const RULE_ALIAS = { avocadoLight: 'avocado', avocadoHeavy: 'avocado', macadamia: 'avocado' };

export const CROP_IDS = ['rice', 'ricePhoto', 'maize', 'cassava', 'chili', 'durian', 'mungbean', 'sugarcane', 'garlic', 'cabbage', 'macadamia', 'mangoGreen', 'mangoRipe', 'avocadoLight', 'avocado', 'avocadoHeavy', 'guava', 'tamarind'];
export const FORM = { rice: 'grass', ricePhoto: 'grass', maize: 'grass', sugarcane: 'grass', cassava: 'bush', chili: 'bush', mungbean: 'bush', garlic: 'bulb', cabbage: 'head', durian: 'tree', macadamia: 'tree', mangoGreen: 'tree', mangoRipe: 'tree', avocadoLight: 'tree', avocado: 'tree', avocadoHeavy: 'tree', guava: 'tree', tamarind: 'tree' };
// ภาพต้นพืชแต่ละระยะ (ตัดจากแผ่นภาพที่แนบ 8 ระยะ/พืช) : รหัสระยะ -> ลำดับภาพ 1-8
export const IMG_CROP = { ricePhoto: 'rice', avocadoLight: 'avocado', avocadoHeavy: 'avocado' };
export const PLANT_IMG = {
  rice: { seedling: 2, tillering: 4, booting: 5, flowering: 6, ripening: 7, mature: 8 },
  maize: { ve: 1, v4: 2, v8: 3, vt: 5, r1: 6, r4: 7, r6: 8 },
  cassava: { sprout: 2, leaf: 4, bulk: 6, mature: 8 },
  chili: { estab: 3, veg: 4, flower: 6, fruit: 7, pick: 8 },
  mungbean: { germ: 2, leaf: 4, branch: 5, flower: 6, pod: 7, seed: 7, harvest: 8 },
  sugarcane: { plantgerm: 1, tiller: 4, elongation: 6, sugar: 7, preharvest: 8 },
  cabbage: { estab: 2, veg: 3, cup: 4, head: 7, mature: 8 },
  durian: { prep: 2, leaf12: 3, leaf3: 3, bud1: 4, bud2: 4, bud3: 4, bloom: 5, set: 5, quail: 6, egg: 6, can: 7, fill: 7, ripe: 8 },
  avocado: { recover: 2, flush: 3, mature: 3, induce: 4, bloom: 5, set: 6, expand: 7, harvest: 8 },
  macadamia: { recover: 2, flush: 3, mature: 3, induce: 4, bloom: 5, set: 6, expand: 7, harvest: 8 },
  tamarind: { recover: 2, flush: 4, youngpod: 6, storing: 7, earlyharvest: 8, expand: 8, harvest: 1 },
  mangoGreen: { recover: 2, store: 4, bloom: 5, set: 6, greenpick: 8 },
  mangoRipe: { recover: 2, store: 4, bloom: 5, set: 6, develop: 7, mature: 8 },
  guava: { recover: 2, flush: 3, bloom: 5, set: 6, expand: 7, harvest: 8 }
};
export const SHORT = { rice: 'ข้าว (ไม่ไวแสง)', ricePhoto: 'ข้าว (ไวแสง)', maize: 'ข้าวโพดเลี้ยงสัตว์', cassava: 'มันสำปะหลัง', chili: 'พริก', durian: 'ทุเรียน', mungbean: 'ถั่วเขียว', sugarcane: 'อ้อย', garlic: 'กระเทียม', cabbage: 'กะหล่ำปลี', macadamia: 'มะคาเดเมีย', mangoGreen: 'มะม่วงกินผลดิบ', mangoRipe: 'มะม่วงกินผลสุก', avocadoLight: 'อะโวคาโด (พันธุ์เบา)', avocado: 'อะโวคาโด (พันธุ์กลาง)', avocadoHeavy: 'อะโวคาโด (พันธุ์หนัก)', guava: 'ฝรั่ง', tamarind: 'มะขามหวาน' };

export function parseNPK(text) {
  const out = { n: 0, p: 0, k: 0 };
  const re = /(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)/g;
  let m;
  while ((m = re.exec(text || ''))) { out.n += +m[1]; out.p += +m[2]; out.k += +m[3]; }
  return out;
}

// จับกลุ่มระยะที่ติดกัน -> ช่วงวัน [from,to]
function spansFromStages(stages, keys) {
  const idx = stages.map(function (s, i) { return keys.indexOf(s.key) >= 0 ? i : -1; }).filter(function (i) { return i >= 0; });
  const out = [];
  let run = null;
  idx.forEach(function (i) {
    if (run && i === run.last + 1) { run.last = i; } else { run = { first: i, last: i }; out.push(run); }
  });
  return out.map(function (r) { return [stages[r.first].from, stages[r.last].to]; });
}

const FALLBACK_RATE = 12;
function gddOfDay(row, crop) {
  if (!row || row.none || row.tmax === undefined || row.tmax === null) return null;
  const tmax = Math.min(row.tmax, crop.tcap), tmin = Math.max(row.tmin, crop.tbase);
  if (tmax <= crop.tbase) return 0;
  const g = (tmax + tmin) / 2 - crop.tbase;
  return g > 0 ? g : 0;
}
// วันที่ (นับจากวันปลูก) ที่ GDD สะสมถึงเป้าหมาย ตามตรรกะเดียวกับแอปเดิม (agronomy.js: dateAtGdd)
function gddDays(crop, rows) {
  const cum = []; let c = 0; const daily = [];
  for (let i = 0; i < rows.length; i++) { const g = gddOfDay(rows[i], crop); if (g === null) break; c += g; cum.push(c); daily.push(g); }
  if (cum.length < 14) return null;
  const n = Math.min(14, daily.length); let sum = 0; for (let i = daily.length - n; i < daily.length; i++) sum += daily[i];
  const rate = sum / n > 1 ? sum / n : FALLBACK_RATE;
  return function (target) {
    for (let i = 0; i < cum.length; i++) if (cum[i] >= target) return i;
    return cum.length - 1 + Math.ceil((target - cum[cum.length - 1]) / rate);
  };
}

export function buildModel(cropId, startStr, climateRows) {
  const crop = CROPS[cropId];
  let total = crop.cycleDays;
  let basis = 'dap';
  const raw = crop.stages.map(function (s) { return s.dap; });
  const lastG = crop.stages[crop.stages.length - 1].gdd || 0;
  if (climateRows && !crop.perennial && crop.stageMode !== 'month' && lastG > 0) {
    const dayAt = gddDays(crop, climateRows);
    if (dayAt) {
      basis = 'gdd';
      let prev = -1;
      crop.stages.forEach(function (s, i) { let d = s.gdd ? dayAt(s.gdd) : 0; if (i === 0) d = 0; if (d <= prev) d = prev + 1; raw[i] = d; prev = d; });
      const tail = crop.cycleDays - crop.stages[crop.stages.length - 1].dap;
      total = Math.round(Math.max(crop.cycleDays * 0.65, Math.min(crop.cycleDays * 1.5, raw[raw.length - 1] + tail)));
      if (raw[raw.length - 1] >= total) total = raw[raw.length - 1] + Math.max(5, tail);
    }
  }
  const stages = crop.stages.map(function (s, i) {
    const n = crop.stages[i + 1];
    const ic = IMG_CROP[cropId] || cropId;
    const im = PLANT_IMG[ic] && PLANT_IMG[ic][s.key];
    return { key: s.key, name: s.name.replace(/\s*\(.*?\)\s*$/, ''), from: raw[i], to: n ? raw[i + 1] : total, kc: s.kc, gdd: s.gdd, img: im ? ic + '-' + im : null };
  });

  // ปุ๋ย: dap หรืออิงระยะ (ทุเรียน)
  const plan = FERTILIZER_PLAN[cropId] || { items: [] };
  const ferts = plan.items.map(function (it) {
    let dap = it.dap, win = it.window;
    if (dap === undefined && it.stage) {
      const st = stages.find(function (s) { return s.key === it.stage; });
      if (st) { dap = st.from + Math.round((st.to - st.from) / 2); win = Math.max(5, Math.round((st.to - st.from) / 2)); }
    }
    return { dap: dap, win: win || 7, when: it.when, formula: it.formula, rate: it.rate, method: it.method, alt: it.altFormula ? it.altFormula + ' ' + (it.altRate || '') : '', npk: parseNPK(it.formula), soilNote: it.soilNote };
  }).filter(function (f) { return f.dap !== undefined && f.dap <= total + 10; });

  // ศัตรูพืชตามระยะ (ถ้าไม่มี PEST_GUIDE ใช้กฎแจ้งเตือนแทน)
  let pests = (PEST_GUIDE[cropId] || []).map(function (p) {
    return { name: p.name.replace(/\s*\(.*?\)\s*/g, ' ').trim(), kind: p.type === 'โรค' ? 'disease' : 'pest', spans: spansFromStages(stages, p.stageKeys || []), cond: p.cond, watch: p.watch, manage: p.manage, chem: (p.chem || []).map(function (c) { return (c.g ? '[กลุ่ม ' + c.g + '] ' : '') + c.t; }) };
  }).filter(function (p) { return p.spans.length; });
  let pestFromRules = false;
  const rcrop = RULE_ALIAS[cropId] || cropId;
  const rules = ALERT_RULES.filter(function (r) { return r.crop === rcrop && r.type !== 'scout'; });
  if (!pests.length && SCOUT_TARGETS[cropId]) {
    pests = SCOUT_TARGETS[cropId].filter(function (t) { return t.stages && t.stages.length; }).map(function (t) {
      const nm = cropId === 'macadamia' ? t.name.replace('/แมลงวันผลไม้', '') : t.name;
      return { name: nm, kind: t.type === 'disease' ? 'disease' : 'pest', spans: spansFromStages(stages, t.stages), cond: t.ett, watch: t.method, manage: '', chem: [] };
    }).filter(function (p) { return p.spans.length; });
  }
  if (!pests.length) {
    pestFromRules = true;
    pests = ALERT_RULES.filter(function (r) { return r.crop === rcrop; }).map(function (r) {
      const keys = r.stages || stages.map(function (s) { return s.key; });
      return { name: r.name, kind: r.kind === 'disease' ? 'disease' : 'pest', spans: spansFromStages(stages, keys), cond: r.risk, watch: (r.act || []).join(' · '), manage: r.rule, chem: r.chem || [] };
    }).filter(function (p) { return p.spans.length; });
  }

  const critical = (CRITICAL[cropId] || []).map(function (c) {
    const spans = c.dap ? [c.dap] : spansFromStages(stages, c.stages);
    return Object.assign({}, c, { spans: spans });
  });

  // เส้นธาตุอาหารอิงแผนปุ๋ยตั้งต้น (ไม่ขยับตามเมื่อผู้ใช้เลื่อนแถบปุ๋ย)
  const nutSrc = ferts.map(function (f) { return { dap: f.dap, win: f.win, npk: f.npk }; });
  return { id: cropId, crop: crop, basis: basis, nutSrc: nutSrc, name: SHORT[cropId] || crop.name, start: startStr, total: total, stages: stages, ferts: ferts, pests: pests, pestFromRules: pestFromRules, rules: rules, critical: critical, form: FORM[cropId] };
}

export function stageAt(m, day) {
  let s = m.stages[0];
  m.stages.forEach(function (x) { if (day >= x.from) s = x; });
  return s;
}

// เส้นน้ำ: Kc ต่อวัน (ประมาณค่าแบบโค้งผ่านกึ่งกลางแต่ละระยะ)
export function waterCurve(m) {
  const pts = m.stages.map(function (s) { return { d: (s.from + s.to) / 2, v: s.kc }; });
  const out = [];
  for (let d = 0; d <= m.total; d++) {
    let v;
    if (d <= pts[0].d) v = pts[0].v;
    else if (d >= pts[pts.length - 1].d) v = pts[pts.length - 1].v;
    else {
      let i = 0; while (d > pts[i + 1].d) i++;
      const t = (d - pts[i].d) / (pts[i + 1].d - pts[i].d);
      const e = (1 - Math.cos(Math.PI * t)) / 2;
      v = pts[i].v + (pts[i + 1].v - pts[i].v) * e;
    }
    out.push(v);
  }
  return out;
}

// เส้นธาตุอาหาร: ความเข้มการให้ N P K ตามแผนปุ๋ย (ยอดโค้งรอบวันที่ใส่)
export function nutrientCurves(m) {
  const res = { n: [], p: [], k: [] };
  for (let d = 0; d <= m.total; d++) {
    ['n', 'p', 'k'].forEach(function (k) {
      let v = 0;
      m.nutSrc.forEach(function (f) {
        const sg = Math.max(5, f.win / 1.5);
        v += (f.npk[k] / 46) * Math.exp(-Math.pow(d - f.dap, 2) / (2 * sg * sg));
      });
      res[k].push(Math.min(1, v));
    });
  }
  return res;
}

// ── การแก้ไขโดยผู้ใช้ (เลื่อน/ปรับ/แก้ข้อความ) เก็บเป็นส่วนต่างของโมเดล ──
export function snapshotEdits(m, stagesEdited) {
  return {
    v: 1, stagesEdited: !!stagesEdited,
    stages: m.stages.map(function (s) { return { from: s.from, name: s.name }; }),
    critical: m.critical.map(function (c) { return { label: c.label, why: c.why, spans: c.spans.map(function (x) { return x.slice(); }), basis: c.basis, ref: c.ref }; }),
    ferts: m.ferts.map(function (f) { return { dap: f.dap, win: f.win, when: f.when, formula: f.formula, rate: f.rate, method: f.method, alt: f.alt, soilNote: f.soilNote, npk: f.npk }; }),
    pests: m.pests.map(function (p) { return { name: p.name, spans: p.spans.map(function (x) { return x.slice(); }) }; })
  };
}
export function applyEdits(m, ed) {
  if (!ed || ed.v !== 1 || ed.stages.length !== m.stages.length || ed.pests.length !== m.pests.length) return false;
  ed.stages.forEach(function (e, i) { m.stages[i].name = e.name; if (ed.stagesEdited && e.from < m.total) { m.stages[i].from = e.from; if (i > 0) m.stages[i - 1].to = e.from; } });
  m.critical = ed.critical.map(function (c) { return Object.assign({}, c); });
  m.ferts = ed.ferts.map(function (f) { return Object.assign({}, f); });
  ed.pests.forEach(function (e, i) { m.pests[i].name = e.name; m.pests[i].spans = e.spans; });
  return true;
}

// รายการโรค/แมลงทั้งหมดที่เกี่ยวข้องกับพืชนั้น (จาก PEST_GUIDE + ตารางสำรวจ + กฎเตือน) ให้ผู้ใช้เลือกเพิ่มเอง
export function pestCatalog(cropId) {
  const out = [], seen = {};
  const norm = function (n) { return n.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, '').toLowerCase(); };
  const add = function (o) { const k = norm(o.name); if (!seen[k]) { seen[k] = 1; out.push(o); } };
  (PEST_GUIDE[cropId] || []).forEach(function (p) {
    add({ name: p.name.replace(/\s*\(.*?\)\s*/g, ' ').trim(), kind: p.type === 'โรค' ? 'disease' : 'pest', keys: p.stageKeys || [], cond: p.cond, watch: p.watch, manage: p.manage, chem: (p.chem || []).map(function (c) { return (c.g ? '[กลุ่ม ' + c.g + '] ' : '') + c.t; }) });
  });
  (SCOUT_TARGETS[cropId] || []).forEach(function (t) {
    const nm = cropId === 'macadamia' ? t.name.replace('/แมลงวันผลไม้', '') : t.name;
    add({ name: nm, kind: t.type === 'disease' ? 'disease' : 'pest', keys: t.stages || [], cond: t.ett, watch: t.method, manage: '', chem: [] });
  });
  const rc = RULE_ALIAS[cropId] || cropId;
  ALERT_RULES.filter(function (r) { return r.crop === rc; }).forEach(function (r) {
    add({ name: r.name, kind: r.kind === 'disease' ? 'disease' : 'pest', keys: r.stages || [], cond: r.risk, watch: (r.act || []).join(' · '), manage: r.rule, chem: r.chem || [] });
  });
  return out;
}
export function makeCustomPest(m, it) {
  const all = m.stages.map(function (s) { return s.key; });
  const keys = it.keys && it.keys.length ? it.keys : all;
  let spans = spansFromStages(m.stages, keys);
  if (!spans.length) spans = [[0, m.total]];
  return { name: it.name, kind: it.kind, spans: spans, cond: it.cond || '', watch: it.watch || '', manage: it.manage || '', chem: it.chem || [], custom: true };
}
