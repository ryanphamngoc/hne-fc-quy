import { NextResponse } from "next/server";

/**
 * Vercel Cron gọi route này mỗi ngày (xem vercel.json) để Supabase gói Free
 * luôn có hoạt động và không tự "ngủ" sau 7 ngày.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ ok: false, reason: "missing env" }, { status: 500 });
  const r = await fetch(`${url}/rest/v1/rpc/keepalive`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: "{}",
    cache: "no-store",
  });
  return NextResponse.json({ ok: r.ok, status: r.status, at: new Date().toISOString() });
}
