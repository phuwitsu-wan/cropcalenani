// จุดวิกฤตที่กระทบผลผลิต แยกเป็นไฟล์ให้เจ้าหน้าที่แก้ไขได้ง่าย
// ช่วงเวลาระบุด้วย stages (คีย์ระยะใน crops.js) หรือ dap [เริ่ม, สิ้นสุด]
// ref  = มีที่มาจากข้อมูลเดิมในแอป (งาน/คำแนะนำใน crops.js, pestGuide.js)
// draft = ประเมินเบื้องต้นจากหลักการทั่วไป ควรให้นักวิชาการตรวจทานก่อนเผยแพร่
export const CRITICAL = {
  rice: [
    { stages: ['booting', 'flowering'], label: 'ตั้งท้อง–ออกรวง', why: 'ขาดน้ำช่วงนี้กระทบจำนวนและการติดเมล็ด ต้องรักษาระดับน้ำ 5–10 ซม.', basis: 'ref', ref: 'งาน rc-r3, rc-w2' },
    { stages: ['tillering', 'booting'], label: 'แตกกอ–ตั้งท้อง', why: 'ช่วงเพลี้ยกระโดดสีน้ำตาลระบาด ไม่ใส่ N เกิน เว้นระยะปลูก', basis: 'ref', ref: 'pestGuide: เพลี้ยกระโดด' }
  ],
  ricePhoto: [
    { stages: ['booting', 'flowering'], label: 'สร้างช่อดอก–ออกรวง', why: 'ขาดน้ำช่วงนี้กระทบการติดเมล็ด ข้าวไวแสงออกรวงตามช่วงแสง วันจริงอาจเลื่อนจากที่แสดง', basis: 'draft' },
    { stages: ['tillering', 'booting'], label: 'แตกกอ–สร้างช่อดอก', why: 'ช่วงเพลี้ยกระโดดสีน้ำตาลระบาด ไม่ใส่ N เกิน', basis: 'ref', ref: 'pestGuide: เพลี้ยกระโดด' }
  ],
  maize: [
    { stages: ['vt', 'r1'], label: 'ออกดอก–ออกไหม', why: 'ขาดน้ำช่วงนี้ผลผลิตลดเกิน 40%', basis: 'ref', ref: 'งาน mz-w1' },
    { stages: ['ve', 'v4'], label: 'ต้นกล้า', why: 'เสี่ยงหนอนด้วงขาว/แมลงใต้ดินและโรคราน้ำค้าง หลังฝนแรก', basis: 'ref', ref: 'กฎ mz5, mz6' }
  ],
  cassava: [
    { dap: [0, 90], label: '3 เดือนแรก', why: 'วัชพืชแย่งอาหารมากที่สุด ต้องกำจัดวัชพืชรอบวิกฤต', basis: 'ref', ref: 'งาน cs-w1' },
    { stages: ['bulk'], label: 'ลงหัว/สะสมแป้ง', why: 'ต้องการโพแทสเซียม ฝนทิ้งช่วงกระทบการลงหัว', basis: 'draft' }
  ],
  chili: [
    { stages: ['flower', 'fruit'], label: 'ออกดอก–ติดผล', why: 'ขาดน้ำหรือน้ำขังทำให้ดอกร่วงและผลไม่ติด', basis: 'draft' }
  ],
  durian: [
    { stages: ['bud1', 'bud2', 'bud3', 'bloom'], label: 'ตาดอก–ดอกบาน', why: 'ฝนหรืออากาศแปรปรวนทำให้ดอกร่วง สำรวจเพลี้ยไฟ เพลี้ยแป้งที่ช่อดอก', basis: 'ref', ref: 'งาน dr-s2' },
    { stages: ['set', 'quail', 'egg'], label: 'ติดผล–ผลอ่อน', why: 'ผลร่วงง่าย ต้องให้น้ำสม่ำเสมอ และระวังโรคโคนเน่า/ผลเน่า', basis: 'draft' }
  ],
  mungbean: [
    { stages: ['flower', 'pod'], label: 'ออกดอก–ติดฝัก', why: 'ขาดน้ำช่วงนี้ดอกร่วงฝักลีบ', basis: 'ref', ref: 'งาน mb-w1' }
  ],
  sugarcane: [
    { dap: [0, 120], label: '4 เดือนแรก', why: 'ช่วงสำคัญที่สุดในการกำจัดวัชพืช', basis: 'ref', ref: 'งาน sc-w1' },
    { stages: ['elongation'], label: 'ยืดลำ', why: 'ต้องการน้ำและปุ๋ยมากที่สุด ขาดน้ำกระทบความยาวลำ', basis: 'draft' }
  ],
  garlic: [
    { stages: ['bulb', 'expand'], label: 'ลงหัว–ขยายหัว', why: 'ห้ามให้ดินแห้งจัดช่วงลงหัว', basis: 'ref', ref: 'งาน gl-w1' },
    { dap: [105, 120], label: 'ก่อนเก็บเกี่ยว', why: 'งดน้ำ 10–15 วันก่อนขุด', basis: 'ref', ref: 'งาน gl-w2' }
  ],
  cabbage: [
    { stages: ['cup', 'head'], label: 'เริ่มห่อปลี–ห่อปลีแน่น', why: 'ขาดน้ำสลับได้น้ำมากทำให้ปลีแตกร้าว', basis: 'ref', ref: 'งาน cb-w1' }
  ]
};

const AV_CRIT = [
  { stages: ['induce'], label: 'ชักนำดอก (งดน้ำ)', why: 'ต้องงดน้ำให้ใบแก่ก่อนจึงออกดอก ถ้าได้น้ำ/ฝนมากจะแตกใบอ่อนแทน', basis: 'ref', ref: 'งานชักนำดอก (avocadoTasks)' },
  { stages: ['bloom', 'set'], label: 'ดอกบาน–ติดผลอ่อน', why: 'เพลี้ยไฟและฝนชุกทำให้ดอกร่วง ผลไม่ติด ต้องให้น้ำสม่ำเสมอ', basis: 'ref', ref: 'งาน scoutBloom' },
  { stages: ['expand'], label: 'พัฒนาผล', why: 'ระวังโรคแอนแทรคโนสและผลร่วงจากเครียดน้ำ/ร้อน', basis: 'ref', ref: 'กฎ av2, av4' }
];
const MG_CRIT = [
  { stages: ['store'], label: 'สะสมอาหาร สร้างตาดอก', why: 'งดน้ำและงดไนโตรเจนสูงเพื่อให้ออกดอก', basis: 'ref', ref: 'งานงดน้ำกระตุ้นดอก' },
  { stages: ['bloom'], label: 'แทงช่อดอก–ดอกบาน', why: 'เพลี้ยจักจั่นและเพลี้ยไฟทำให้ดอกร่วง ฝนช่วงดอกบานทำให้ติดผลน้อย', basis: 'ref', ref: 'งาน scout ช่อดอก' }
];
CRITICAL.avocado = AV_CRIT; CRITICAL.avocadoLight = AV_CRIT; CRITICAL.avocadoHeavy = AV_CRIT;
CRITICAL.macadamia = [
  { stages: ['induce', 'bloom'], label: 'ชักนำดอก–ดอกบาน', why: 'ป้องกันแมลงโดยไม่ทำร้ายแมลงผสมเกสร ฝนชุกช่วงดอกบานทำให้ติดผลน้อย', basis: 'ref', ref: 'งาน mc-sp1' },
  { stages: ['set', 'expand'], label: 'ติดผล–สะสมน้ำมัน', why: 'ระวังหนอนเจาะผล กระรอก/กระแต และขาดน้ำช่วงสร้างน้ำมันในเมล็ด', basis: 'ref', ref: 'งาน mc-s2' }
];
CRITICAL.mangoRipe = MG_CRIT.concat([{ stages: ['develop', 'mature'], label: 'ผลโต–ใกล้เก็บเกี่ยว', why: 'ห่อผล ระวังแมลงวันผลไม้และแอนแทรคโนสที่ผล', basis: 'ref', ref: 'งาน mg-p2, mg-s3' }]);
CRITICAL.mangoGreen = MG_CRIT.concat([{ stages: ['set', 'greenpick'], label: 'ติดผล–ผลเก็บดิบ', why: 'ผิวผลเป็นตัวกำหนดราคา ต้องคุมเพลี้ยไฟ เพลี้ยแป้ง และห่อผล', basis: 'ref', ref: 'งาน mgn-s3, mgn-p2' }]);
CRITICAL.guava = [
  { stages: ['bloom', 'set'], label: 'ออกดอก–ติดผลอ่อน', why: 'ขาดน้ำหรือฝนชุกทำให้ดอกร่วง ผลไม่ติด ห่อผลให้ทันเพื่อกันแมลงวันผลไม้', basis: 'draft' },
  { stages: ['expand'], label: 'พัฒนาผล', why: 'ให้น้ำสม่ำเสมอ ระวังโรคแอนแทรคโนสและผลเน่า', basis: 'draft' }
];

CRITICAL.tamarind = [
  { stages: ['flush'], label: 'แตกใบอ่อน–ออกดอก', why: 'เพลี้ยไฟ เพลี้ยแป้ง และราแป้งทำให้ดอกร่วงและติดฝักน้อย ฝนชุกช่วงออกดอกทำให้ติดฝักน้อยลง', basis: 'draft' },
  { stages: ['youngpod'], label: 'ติดฝักอ่อน', why: 'ต้องการน้ำสม่ำเสมอ ระวังเพลี้ยและโรคราแป้ง', basis: 'draft' },
  { stages: ['earlyharvest', 'expand'], label: 'ฝักแก่–เริ่มเก็บเกี่ยว', why: 'ระวังหนอนเจาะฝักและความชื้นสูงที่ทำให้ฝักเสียคุณภาพ', basis: 'draft' }
];
