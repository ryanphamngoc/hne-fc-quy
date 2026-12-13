"use client";
import { useState } from "react";
import Sheet from "./Sheet";
import { I } from "./icons";
import { billUrl } from "@/lib/data";

/** Nút nhỏ "Bill" cạnh khoản chi → mở ảnh hoá đơn trong bảng kính. */
export default function BillBtn({ path, title }: { path?: string | null; title: string }) {
  const [open, setOpen] = useState(false);
  const url = billUrl(path);
  if (!url) return null;
  return (
    <>
      <button type="button" className="billbtn" onClick={(e) => { e.stopPropagation(); setOpen(true); }} aria-label={`Xem ảnh bill: ${title}`}>
        <I n="receipt" /><span className="bt">Bill</span>
      </button>
      <Sheet title={`Bill · ${title}`} open={open} onClose={() => setOpen(false)}>
        <div className="billview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={`Ảnh bill ${title}`} loading="lazy" />
        </div>
        <a className="btn g" href={url} target="_blank" rel="noopener noreferrer" style={{ width: "100%", justifyContent: "center", marginTop: 10 }}>Mở ảnh gốc</a>
      </Sheet>
    </>
  );
}
