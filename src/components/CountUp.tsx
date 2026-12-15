"use client";
import { forwardRef, useEffect, useRef, useState } from "react";
import { fmt } from "@/lib/util";

/** Số tiền "nhảy" từ giá trị cũ sang mới (~0.9s) và loé sáng khi đổi. Lần đầu hiện thẳng, không chạy. */
const CountUp = forwardRef<HTMLSpanElement, { value: number; className?: string }>(function CountUp({ value, className }, ref) {
  const [shown, setShown] = useState(value);
  const [flash, setFlash] = useState<"" | "up" | "down">("");
  const prev = useRef(value);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; prev.current = value; setShown(value); return; }
    const from = prev.current, to = value;
    prev.current = value;
    if (from === to) return;
    setFlash(to > from ? "up" : "down");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setShown(to); const t = setTimeout(() => setFlash(""), 1200); return () => clearTimeout(t); }
    const t0 = performance.now(), dur = 900;
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      setShown(Math.round((from + (to - from) * e) / 1000) * 1000);
      if (k < 1) raf = requestAnimationFrame(step); else { setShown(to); setTimeout(() => setFlash(""), 700); }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span ref={ref} className={(className ? className + " " : "") + (flash ? `flash ${flash}` : "")}>{fmt(shown)}</span>;
});
export default CountUp;
