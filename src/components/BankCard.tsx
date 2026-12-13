"use client";
import { useMemo } from "react";
import type { Settings } from "@/lib/types";
import { bankBin, qrCardPng, qrPath, transferText, vietqrPayload } from "@/lib/vietqr";
import { fmt } from "@/lib/util";
import { I } from "./icons";
import { useFund } from "./Fund";

export function CopyBtn({ value, label }: { value: string; label: string }) {
  const { toast } = useFund();
  return (
    <button
      className="btn g sm ib"
      aria-label={label}
      onClick={async () => {
        try { await navigator.clipboard.writeText(value); toast("Đã copy"); }
        catch { toast("Không copy được, hãy bấm giữ để chọn"); }
      }}
    >
      <I n="copy" />
    </button>
  );
}

/** Mã QR chuyển khoản (VietQR) + thông tin tài khoản. amount = 0 → người chuyển tự nhập số tiền. */
export default function BankCard({ s, amount = 0, content, showAdminHint }: { s: Settings; amount?: number; content: string; showAdminHint?: boolean }) {
  const text = transferText(content);
  const { toast, pub } = useFund();
  const payload = useMemo(() => {
    const bin = bankBin(s.bankName, s.bankBin);
    if (!bin || !s.bankNo) return null;
    try { return vietqrPayload({ bin, accountNo: s.bankNo, amount, content: text }); } catch { return null; }
  }, [s.bankName, s.bankBin, s.bankNo, amount, text]);
  const qr = useMemo(() => (payload ? qrPath(payload) : null), [payload]);

  /** Tải ảnh QR: trên điện thoại mở bảng chia sẻ (chọn "Lưu hình ảnh"), trên máy tính tải file PNG. */
  const download = async () => {
    if (!payload) return;
    try {
      const blob = await qrCardPng({
        payload,
        title: `${pub?.settings.team ?? "HNE FC"} · Quỹ đội`,
        holder: s.bankHolder.toUpperCase(),
        bankLine: `${s.bankName} · ${s.bankNo}`,
        amount: amount ? fmt(amount) : undefined,
        content: text,
      });
      const name = `QR-${text.replace(/\s+/g, "-")}.png`;
      const file = new File([blob], name, { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (/iPhone|iPad|Android/i.test(navigator.userAgent) && nav.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Mã QR chuyển khoản" });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast("Đã tải ảnh mã QR");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      toast("Không tải được ảnh, hãy chụp màn hình mã QR");
    }
  };

  if (!s.bankNo) return <p className="hint">Thủ quỹ chưa cập nhật số tài khoản.</p>;
  return (
    <>
      {qr ? (
        <>
          <div className="qrbox">
            <svg className="qr" viewBox={`-3 -3 ${qr.n + 6} ${qr.n + 6}`} role="img" aria-label="Mã QR chuyển khoản">
              <rect x="-3" y="-3" width={qr.n + 6} height={qr.n + 6} fill="#fff" />
              <path d={qr.d} fill="#000" />
            </svg>
            <div className="qrcap">
              <b>{s.bankHolder.toUpperCase()}</b>
              <span>{s.bankName} · {s.bankNo}</span>
              {amount > 0 && <b className="qramt">{fmt(amount)}</b>}
            </div>
          </div>
          <div className="qrdl"><button className="btn y sm" onClick={download}><I n="download" />Tải ảnh mã QR</button></div>
          <p className="hint" style={{ textAlign: "center", margin: "0 0 6px" }}>
            Mở app ngân hàng bất kỳ → Quét QR. {amount ? "Số tiền và nội dung đã điền sẵn." : "Nội dung đã điền sẵn, bạn tự nhập số tiền."} Tải ảnh về rồi mở app ngân hàng, chọn quét QR từ ảnh.
          </p>
        </>
      ) : showAdminHint ? (
        <p className="hint">Chưa tạo được QR: ghi đúng tên ngân hàng trong Cài đặt (VD: Vietcombank) hoặc điền mã BIN.</p>
      ) : null}
      <div className="kv"><span>Ngân hàng</span><b>{s.bankName || "—"}</b></div>
      <div className="kv"><span>Số tài khoản</span><b className="kvb"><span className="bankno">{s.bankNo}</span><CopyBtn value={s.bankNo} label="Copy số tài khoản" /></b></div>
      {s.bankHolder && <div className="kv"><span>Chủ tài khoản</span><b>{s.bankHolder}</b></div>}
      {amount > 0 && <div className="kv"><span>Số tiền</span><b>{fmt(amount)}</b></div>}
      <div className="kv"><span>Nội dung</span><b className="kvb">{text}<CopyBtn value={text} label="Copy nội dung chuyển khoản" /></b></div>
    </>
  );
}
