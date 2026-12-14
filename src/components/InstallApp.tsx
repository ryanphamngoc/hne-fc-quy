"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Sheet from "./Sheet";
import { I } from "./icons";
import { TOKEN_KEY } from "@/lib/util";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type Env = "ios" | "ios-inapp" | "android" | "android-inapp" | "desktop";

const detect = (): Env => {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const inapp = /FBAN|FBAV|FB_IAB|Messenger|Instagram|Zalo|Line\/|TikTok|; wv\)/i.test(ua);
  if (ios) return inapp ? "ios-inapp" : "ios";
  if (/Android/i.test(ua)) return inapp ? "android-inapp" : "android";
  return "desktop";
};

/** Nút "Thêm vào màn hình chính": Android/Chrome bật hộp cài đặt thật, iPhone hiện hướng dẫn (Safari không cho web tự cài). */
export default function InstallApp() {
  const path = usePathname();
  const [bip, setBip] = useState<BIP | null>(null);
  const [standalone, setStandalone] = useState(true); // ẩn cho tới khi biết chắc
  const [env, setEnv] = useState<Env>("desktop");
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const sa = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setStandalone(sa);
    setEnv(detect());
    try { setToken(localStorage.getItem(TOKEN_KEY)); } catch {}
    const onBip = (e: Event) => { e.preventDefault(); setBip(e as BIP); };
    const onInstalled = () => { setDone(true); setBip(null); setOpen(false); };
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onBip); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (standalone) return null;
  if (done) return <p className="installed"><I n="check" />Đã thêm HNE FC vào màn hình chính.</p>;

  const onMe = path?.startsWith("/me/");
  const install = async () => {
    if (bip) {
      await bip.prompt();
      const r = await bip.userChoice.catch(() => null);
      if (r?.outcome === "accepted") setDone(true);
      setBip(null);
      return;
    }
    setOpen(true);
  };

  return (
    <>
      <button type="button" className="btn y installbtn" onClick={install}><I n="download" />Thêm vào màn hình chính</button>
      <p className="installhint">Mở quỹ như một app, không cần gõ địa chỉ.</p>
      <Sheet title="Thêm HNE FC vào màn hình chính" open={open} onClose={() => setOpen(false)}>
        {!onMe && token && (
          <p className="priv"><I n="user" /><span>Muốn app mở thẳng vào khoản của bạn? <Link href={`/me/${token}`} onClick={() => setOpen(false)} style={{ color: "inherit", fontWeight: 700 }}>Mở trang của tôi</Link> rồi bấm nút này ở đó.</span></p>
        )}
        {env === "ios-inapp" || env === "android-inapp" ? (
          <ol className="steps big">
            <li>Bạn đang mở trong Zalo/Messenger, chỗ này không thêm được.</li>
            <li>Bấm <b>⋯</b> (góc trên) → <b>{env === "ios-inapp" ? "Mở bằng Safari" : "Mở bằng trình duyệt"}</b>.</li>
            <li>Trên trang vừa mở, kéo xuống cuối và bấm lại <b>Thêm vào màn hình chính</b>.</li>
          </ol>
        ) : env === "ios" ? (
          <ol className="steps big">
            <li>Bấm nút <b>Chia sẻ</b> <span className="kbd" aria-hidden="true"><I n="share" /></span> ở thanh dưới (hoặc trên) của Safari.</li>
            <li>Kéo xuống, chọn <b>Thêm vào MH chính</b> (Add to Home Screen).</li>
            <li>Bấm <b>Thêm</b>. Biểu tượng <b>HNE FC</b> sẽ nằm trên màn hình điện thoại.</li>
          </ol>
        ) : env === "android" ? (
          <ol className="steps big">
            <li>Bấm <b>⋮</b> (góc trên bên phải Chrome).</li>
            <li>Chọn <b>Thêm vào màn hình chính</b> hoặc <b>Cài đặt ứng dụng</b>.</li>
            <li>Bấm <b>Thêm/Cài đặt</b>. Biểu tượng <b>HNE FC</b> sẽ nằm trên màn hình điện thoại.</li>
          </ol>
        ) : (
          <ol className="steps big">
            <li>Mở trang này trên <b>điện thoại</b> (Safari trên iPhone, Chrome trên Android).</li>
            <li>Kéo xuống cuối trang, bấm <b>Thêm vào màn hình chính</b> và làm theo hướng dẫn.</li>
            <li>Trên máy tính Chrome/Edge: bấm biểu tượng <b>Cài đặt</b> ở cuối thanh địa chỉ.</li>
          </ol>
        )}
      </Sheet>
    </>
  );
}
