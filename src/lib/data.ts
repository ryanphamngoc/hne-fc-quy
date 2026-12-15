"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  AdminData, AdminDue, AdminExpense, AdminFine, AdminMember, AdminSettings, BankConfig, BankTxn, MeSnapshot, PublicSnapshot,
} from "./types";
import { demoData } from "./demo";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Chế độ demo: chưa cấu hình Supabase → chạy bằng dữ liệu mẫu trong bộ nhớ (để xem thử giao diện). */
export const isDemo = !URL_ || !KEY || process.env.NEXT_PUBLIC_DEMO === "1";

let client: SupabaseClient | null = null;
function sb() {
  if (!client) client = createClient(URL_!, KEY!, { auth: { persistSession: true, autoRefreshToken: true } });
  return client;
}

/** Nghe tín hiệu "sổ quỹ vừa đổi" (Supabase Realtime broadcast, kênh công khai hne-fund). Trả về hàm huỷ. */
export function subscribeFund(onChange: () => void, onStatus?: (live: boolean) => void): () => void {
  if (isDemo) return () => {};
  const ch = sb()
    .channel("hne-fund")
    .on("broadcast", { event: "changed" }, () => onChange())
    .subscribe((st) => onStatus?.(st === "SUBSCRIBED"));
  return () => { sb().removeChannel(ch); };
}

/* ------------------------- Bộ nhớ demo ------------------------- */
let mem: AdminData | null = null;
let demoAuthed = false;
const demo = () => (mem ??= demoData());
const uid = () => (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2));

function toPublic(d: AdminData): PublicSnapshot {
  const s = d.settings;
  return {
    settings: {
      team: s.team, fee: s.fee, opening: s.opening, bankName: s.bank_name, bankNo: s.bank_no,
      bankHolder: s.bank_holder, bankBin: s.bank_bin, categories: s.categories, fineTypes: s.fine_types, autoBank: !!d.bank.cfg?.enabled,
    },
    members: [...d.members]
      .sort((a, b) => (a.shirt_no ?? 999) - (b.shirt_no ?? 999) || a.name.localeCompare(b.name, "vi"))
      .map((m) => ({ id: m.id, name: m.name, no: m.shirt_no, size: m.shirt_size, active: m.active })),
    dues: d.dues.map((x) => ({ m: x.member_id, q: x.quarter, amt: x.amount, date: x.paid_on })),
    finesPaid: d.fines.filter((f) => f.paid).map((f) => ({ m: f.member_id, amt: f.amount, date: f.paid_on ?? f.fined_on })),
    expenses: [...d.expenses]
      .sort((a, b) => b.spent_on.localeCompare(a.spent_on))
      .map((e) => ({ id: e.id, date: e.spent_on, cat: e.category, amt: e.amount, note: e.note, bills: e.bills ?? [] })),
  };
}

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

/* ------------------------- Đọc công khai ------------------------- */
export async function fetchPublic(): Promise<PublicSnapshot> {
  if (isDemo) return structuredClone(toPublic(demo()));
  const { data, error } = await sb().rpc("public_snapshot");
  fail(error);
  return data as PublicSnapshot;
}

export async function fetchMe(token: string): Promise<MeSnapshot | null> {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return null;
  if (isDemo) {
    const d = demo();
    const m = d.members.find((x) => x.token === token);
    if (!m) return null;
    return structuredClone({
      member: { id: m.id, name: m.name, no: m.shirt_no, size: m.shirt_size, active: m.active },
      dues: d.dues.filter((x) => x.member_id === m.id).map((x) => ({ q: x.quarter, amt: x.amount, date: x.paid_on })).sort((a, b) => b.q.localeCompare(a.q)),
      fines: d.fines.filter((f) => f.member_id === m.id).map((f) => ({ reason: f.reason, amt: f.amount, date: f.fined_on, paid: f.paid, paidDate: f.paid_on })),
    });
  }
  const { data, error } = await sb().rpc("member_snapshot", { p_token: token });
  fail(error);
  return (data as MeSnapshot) ?? null;
}

/* ------------------------- Đăng nhập điều hành ------------------------- */
export async function currentEmail(): Promise<string | null> {
  if (isDemo) return demoAuthed ? "demo@hnefc.vn" : null;
  const { data } = await sb().auth.getSession();
  return data.session?.user.email ?? null;
}
export async function signIn(email: string, password: string) {
  if (isDemo) { demoAuthed = true; return; }
  const { error } = await sb().auth.signInWithPassword({ email, password });
  fail(error);
}
export async function signOut() {
  if (isDemo) { demoAuthed = false; return; }
  await sb().auth.signOut();
}
export async function isAdmin(): Promise<boolean> {
  if (isDemo) return demoAuthed;
  const { data, error } = await sb().rpc("is_admin");
  if (error) return false;
  return !!data;
}
export async function changePassword(password: string) {
  if (isDemo) return;
  const { error } = await sb().auth.updateUser({ password });
  fail(error);
}

/* ------------------------- Dữ liệu điều hành ------------------------- */
export async function fetchAdmin(): Promise<AdminData> {
  if (isDemo) return structuredClone(demo());
  const c = sb();
  const [s, m, du, f, e, bc, bt] = await Promise.all([
    c.from("settings").select("*").eq("id", 1).single(),
    c.from("members").select("id,name,shirt_no,shirt_size,active,token").order("shirt_no", { nullsFirst: false }),
    c.from("dues").select("id,member_id,quarter,amount,paid_on"),
    c.from("fines").select("id,member_id,reason,amount,fined_on,paid,paid_on").order("fined_on", { ascending: false }),
    c.from("expenses").select("id,spent_on,category,amount,note,bills").order("spent_on", { ascending: false }),
    c.from("bank_config").select("enabled,webhook_key").eq("id", 1).maybeSingle(),
    c.from("bank_txns").select("id,ext_id,amount,content,txn_at,status,member_id,quarter,applied,leftover,note").order("created_at", { ascending: false }).limit(80),
  ]);
  for (const r of [s, m, du, f, e]) fail(r.error);
  return {
    settings: s.data as AdminSettings,
    members: m.data as AdminMember[],
    dues: du.data as AdminDue[],
    fines: f.data as AdminFine[],
    expenses: e.data as AdminExpense[],
    // bảng chuyển khoản có thể chưa tạo (chưa chạy bank.sql) → không làm hỏng trang
    bank: { cfg: bc.error ? null : (bc.data as BankConfig | null), txns: bt.error ? [] : (bt.data as BankTxn[]) },
  };
}

/* ------------------------- Ảnh bill ------------------------- */
const BUCKET = "bills";
/** Đường dẫn trong bucket → URL ảnh công khai (demo: blob URL giữ nguyên). */
export function billUrl(path?: string | null) {
  if (!path) return null;
  if (/^(blob:|data:|https?:)/.test(path)) return path;
  if (isDemo) return null;
  return sb().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Thu nhỏ ảnh trước khi tải lên: cạnh dài tối đa 1600px, JPEG ~0.82 (bill chụp điện thoại 4–8MB → ~200–400KB). */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const g = cv.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    const out = await new Promise<Blob | null>((r) => cv.toBlob(r, "image/jpeg", 0.82));
    if (out) return out;
  } catch { /* trình duyệt không đọc được định dạng → gửi file gốc */ }
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Ảnh không hỗ trợ, hãy chọn JPG/PNG");
  if (file.size > 5 * 1024 * 1024) throw new Error("Ảnh quá 5MB");
  return file;
}

export async function uploadBill(file: File): Promise<string> {
  const blob = await shrink(file);
  if (isDemo) return URL.createObjectURL(blob);
  const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
  const path = `${new Date().toISOString().slice(0, 7)}/${uid()}.${ext}`;
  const { error } = await sb().storage.from(BUCKET).upload(path, blob, { contentType: blob.type || "image/jpeg", cacheControl: "31536000", upsert: false });
  fail(error);
  return path;
}

export async function removeBills(paths: string[]) {
  const ps = paths.filter((p) => p && !/^(blob:|data:|https?:)/.test(p));
  if (!ps.length || isDemo) return;
  await sb().storage.from(BUCKET).remove(ps);
}

const newKey = () => (uid() + uid()).replace(/-/g, "");

export const admin = {
  async bankAssign(id: number, member_id: string, quarter: string | null) {
    if (isDemo) { const t = demo().bank.txns.find((x) => x.id === id); if (t) { t.status = "matched"; t.member_id = member_id; t.quarter = quarter; } return; }
    const { data, error } = await sb().rpc("bank_assign", { p_id: id, p_member: member_id, p_quarter: quarter ?? "" });
    fail(error);
    const r = data as { ok: boolean; reason?: string };
    if (!r.ok) throw new Error(r.reason === "already" ? "Giao dịch đã được ghi trước đó" : r.reason === "nothing" ? "Không có khoản nào để ghi cho người này" : r.reason || "Không ghi được");
  },
  async bankSetStatus(id: number, status: "ignored" | "unmatched") {
    if (isDemo) { const t = demo().bank.txns.find((x) => x.id === id); if (t) t.status = status; return; }
    fail((await sb().from("bank_txns").update({ status }).eq("id", id)).error);
  },
  async bankEnable(enabled: boolean) {
    if (isDemo) { const d = demo(); d.bank.cfg = { ...(d.bank.cfg ?? { webhook_key: newKey() }), enabled }; return; }
    fail((await sb().from("bank_config").update({ enabled, updated_at: new Date().toISOString() }).eq("id", 1)).error);
  },
  async bankRotateKey() {
    if (isDemo) { const d = demo(); d.bank.cfg = { enabled: d.bank.cfg?.enabled ?? false, webhook_key: newKey() }; return; }
    fail((await sb().from("bank_config").update({ webhook_key: newKey(), updated_at: new Date().toISOString() }).eq("id", 1)).error);
  },
  async payDue(member_id: string, quarter: string, amount: number, paid_on: string) {
    if (isDemo) { const d = demo(); d.dues = d.dues.filter((x) => !(x.member_id === member_id && x.quarter === quarter)); d.dues.push({ id: uid(), member_id, quarter, amount, paid_on }); return; }
    fail((await sb().from("dues").upsert({ member_id, quarter, amount, paid_on }, { onConflict: "member_id,quarter" })).error);
  },
  async unpayDue(member_id: string, quarter: string) {
    if (isDemo) { const d = demo(); d.dues = d.dues.filter((x) => !(x.member_id === member_id && x.quarter === quarter)); return; }
    fail((await sb().from("dues").delete().eq("member_id", member_id).eq("quarter", quarter)).error);
  },
  async addFine(f: Omit<AdminFine, "id">) {
    if (isDemo) { demo().fines.unshift({ ...f, id: uid() }); return; }
    fail((await sb().from("fines").insert(f)).error);
  },
  async updateFine(id: string, patch: Partial<AdminFine>) {
    if (isDemo) { const x = demo().fines.find((y) => y.id === id); if (x) Object.assign(x, patch); return; }
    fail((await sb().from("fines").update(patch).eq("id", id)).error);
  },
  async deleteFine(id: string) {
    if (isDemo) { const d = demo(); d.fines = d.fines.filter((x) => x.id !== id); return; }
    fail((await sb().from("fines").delete().eq("id", id)).error);
  },
  async saveExpense(e: Omit<AdminExpense, "id"> & { id?: string }) {
    if (isDemo) {
      const d = demo();
      if (e.id) { const x = d.expenses.find((y) => y.id === e.id); if (x) Object.assign(x, e); }
      else d.expenses.unshift({ ...e, id: uid() });
      return;
    }
    const c = sb().from("expenses");
    if (e.id) { const { id, ...rest } = e; fail((await c.update(rest).eq("id", id)).error); }
    else fail((await c.insert(e)).error);
  },
  async deleteExpense(id: string) {
    if (isDemo) { const d = demo(); d.expenses = d.expenses.filter((x) => x.id !== id); return; }
    fail((await sb().from("expenses").delete().eq("id", id)).error);
  },
  async saveMember(m: { id?: string; name: string; shirt_no: number | null; shirt_size?: string | null; active?: boolean }) {
    if (isDemo) {
      const d = demo();
      if (m.id) { const x = d.members.find((y) => y.id === m.id); if (x) Object.assign(x, m); }
      else d.members.push({ id: uid(), token: uid(), active: true, ...m } as AdminMember);
      return;
    }
    const c = sb().from("members");
    if (m.id) { const { id, ...rest } = m; fail((await c.update(rest).eq("id", id)).error); }
    else fail((await c.insert({ name: m.name, shirt_no: m.shirt_no, shirt_size: m.shirt_size ?? null })).error);
  },
  async deleteMember(id: string) {
    if (isDemo) { const d = demo(); d.members = d.members.filter((x) => x.id !== id); return; }
    fail((await sb().from("members").delete().eq("id", id)).error);
  },
  async resetToken(id: string) {
    const token = uid();
    if (isDemo) { const x = demo().members.find((y) => y.id === id); if (x) x.token = token; return; }
    fail((await sb().from("members").update({ token }).eq("id", id)).error);
  },
  async saveSettings(s: AdminSettings) {
    if (isDemo) { demo().settings = s; return; }
    fail((await sb().from("settings").update({ ...s, updated_at: new Date().toISOString() }).eq("id", 1)).error);
  },
};
