"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { I } from "@/components/icons";
import { isDemo } from "@/lib/data";
import { TOKEN_KEY } from "@/lib/util";

/** Tab "Của tôi": nếu máy này đã mở link riêng trước đó thì chuyển thẳng tới; nếu chưa thì hướng dẫn. */
export default function MyEntry() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    try { const t = localStorage.getItem(TOKEN_KEY); if (t) router.replace(`/me/${t}`); } catch {}
  }, [router]);

  const go = () => {
    const m = code.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (!m) { setErr("Mã không hợp lệ. Hãy dán nguyên link thủ quỹ gửi."); return; }
    router.push(`/me/${m[0].toLowerCase()}`);
  };

  return (
    <section className="panel on">
      <div className="ph"><div><h2>Của tôi</h2><p className="hint">Tình trạng đóng quỹ và phạt của riêng bạn.</p></div></div>
      <div className="card">
        <div className="ch"><I n="link" /><h3>Mở bằng link riêng</h3></div>
        <p className="hint" style={{ marginTop: 0 }}>Mỗi thành viên có một link riêng do thủ quỹ gửi qua Zalo. Bấm link đó là xem được số tiền cần đóng, mã QR và lịch sử của bạn. Lần sau vào tab này sẽ tự mở.</p>
        <div className="tools" style={{ marginTop: 12 }}>
          <label className="search" style={{ flexBasis: 260 }}><I n="link" /><input value={code} onChange={(e) => { setCode(e.target.value); setErr(""); }} placeholder="Dán link riêng của bạn vào đây" aria-label="Link riêng" /></label>
          <button className="btn y" onClick={go}>Mở</button>
        </div>
        {err && <p className="hint" style={{ color: "var(--red)" }}>{err}</p>}
        {isDemo && <p className="hint">Bản demo: thử link <a href="/me/00000000-0000-4000-8000-000000000002" style={{ color: "inherit", fontWeight: 600 }}>của Minh</a>.</p>}
        <p className="priv"><I n="lock" /><span>Người khác không xem được khoản của bạn nếu không có link này. Mất link thì nhắn thủ quỹ gửi lại.</span></p>
      </div>
    </section>
  );
}
