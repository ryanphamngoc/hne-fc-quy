"use client";
import { useRef, useState } from "react";
import Sheet from "./Sheet";
import { I } from "./icons";
import { billUrl } from "@/lib/data";

/** Nút "Bill" cạnh khoản chi → mở bộ ảnh hoá đơn (vuốt ngang khi có nhiều ảnh). */
export default function BillBtn({ paths, title }: { paths?: string[] | null; title: string }) {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const urls = (paths ?? []).map(billUrl).filter((u): u is string => !!u);
  if (!urls.length) return null;
  const n = urls.length;
  const go = (k: number) => {
    const t = track.current; if (!t) return;
    const j = Math.max(0, Math.min(n - 1, k));
    t.scrollTo({ left: j * t.clientWidth, behavior: "smooth" });
  };
  return (
    <>
      <button type="button" className="billbtn" onClick={(e) => { e.stopPropagation(); setI(0); setOpen(true); }} aria-label={`Xem ${n} ảnh bill: ${title}`}>
        <I n="receipt" /><span className="bt">Bill{n > 1 ? ` · ${n}` : ""}</span>{n > 1 && <span className="bn">{n}</span>}
      </button>
      <Sheet title={`Bill · ${title}${n > 1 ? ` (${i + 1}/${n})` : ""}`} open={open} onClose={() => setOpen(false)}>
        <div className="billview">
          <div className="billtrack" ref={track} onScroll={(e) => { const t = e.currentTarget; setI(Math.round(t.scrollLeft / Math.max(1, t.clientWidth))); }}>
            {urls.map((u, k) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={u} src={u} alt={`Ảnh bill ${k + 1}/${n}`} loading={k ? "lazy" : "eager"} />
            ))}
          </div>
          {n > 1 && (
            <>
              <button type="button" className="bnav l" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Ảnh trước"><I n="chev" className="l" /></button>
              <button type="button" className="bnav r" onClick={() => go(i + 1)} disabled={i === n - 1} aria-label="Ảnh sau"><I n="chev" /></button>
              <div className="bdots" aria-hidden="true">{urls.map((u, k) => <i key={u} className={k === i ? "on" : ""} />)}</div>
            </>
          )}
        </div>
        <a className="btn g" href={urls[i]} target="_blank" rel="noopener noreferrer" style={{ width: "100%", justifyContent: "center", marginTop: 10 }}>Mở ảnh gốc{n > 1 ? ` ${i + 1}` : ""}</a>
      </Sheet>
    </>
  );
}
