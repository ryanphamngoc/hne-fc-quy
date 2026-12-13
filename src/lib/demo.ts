import type { AdminData } from "./types";
import { qOf, qShift, today } from "./util";

/** Dữ liệu mẫu cho chế độ demo (khi chưa cấu hình Supabase). Không phải dữ liệu thật. */
export function demoData(): AdminData {
  const q = qOf(today());
  const pq = qShift(q, -1);
  const t = today();
  const names: [string, number][] = [["Tân", 10], ["Hùng", 7], ["Minh", 9], ["Đức", 4], ["Quang", 1], ["Long", 11], ["Phong", 8], ["Sơn", 3]];
  const members = names.map(([name, shirt_no], i) => ({
    id: `m${i}`, name, shirt_no, shirt_size: ["M", "L", "XL"][i % 3], active: i !== 7, token: `00000000-0000-4000-8000-00000000000${i}`,
  }));
  return {
    settings: {
      team: "HNE FC", fee: 500000, opening: 0, bank_name: "Vietcombank", bank_no: "0123456789", bank_holder: "THU QUY HNE FC",
      bank_bin: null,
      fine_types: [{ k: "Đi muộn", a: 20000 }, { k: "Vắng không báo", a: 50000 }, { k: "Thẻ vàng", a: 20000 }, { k: "Thẻ đỏ", a: 50000 }],
      categories: ["Tiền sân", "Nước uống", "Trọng tài", "Áo đấu", "Liên hoan", "Khác"],
    },
    members,
    dues: [
      ...members.slice(0, 7).map((m) => ({ id: `d${m.id}p`, member_id: m.id, quarter: pq, amount: 500000, paid_on: t })),
      { id: "d1", member_id: "m0", quarter: q, amount: 500000, paid_on: t },
      { id: "d2", member_id: "m1", quarter: q, amount: 500000, paid_on: t },
      { id: "d3", member_id: "m4", quarter: q, amount: 500000, paid_on: t },
    ],
    fines: [
      { id: "f1", member_id: "m2", reason: "Thẻ vàng", amount: 20000, fined_on: t, paid: false, paid_on: null },
      { id: "f2", member_id: "m3", reason: "Đi muộn", amount: 20000, fined_on: t, paid: true, paid_on: t },
      { id: "f3", member_id: "m2", reason: "Vắng không báo", amount: 50000, fined_on: t, paid: false, paid_on: null },
    ],
    expenses: [
      { id: "e1", spent_on: t, category: "Tiền sân", amount: 1200000, note: "4 trận" },
      { id: "e2", spent_on: t, category: "Nước uống", amount: 180000, note: "" },
      { id: "e3", spent_on: t, category: "Trọng tài", amount: 400000, note: "" },
    ],
    bank: {
      cfg: { enabled: true, webhook_key: "demo-key-khong-dung-that" },
      txns: [
        { id: 3, ext_id: "9003", amount: 500000, content: "MBVCB.88123.CHUYEN QUY DOI BONG", txn_at: `${t}T10:12:00+07:00`, status: "unmatched", member_id: null, quarter: null, applied: [], leftover: 0, note: "Không có mã HNE<số áo>" },
        { id: 2, ext_id: "9002", amount: 300000, content: "HNE9 Q1 27", txn_at: `${t}T09:40:00+07:00`, status: "unmatched", member_id: "m2", quarter: null, applied: [], leftover: 0, note: "Thiếu tiền cho quỹ" },
        { id: 1, ext_id: "9001", amount: 500000, content: "HNE10 Q1 27 CK", txn_at: `${t}T08:05:00+07:00`, status: "matched", member_id: "m0", quarter: q, applied: [{ type: "due", q, amt: 500000 }], leftover: 0, note: "" },
      ],
    },
  };
}
