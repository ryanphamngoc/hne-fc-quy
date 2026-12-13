"use client";
import { useLayoutEffect, useRef, useState } from "react";

/** Các cách viết tên từ đầy đủ đến gọn nhất, viết tắt dần từ trái sang, luôn giữ tên:
 *  "Phạm Ngọc Tân" → "P. Ngọc Tân" → "P. N. Tân";  "Đinh Công Tiến Anh" → "Đ. Công Tiến Anh" → "Đ. C. Tiến Anh" → "Đ. C. T. Anh". */
export function nameVariants(full: string): string[] {
  const w = full.trim().split(/\s+/).filter(Boolean);
  const ini = (s: string) => s.charAt(0).toUpperCase() + ".";
  const out = [w.join(" ")];
  for (let k = 1; k < w.length; k++) out.push([...w.slice(0, k).map(ini), ...w.slice(k)].join(" "));
  return out;
}

/** Hiện tên đầy đủ; nếu không vừa 1 dòng thì tự rút gọn dần (P. Ngọc Tân → P. N. Tân). */
export default function FitName({ name, className, as: Tag = "span" }: { name: string; className?: string; as?: "span" | "b" | "h3" }) {
  const ref = useRef<HTMLElement>(null);
  const vs = nameVariants(name);
  const [i, setI] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const keep = el.textContent;
      let pick = vs.length - 1;
      for (let k = 0; k < vs.length; k++) {
        el.textContent = vs[k];
        if (el.scrollWidth <= el.clientWidth + 1) { pick = k; break; }
      }
      el.textContent = keep;
      setI(pick);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el.parentElement ?? el);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => ro.disconnect();
  }, [name]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Tag ref={ref as never} className={"fitname" + (className ? " " + className : "")} title={i ? name : undefined} aria-label={i ? name : undefined}>
      {vs[Math.min(i, vs.length - 1)]}
    </Tag>
  );
}
