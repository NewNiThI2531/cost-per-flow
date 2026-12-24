import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Pool } from "@neondatabase/serverless";

function detUuid(key) {
  const hash = crypto.createHash("sha256").update(`salaryflow:${key}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

const seedMeta = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), "scripts/seed-data.json"), "utf8")
);

const ACC = {
  krungsri: "c7e47c63-a970-4777-afb9-60278e575f11",
  kkp: "03c0f4fb-cdfe-404a-a91a-df999568e927",
  fern: "e7a521f2-59f3-4498-a7c5-df69d40effa3",
  ktb: "f2e0267e-e610-477e-ab93-2d85fe3cd219",
  kpocket: "c785ea9d-f4db-4900-a065-bba5ff595865",
  make: "ad883a1a-b0a8-4c24-a24a-ad82aa18f944",
};

const SEASY_PLAN_ID = "ee23044b-6a58-498b-a05f-364e187425fd";

// Exact cell-by-cell numbers from the raw Excel workbook (January  through December)
const MONTH_SPECS = [
  {
    key: "2027-01",
    bts: [56, 20, 280, "ค่ารถเพิ่มเติม 280"],
    foodMonThu: [0, 0, 0],
    foodOther: [260, 31],
    room: 2500, fern: 0, supplies: 0,
    trip: [2900, "ศุกร์ 8,15,22,29 (4×100) + สุดสัปดาห์ 5 สัปดาห์ × 500"],
    shopee: [920, "เพิ่มค่า Cerave เข้ามาแล้ว (430 บวกเพิ่มเป็น 920)"],
    busHome: 300, busName: "ค่ารถกลับ กทม",
    secondary: [
      ["savings_invest", "ฝาก + กยศ", 700, ACC.ktb, true, ""],
      ["personal_wants", "กิน (เพิ่ม)", 400, ACC.kkp, false, "ไปใส่ใน KKP แยก Pocket"],
      ["installments", "จ่ายบัตรเครดิต KPlus", 660, ACC.kpocket, false, ""],
      ["installments", "เสื้อ Mercedes | KTC", 160, ACC.make, false, ""],
      ["installments", "ค่าช้อปปี้ seasy cash", 900, ACC.make, false, ""],
      ["personal_wants", "iCloud+", 35, ACC.make, false, ""],
      ["installments", "ของขวัญปีใหม่ (KTC)", 200, ACC.make, false, "ตัดบิลรอบ 17 ม.ค. ไปจ่าย 1 ก.พ."],
      ["personal_wants", "ใช้ที่บ้าน", 400, ACC.kpocket, false, "โอนไปไว้ใน KKP ตั้งโอนวันละ 200 7 วัน (26-2)"],
      ["personal_wants", "ค่ารถไปวิ่ง", 240, ACC.make, false, ""],
      ["personal_wants", "สำรองอาทิตย์ละ 200", 800, ACC.make, false, ""],
      ["installments", "KTC Eveandboy & Adidas", 240, ACC.make, false, "เสื้อ Adidas รอที่ฟ้าอีก 300 มาจ่าย KTC 200 อีก 100 เก็บใส่ใน Make"],
    ],
  },
  {
    key: "2027-02",
    bts: [56, 20, 280, ""],
    foodMonThu: [0, 0, 0],
    foodOther: [260, 31],
    room: 3000, fern: 0, supplies: 500,
    trip: [2400, "ศุกร์ 5,12,19,26 + สุดสัปดาห์ 4 สัปดาห์"],
    shopee: [380, "เพิ่มค่าเมาส์ 60"],
    busHome: 500, busName: "ค่ารถกลับบ้าน",
    secondary: [
      ["savings_invest", "ฝาก + กยศ", 1000, ACC.ktb, true, ""],
      ["personal_wants", "กิน (เพิ่ม)", 1000, ACC.kkp, false, ""],
      ["installments", "จ่ายบัตรเครดิต", 660, ACC.kpocket, false, ""],
      ["personal_wants", "ใช้ที่บ้าน", 240, ACC.make, false, ""],
      ["installments", "ค่าช้อปปี้ seasy cash", 860, ACC.make, false, "จากเดิม 800 เพิ่มเป็น 860 ผ่อน 12 เดือน (1 ก.พ. 70 - 1 ม.ค. 71)", SEASY_PLAN_ID],
      ["personal_wants", "ซื้อของ", 240, ACC.make, false, ""],
      ["personal_wants", "iCloud+", 35, ACC.make, false, ""],
      ["personal_wants", "เสื้อ Mercedes", 160, ACC.make, false, ""],
      ["personal_wants", "ค่ารถไปวิ่ง", 240, ACC.make, false, ""],
      ["personal_wants", "สำรองอาทิตย์ละ 200", 800, ACC.make, false, ""],
    ],
  },
  {
    key: "2027-03",
    bts: [56, 23, 112, ""],
    foodMonThu: [0, 0, 0],
    foodOther: [260, 28],
    room: 2500, fern: 500, supplies: 500,
    trip: [2400, "ศุกร์ 5,12,19,26 + สุดสัปดาห์ 4 สัปดาห์"],
    shopee: [380, "เพิ่มค่าเมาส์ 60"],
    busHome: 0, busName: "ค่ารถกลับบ้าน",
    secondary: [
      ["savings_invest", "ฝาก", 1000, ACC.ktb, true, ""],
      ["personal_wants", "กิน (เพิ่ม)", 1300, ACC.kkp, false, ""],
      ["installments", "จ่ายบัตรเครดิต", 660, ACC.kpocket, false, ""],
      ["personal_wants", "เสื้อ Mercedes", 160, ACC.make, false, ""],
      ["installments", "ค่าช้อปปี้ seasy cash", 800, ACC.make, false, ""],
      ["personal_wants", "ซื้อของ", 300, ACC.make, false, ""],
      ["personal_wants", "iCloud+", 35, ACC.make, false, ""],
      ["installments", "กดเงิน SEasy", 60, ACC.make, false, "กดมา 5-600 จ่ายงวดแรก 1 ก.พ. 70 ถึง 1 ม.ค. 71", SEASY_PLAN_ID],
      ["personal_wants", "ค่ารถไปวิ่ง", 240, ACC.make, false, ""],
      ["personal_wants", "สำรองอาทิตย์ละ 200", 1000, ACC.make, false, ""],
    ],
  },
  {
    key: "2027-04",
    bts: [56, 19, 236, ""],
    foodMonThu: [0, 280, 0],
    foodOther: [260, 31],
    room: 2500, fern: 500, supplies: 500,
    trip: [2500, "ศุกร์ 2,9,16,23,30 (5×100) + สุดสัปดาห์ 4 สัปดาห์ × 500"],
    shopee: [380, "เพิ่มค่าเมาส์ 60"],
    busHome: 0, busName: "ค่ารถกลับบ้าน",
    secondary: [
      ["savings_invest", "ฝาก", 1000, ACC.ktb, true, ""],
      ["personal_wants", "กิน (เพิ่ม)", 1000, ACC.kkp, false, ""],
      ["installments", "จ่ายบัตรเครดิต", 660, ACC.kpocket, false, ""],
      ["personal_wants", "iCloud+", 35, ACC.make, false, ""],
      ["installments", "ค่าช้อปปี้ seasy cash", 700, ACC.make, false, ""],
      ["personal_wants", "เสื้อ Mercedes", 160, ACC.make, false, ""],
      ["personal_wants", "ซื้อของ", 400, ACC.make, false, ""],
      ["personal_wants", "Youtube Pre.", 170, ACC.make, false, ""],
      ["installments", "กดเงิน SEasy", 60, ACC.make, false, "ผ่อน 12 เดือน", SEASY_PLAN_ID],
      ["personal_wants", "ค่ารถไปวิ่ง", 240, ACC.make, false, ""],
      ["personal_wants", "สำรองอาทิตย์ละ 200", 800, ACC.make, false, ""],
    ],
  },
  {
    key: "2027-05",
    bts: [56, 20, 280, ""],
    foodMonThu: [0, 280, 0],
    foodOther: [260, 30],
    room: 2500, fern: 500, supplies: 500,
    trip: [2900, "ศุกร์ 7,14,21,28 + สุดสัปดาห์ 5 สัปดาห์"],
    shopee: [400, "เพิ่มค่าเมาส์ 60"],
    busHome: 0, busName: "ค่ารถกลับบ้าน",
    secondary: [
      ["savings_invest", "ฝาก", 1000, ACC.ktb, true, ""],
      ["personal_wants", "กิน (เพิ่ม)", 1000, ACC.kkp, false, ""],
      ["installments", "จ่ายบัตรเครดิต", 660, ACC.kpocket, false, ""],
      ["personal_wants", "iCloud+", 35, ACC.make, false, ""],
      ["installments", "ค่าช้อปปี้ seasy cash", 700, ACC.make, false, ""],
      ["personal_wants", "ซื้อของ", 400, ACC.make, false, ""],
      ["personal_wants", "เสื้อ Mercedes", 160, ACC.make, false, ""],
      ["installments", "กดเงิน SEasy", 60, ACC.make, false, "ผ่อน 12 เดือน", SEASY_PLAN_ID],
      ["personal_wants", "ค่ารถไปวิ่ง", 240, ACC.make, false, ""],
      ["personal_wants", "สำรองอาทิตย์ละ 200", 800, ACC.make, false, ""],
    ],
  },
  {
    key: "2027-06",
    bts: [56, 23, 212, ""],
    foodMonThu: [1, 280, 7],
    foodOther: [260, 24],
    room: 2500, fern: 500, supplies: 500,
    trip: [2000, ""],
    shopee: [100, "เพิ่มค่าเมาส์ 60"],
    busHome: 0, busName: "ค่ารถกลับบ้าน",
    secondary: [
      ["savings_invest", "ฝาก (กยศ 750 + ฝาก 250)", 1000, ACC.ktb, true, "กยศ 750 / ฝาก 250"],
      ["personal_wants", "กิน (เพิ่ม)", 1000, ACC.kkp, false, ""],
      ["installments", "จ่ายบัตรเครดิต", 660, ACC.kpocket, false, ""],
      ["personal_wants", "ใช้ที่บ้าน", 500, ACC.make, false, ""],
      ["installments", "ค่าช้อปปี้ seasy cash", 700, ACC.make, false, ""],
      ["personal_wants", "เสื้อ Mercedes", 160, ACC.make, false, ""],
      ["personal_wants", "ซื้อของ", 400, ACC.make, false, ""],
      ["installments", "กดเงิน SEasy", 60, ACC.make, false, "ผ่อน 12 เดือน", SEASY_PLAN_ID],
      ["personal_wants", "ค่ารถไปวิ่ง", 100, ACC.make, false, ""],
      ["personal_wants", "สำรองอาทิตย์ละ 200", 1500, ACC.make, false, ""],
    ],
  },
  {
    key: "2027-07",
    bts: [56, 22, 268, ""],
    foodMonThu: [1, 280, 7],
    foodOther: [260, 24],
    room: 2500, fern: 500, supplies: 500,
    trip: [2000, ""],
    shopee: [100, "เพิ่มค่าเมาส์ 60"],
    busHome: 0, busName: "ค่ารถกลับบ้าน",
    secondary: [
      ["savings_invest", "ฝาก", 1000, ACC.ktb, true, ""],
      ["personal_wants", "กิน (เพิ่ม)", 1000, ACC.kkp, false, ""],
      ["installments", "จ่ายบัตรเครดิต", 140, ACC.kpocket, false, ""],
      ["personal_wants", "ใช้ที่บ้าน", 500, ACC.make, false, ""],
      ["installments", "ค่าช้อปปี้ seasy cash", 700, ACC.make, false, ""],
      ["personal_wants", "เสื้อ Mercedes", 160, ACC.make, false, ""],
      ["personal_wants", "ซื้อของ", 400, ACC.make, false, ""],
      ["personal_wants", "Youtube Pre.", 170, ACC.make, false, ""],
      ["installments", "กดเงิน SEasy", 60, ACC.make, false, "ผ่อน 12 เดือน", SEASY_PLAN_ID],
      ["personal_wants", "ค่ารถไปวิ่ง", 100, ACC.make, false, ""],
      ["personal_wants", "สำรองอาทิตย์ละ 200", 1500, ACC.make, false, ""],
    ],
  },
  ...["2027-08", "2027-09"].map((key) => ({
    key,
    bts: [56, 22, 268, ""],
    foodMonThu: [1, 280, 7],
    foodOther: [260, 24],
    room: 2500, fern: 500, supplies: 500,
    trip: [2000, ""],
    shopee: [100, "เพิ่มค่าเมาส์ 60"],
    busHome: 0, busName: "ค่ารถกลับบ้าน",
    secondary: [
      ["savings_invest", "ฝาก", 1000, ACC.ktb, true, ""],
      ["personal_wants", "กิน (เพิ่ม)", 1000, ACC.kkp, false, ""],
      ["installments", "จ่ายบัตรเครดิต", 140, ACC.kpocket, false, ""],
      ["personal_wants", "ใช้ที่บ้าน", 500, ACC.make, false, ""],
      ["installments", "ค่าช้อปปี้ seasy cash", 700, ACC.make, false, ""],
      ["personal_wants", "ซื้อของ", 400, ACC.make, false, ""],
      ["personal_wants", "เสื้อ Mercedes", 160, ACC.make, false, ""],
      ["installments", "กดเงิน SEasy", 60, ACC.make, false, "ผ่อน 12 เดือน", SEASY_PLAN_ID],
      ["personal_wants", "ค่ารถไปวิ่ง", 100, ACC.make, false, ""],
      ["personal_wants", "สำรองอาทิตย์ละ 200", 1500, ACC.make, false, ""],
    ],
  })),
  ...["2027-10", "2027-11", "2027-12"].map((key) => ({
    key,
    bts: [56, 22, 268, ""],
    foodMonThu: [1, 280, 7],
    foodOther: [260, 24],
    room: 2500, fern: 500, supplies: 500,
    trip: [2000, ""],
    shopee: [100, "เพิ่มค่าเมาส์ 60"],
    busHome: 0, busName: "ค่ารถกลับบ้าน",
    secondary: [
      ["savings_invest", "ฝาก", 1000, ACC.ktb, true, ""],
      ["personal_wants", "กิน (เพิ่ม)", 1000, ACC.kkp, false, ""],
      ["installments", "จ่ายบัตรเครดิต", 140, ACC.kpocket, false, ""],
      ["personal_wants", "ใช้ที่บ้าน", 500, ACC.make, false, ""],
      ["installments", "ค่าช้อปปี้ seasy cash", 700, ACC.make, false, ""],
      ["personal_wants", "ซื้อของ", 400, ACC.make, false, ""],
      ["personal_wants", "Youtube Pre.", 170, ACC.make, false, ""],
      ["installments", "กดเงิน SEasy", 60, ACC.make, false, "ผ่อน 12 เดือน", SEASY_PLAN_ID],
      ["personal_wants", "ค่ารถไปวิ่ง", 100, ACC.make, false, ""],
      ["personal_wants", "สำรองอาทิตย์ละ 200", 1500, ACC.make, false, ""],
    ],
  })),
];

async function main() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("Missing DATABASE_URL. Run with: node --env-file=.env.local scripts/import-seed.mjs");
  }
  const targetUsername = process.env.IMPORT_USERNAME?.trim() || "new010";
  const pool = new Pool({ connectionString });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const userRes = await client.query(
      `SELECT id FROM users WHERE username = $1 LIMIT 1`,
      [targetUsername]
    );
    if (userRes.rows.length === 0) {
      throw new Error(`User "${targetUsername}" not found in users table.`);
    }
    const userId = userRes.rows[0].id;
    console.log(`Re-importing EXACT raw Excel 2027 dataset for user: ${targetUsername} (${userId})`);

    // Replace existing user rows cleanly inside the transaction
    await client.query(`DELETE FROM transactions WHERE user_id = $1`, [userId]);
    await client.query(`DELETE FROM budget_items WHERE user_id = $1`, [userId]);
    await client.query(`DELETE FROM installment_plans WHERE user_id = $1`, [userId]);
    await client.query(`DELETE FROM months WHERE user_id = $1`, [userId]);
    await client.query(`DELETE FROM accounts WHERE user_id = $1`, [userId]);

    for (const acc of seedMeta.accounts) {
      await client.query(
        `INSERT INTO accounts (id, user_id, name, description, bank, account_number, type, color, is_default_transfer, sort_order, updated_at)
         VALUES ($1, $2, $3, $4, $3, '', $5, $6, true, $7, NOW())`,
        [acc.id, userId, acc.name, acc.description, acc.type, acc.color, acc.sort_order]
      );
    }

    for (const plan of seedMeta.installment_plans) {
      await client.query(
        `INSERT INTO installment_plans (id, user_id, name, monthly_amount, start_month, total_installments, current_term, merchant, account_id, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, 1, 'Shopee SEasyCash', $7, NOW())`,
        [plan.id, userId, plan.name, plan.monthly_amount, plan.start_month, plan.total_installments, plan.account_id]
      );
    }

    console.log("\nMonth   | Gross   | PVD | SSO | Transfers | Net    | Excel  | Diff");
    console.log("--------|---------|-----|-----|-----------|--------|--------|-----");

    let totalItems = 0;
    let allMatched = true;

    for (const m of seedMeta.months) {
      const spec = MONTH_SPECS.find((s) => s.key === m.month_key);
      if (!spec) throw new Error(`Missing spec for ${m.month_key}`);

      await client.query(
        `INSERT INTO months (id, user_id, month_key, year, salary, travel_allowance, pvd_enabled, pvd_rate_pct, sso_auto_deduct, sso_rate_pct, sso_cap, cycle_label, notes, schedule_json, checked_accounts_json, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, 5, $9, $10, $11, $12::jsonb, '[]'::jsonb, NOW())`,
        [
          m.id, userId, m.month_key, m.year, m.salary, m.travel_allowance,
          m.pvd_enabled, m.pvd_rate_pct, m.sso_auto_deduct, m.cycle_label,
          m.notes, JSON.stringify(m.schedule_json),
        ]
      );

      const items = [];
      const addItem = (row) => items.push(row);

      addItem({
        id: detUuid(`${m.month_key}:main:bts`),
        kind: "main", category: "living_food", name: "ค่า BTS",
        formulaType: "daily", amount: 0, unit: spec.bts[0], qty: spec.bts[1], extra: spec.bts[2],
        accountId: ACC.kpocket, note: spec.bts[3], isSaving: false, isSso: false, atSource: false, enabled: true, sort: 10,
      });
      if (spec.foodMonThu[0] === 1) {
        addItem({
          id: detUuid(`${m.month_key}:main:food-monthu`),
          kind: "main", category: "living_food", name: "กินวันทำงาน (จันทร์/พฤหัส)",
          formulaType: "daily", amount: 0, unit: spec.foodMonThu[1], qty: spec.foodMonThu[2], extra: 0,
          accountId: ACC.krungsri, note: "", isSaving: false, isSso: false, atSource: false, enabled: true, sort: 20,
        });
      }
      addItem({
        id: detUuid(`${m.month_key}:main:food-other`),
        kind: "main", category: "living_food", name: "กินวันทำงาน (วันอื่นๆ)",
        formulaType: "daily", amount: 0, unit: spec.foodOther[0], qty: spec.foodOther[1], extra: 0,
        accountId: ACC.krungsri, note: "", isSaving: false, isSso: false, atSource: false, enabled: true, sort: 30,
      });
      addItem({
        id: detUuid(`${m.month_key}:main:net`),
        kind: "main", category: "fixed_bills", name: "ค่าเน็ต",
        formulaType: "fixed", amount: 400, unit: 400, qty: 1, extra: 0,
        accountId: ACC.make, note: "", isSaving: false, isSso: false, atSource: false, enabled: true, sort: 40,
      });
      addItem({
        id: detUuid(`${m.month_key}:main:room`),
        kind: "main", category: "fixed_bills", name: "ค่าห้อง",
        formulaType: "fixed", amount: spec.room, unit: spec.room, qty: 1, extra: 0,
        accountId: ACC.fern, note: "", isSaving: false, isSso: false, atSource: false, enabled: true, sort: 50,
      });
      if (spec.fern > 0) {
        addItem({
          id: detUuid(`${m.month_key}:main:fern`),
          kind: "main", category: "fixed_bills", name: "คืน เฟิน",
          formulaType: "fixed", amount: spec.fern, unit: spec.fern, qty: 1, extra: 0,
          accountId: ACC.fern, note: "", isSaving: false, isSso: false, atSource: false, enabled: true, sort: 60,
        });
      }
      if (spec.supplies > 0) {
        addItem({
          id: detUuid(`${m.month_key}:main:supplies`),
          kind: "main", category: "personal_wants", name: "ค่าของใช้",
          formulaType: "fixed", amount: spec.supplies, unit: spec.supplies, qty: 1, extra: 0,
          accountId: ACC.make, note: "", isSaving: false, isSso: false, atSource: false, enabled: true, sort: 70,
        });
      }
      addItem({
        id: detUuid(`${m.month_key}:main:trip`),
        kind: "main", category: "trip_weekend", name: "สำรอง เที่ยว",
        formulaType: "fixed", amount: spec.trip[0], unit: spec.trip[0], qty: 1, extra: 0,
        accountId: ACC.kkp, note: spec.trip[1], isSaving: false, isSso: false, atSource: false, enabled: true, sort: 80,
      });
      addItem({
        id: detUuid(`${m.month_key}:main:shopee`),
        kind: "main", category: "personal_wants", name: "ค่าช็อปปี้",
        formulaType: "fixed", amount: spec.shopee[0], unit: spec.shopee[0], qty: 1, extra: 0,
        accountId: ACC.make, note: spec.shopee[1], isSaving: false, isSso: false, atSource: false, enabled: true, sort: 90,
      });
      addItem({
        id: detUuid(`${m.month_key}:main:sso`),
        kind: "secondary", category: "source_deduction", name: "ประกันสังคม (หัก ณ ที่จ่าย)",
        formulaType: "fixed", amount: 875, unit: 875, qty: 1, extra: 0,
        accountId: ACC.ktb, note: "หักอัตโนมัติ ณ ที่จ่าย 875 บาท", isSaving: false, isSso: true, atSource: true, enabled: true, sort: 100,
      });
      addItem({
        id: detUuid(`${m.month_key}:main:sso-extra`),
        kind: "main", category: "fixed_bills", name: "ประกันสังคม ส่วนเพิ่ม (โอนกรุงไทย)",
        formulaType: "fixed", amount: 100, unit: 100, qty: 1, extra: 0,
        accountId: ACC.ktb, note: "ส่วนเพิ่มจาก 875 โอนเข้ากรุงไทย", isSaving: false, isSso: false, atSource: false, enabled: true, sort: 105,
      });
      if (spec.busHome > 0) {
        addItem({
          id: detUuid(`${m.month_key}:main:bus-home`),
          kind: "main", category: "living_food", name: spec.busName,
          formulaType: "fixed", amount: spec.busHome, unit: spec.busHome, qty: 1, extra: 0,
          accountId: ACC.kpocket, note: "", isSaving: false, isSso: false, atSource: false, enabled: true, sort: 110,
        });
      }

      spec.secondary.forEach((sec, idx) => {
        const [category, name, amount, accountId, isSaving, note, planId] = sec;
        addItem({
          id: detUuid(`${m.month_key}:sec:${idx}:${name}`),
          kind: "secondary", category, name,
          formulaType: "fixed", amount, unit: amount, qty: 1, extra: 0,
          accountId, note: note || "", isSaving: Boolean(isSaving), isSso: false, atSource: false,
          enabled: amount > 0, sort: 200 + idx * 10, installmentPlanId: planId || null,
        });
      });

      let ssoSum = 0;
      let transferSum = 0;
      for (const it of items) {
        totalItems += 1;
        await client.query(
          `INSERT INTO budget_items
            (id, month_id, user_id, kind, category, name, formula_type, amount, unit, qty, extra, pct, account_id, note, is_saving, is_sso, deducted_at_source, enabled, sort_order, installment_plan_id, is_transferred, updated_at)
           VALUES
            ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0, $12, $13, $14, $15, $16, $17, $18, $19, false, NOW())`,
          [
            it.id, m.id, userId, it.kind, it.category, it.name, it.formulaType,
            it.amount, it.unit, it.qty, it.extra, it.accountId, it.note,
            it.isSaving, it.isSso, it.atSource, it.enabled, it.sort, it.installmentPlanId || null,
          ]
        );
        if (!it.enabled) continue;
        const val = it.formulaType === "daily" ? it.unit * it.qty + it.extra : it.amount;
        if (it.isSso) ssoSum += val;
        else transferSum += val;
      }

      const pvd = m.pvd_enabled ? Math.round(m.salary * (m.pvd_rate_pct / 100) * 100) / 100 : 0;
      const net = m.salary - pvd - ssoSum - transferSum;
      const excelDiff = net - m.expected_net;
      if (excelDiff !== 0) allMatched = false;

      console.log(
        `${m.month_key} | ${String(m.salary).padStart(7)} | ${String(pvd).padStart(3)} | ${String(ssoSum).padStart(3)} | ${String(transferSum).padStart(9)} | ${String(net).padStart(6)} | ${String(m.expected_net).padStart(6)} | ${excelDiff}`
      );
    }

    if (!allMatched) {
      throw new Error("Reconciliation mismatch against Excel expected net values! Rolling back.");
    }

    await client.query("COMMIT");
    console.log(`\nDONE: 100% exact match with Excel on all 12 months! Seeded ${totalItems} budget items.`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("IMPORT_FAILED:", err);
  process.exit(1);
});
