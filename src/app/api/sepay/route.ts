import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Webhook SePay: mỗi lần tài khoản quỹ nhận tiền, SePay POST giao dịch vào đây.
 * Cấu hình trên my.sepay.vn: Kiểu chứng thực = API Key, giá trị = "Khoá webhook" trong Quản lý → Chuyển khoản.
 * Việc kiểm tra khoá + khớp mã HNE<số áo> + ghi quỹ/phạt nằm trong hàm Postgres bank_ingest.
 */
export async function POST(req: Request) {
  if (!URL_ || !KEY) return NextResponse.json({ success: false, message: "not configured" }, { status: 503 });
  const auth = req.headers.get("authorization") ?? "";
  const key = auth.replace(/^(apikey|bearer)\s+/i, "").trim();
  if (!key) return NextResponse.json({ success: false, message: "missing key" }, { status: 401 });

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ success: false, message: "invalid json" }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ success: false, message: "invalid payload" }, { status: 400 });

  const r = await fetch(`${URL_}/rest/v1/rpc/bank_ingest`, {
    method: "POST",
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_key: key, p: body }),
    cache: "no-store",
  });
  if (!r.ok) {
    const t = await r.text();
    if (/unauthorized/i.test(t)) return NextResponse.json({ success: false, message: "unauthorized" }, { status: 401 });
    console.error("bank_ingest failed", r.status, t.slice(0, 300));
    return NextResponse.json({ success: false, message: "error" }, { status: 500 });
  }
  const result = await r.json().catch(() => ({}));
  return NextResponse.json({ success: true, result }, { status: 200 });
}

export async function GET() {
  return NextResponse.json({ ok: true, hint: "SePay webhook endpoint — dùng POST" });
}
