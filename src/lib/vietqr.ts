import qrcode from "qrcode-generator";
import { norm } from "./util";

/** Mã BIN Napas của các ngân hàng phổ biến (để tạo VietQR từ tên ngân hàng). */
const BINS: Record<string, string> = {
  vietcombank: "970436", vcb: "970436", techcombank: "970407", tcb: "970407", mb: "970422", mbbank: "970422",
  vpbank: "970432", acb: "970416", bidv: "970418", vietinbank: "970415", tpbank: "970423", agribank: "970405",
  sacombank: "970403", vib: "970441", shb: "970443", hdbank: "970437", ocb: "970448", msb: "970426",
  seabank: "970440", eximbank: "970431", lpbank: "970449", namabank: "970428", cake: "546034", timo: "963388",
};

export const bankBin = (bankName: string, explicit?: string | null) =>
  explicit ? String(explicit) : BINS[norm(bankName).replace(/[^a-z]/g, "")] ?? null;

const tlv = (id: string, v: string) => id + String(v.length).padStart(2, "0") + v;

function crc16(t: string) {
  let c = 0xffff;
  for (let i = 0; i < t.length; i++) {
    c ^= t.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) { c = c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1; c &= 0xffff; }
  }
  return c.toString(16).toUpperCase().padStart(4, "0");
}

/** Nội dung chuyển khoản: không dấu, chữ hoa, tối đa 25 ký tự. */
export const transferText = (t: string) =>
  norm(t).toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim().slice(0, 25);

/** Chuỗi VietQR (chuẩn EMVCo/Napas 247). amount = 0 → QR tĩnh, người chuyển tự nhập số tiền. */
export function vietqrPayload(opts: { bin: string; accountNo: string; amount?: number; content?: string }) {
  const no = opts.accountNo.replace(/\s/g, "");
  let p = tlv("00", "01") + tlv("01", opts.amount ? "12" : "11");
  p += tlv("38", tlv("00", "A000000727") + tlv("01", tlv("00", opts.bin) + tlv("01", no)) + tlv("02", "QRIBFTTA"));
  p += tlv("53", "704");
  if (opts.amount) p += tlv("54", String(Math.round(opts.amount)));
  p += tlv("58", "VN");
  if (opts.content) p += tlv("62", tlv("08", opts.content));
  p += "6304";
  return p + crc16(p);
}

/** Trả về path SVG của mã QR (mỗi ô 1 đơn vị) và số ô mỗi cạnh. */
export function qrPath(text: string) {
  const q = qrcode(0, "M");
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return { d, n };
}

/** Vẽ thẻ QR chuyển khoản thành ảnh PNG (để tải về / chia sẻ). */
export async function qrCardPng(opts: { payload: string; title: string; holder: string; bankLine: string; amount?: string; content: string }): Promise<Blob> {
  const q = qrcode(0, "M");
  q.addData(opts.payload);
  q.make();
  const n = q.getModuleCount();
  const W = 900, pad = 70, qrSize = W - pad * 2, cell = qrSize / (n + 6);
  const H = pad + 80 + qrSize + 40 + 60 + 44 + (opts.amount ? 70 : 0) + 60 + pad;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
  const font = '-apple-system,BlinkMacSystemFont,"Segoe UI","Inter",Roboto,sans-serif';
  g.textAlign = "center"; g.fillStyle = "#1d1d1f";
  g.font = `700 40px ${font}`; g.fillText(opts.title, W / 2, pad + 40);
  const top = pad + 80;
  g.fillStyle = "#000";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect(pad + (x + 3) * cell, top + (y + 3) * cell, Math.ceil(cell), Math.ceil(cell));
  let y = top + qrSize + 40;
  g.fillStyle = "#1d1d1f"; g.font = `700 36px ${font}`; g.fillText(opts.holder, W / 2, (y += 30));
  g.fillStyle = "#3a3a3c"; g.font = `400 30px ${font}`; g.fillText(opts.bankLine, W / 2, (y += 50));
  if (opts.amount) { g.fillStyle = "#1d1d1f"; g.font = `700 46px ${font}`; g.fillText(opts.amount, W / 2, (y += 66)); }
  g.fillStyle = "#3a3a3c"; g.font = `500 28px ${font}`; g.fillText("Nội dung: " + opts.content, W / 2, (y += 56));
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
}
