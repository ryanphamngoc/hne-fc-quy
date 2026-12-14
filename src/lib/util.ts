export const fmt = (n: number | null | undefined) =>
  new Intl.NumberFormat("vi-VN").format(Math.round(Number(n) || 0)) + "đ";

export const fk = (n: number | null | undefined) => {
  const v = Math.round(Number(n) || 0);
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + "tr";
  if (a >= 1e3) return Math.round(v / 1e3) + "k";
  return v + "đ";
};

/** Ngày hôm nay theo giờ máy, dạng YYYY-MM-DD (không dùng toISOString để tránh lệch múi giờ). */
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const dm = (s?: string | null) => {
  if (!s) return "";
  const p = String(s).slice(0, 10).split("-");
  return `${p[2]}/${p[1]}`;
};

export const qOf = (s?: string | null) => {
  const p = String(s || today()).slice(0, 10).split("-").map(Number);
  return `${p[0]}-Q${Math.floor((p[1] - 1) / 3) + 1}`;
};
export const qLabel = (q: string) => {
  const [y, n] = q.split("-Q");
  return `Quý ${n}/${y}`;
};
export const qShort = (q: string) => {
  const [y, n] = q.split("-Q");
  return `Q${n}/${String(y).slice(2)}`;
};
export const qShift = (q: string, k: number) => {
  let [y, n] = q.split("-Q").map(Number);
  n += k;
  while (n > 4) { n -= 4; y++; }
  while (n < 1) { n += 4; y--; }
  return `${y}-Q${n}`;
};

export const sum = <T,>(a: T[], f: (x: T) => number | null | undefined) =>
  a.reduce((t, x) => t + (Number(f(x)) || 0), 0);

/** Bỏ dấu tiếng Việt, chữ thường — dùng cho tìm kiếm. */
export const norm = (s: unknown) =>
  String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");

export const fineColor = (r: string) => (/đỏ/i.test(r) ? "r" : /vàng/i.test(r) ? "y" : "g");

/** Khoá localStorage lưu link riêng của thành viên trên máy này. */
/** Nội dung chuyển khoản để hệ thống tự nhận ra: HNE<số áo> Q<quý> <yy> (vd HNE11 Q1 27); q = null → chỉ nộp phạt (HNE11 PHAT). */
export const payCode = (no: number | null | undefined, q: string | null) =>
  no == null ? null : q ? `HNE${no} Q${q.slice(-1)} ${q.slice(2, 4)}` : `HNE${no} PHAT`;

/** Tên đã chọn ở khối "Đóng quỹ cho đội" (máy chưa mở link riêng) */
export const PICK_KEY = "hne_pick_member";

export const TOKEN_KEY = "hne_me_token";

/** Quý đang thu quỹ: tháng đầu quý thì thu quý hiện tại, 2 tháng sau thì thu trước quý kế tiếp.
 *  VD: tháng 10 → Q4; tháng 11, 12 → Q1 năm sau. */
export const collectQ = (s?: string | null) => {
  const d = String(s || today()).slice(0, 10);
  const m = Number(d.split("-")[1]);
  return (m - 1) % 3 === 0 ? qOf(d) : qShift(qOf(d), 1);
};
