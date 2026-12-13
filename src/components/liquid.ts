"use client";
import { useEffect, type RefObject } from "react";

/**
 * Hiệu ứng Liquid Glass bổ sung:
 *  - useLiquidLight(): vệt sáng trên viền kính xoay theo chuột (desktop) hoặc theo góc nghiêng (Android).
 *  - useRefraction(): kính khúc xạ ở mép (bẻ cong nền phía sau). Chỉ bật trên Chrome/Edge/Android
 *    vì Safari/iOS và Firefox chưa hỗ trợ bộ lọc SVG trong backdrop-filter; nơi khác giữ kính mờ thường.
 */

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function useLiquidLight() {
  useEffect(() => {
    if (reduced()) return;
    const root = document.documentElement;
    let raf = 0;
    let angle = 140;
    const apply = () => { raf = 0; root.style.setProperty("--la", angle.toFixed(1) + "deg"); };
    const queue = () => { if (!raf) raf = requestAnimationFrame(apply); };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const dx = e.clientX - window.innerWidth / 2;
      const dy = e.clientY - window.innerHeight / 2;
      angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90 + 180; // ánh sáng đến từ phía con trỏ
      queue();
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      angle = 140 + Math.max(-60, Math.min(60, e.gamma * 1.5)) - Math.max(-20, Math.min(20, (e.beta - 45) * 0.5));
      queue();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("deviceorientation", onTilt, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("deviceorientation", onTilt);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
}

const canRefract = () => {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod|Firefox|FxiOS/.test(ua)) return false;
  if (/Safari/.test(ua) && !/Chrome|Chromium|Edg|CriOS/.test(ua)) return false;
  return /Chrome|Chromium|Edg/.test(ua);
};

let defs: SVGSVGElement | null = null;
function ensureDefs() {
  if (defs && document.body.contains(defs)) return defs;
  defs = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  defs.setAttribute("width", "0");
  defs.setAttribute("height", "0");
  defs.setAttribute("aria-hidden", "true");
  defs.style.position = "absolute";
  document.body.appendChild(defs);
  return defs;
}

/** Bản đồ dịch chuyển: giữa xám trung tính (không lệch), mép đỏ/xanh làm nền bị kéo về như thấu kính. */
function mapUrl(w: number, h: number, r: number, edge: number) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>
<defs><linearGradient id='r' x1='100%' y1='0%' x2='0%' y2='0%'><stop offset='0%' stop-color='#000'/><stop offset='100%' stop-color='#f00'/></linearGradient>
<linearGradient id='b' x1='0%' y1='0%' x2='0%' y2='100%'><stop offset='0%' stop-color='#000'/><stop offset='100%' stop-color='#00f'/></linearGradient>
<filter id='f'><feGaussianBlur stdDeviation='${Math.max(4, edge / 2)}'/></filter></defs>
<rect width='${w}' height='${h}' fill='#000'/>
<rect width='${w}' height='${h}' rx='${r}' fill='url(#r)'/>
<rect width='${w}' height='${h}' rx='${r}' fill='url(#b)' style='mix-blend-mode:difference'/>
<rect x='${edge}' y='${edge}' width='${Math.max(1, w - edge * 2)}' height='${Math.max(1, h - edge * 2)}' rx='${Math.max(0, r - edge)}' fill='rgb(128,128,128)' filter='url(#f)'/>
</svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

let seq = 0;
export function useRefraction(ref: RefObject<HTMLElement | null>, opts: { radius: number; strength?: number; edge?: number; blur?: number }, ready = true) {
  useEffect(() => {
    const el = ref.current;
    if (!ready || !el || reduced() || !canRefract()) return;
    const id = `lgr${++seq}`;
    const NS = "http://www.w3.org/2000/svg";
    const filter = document.createElementNS(NS, "filter");
    filter.setAttribute("id", id);
    filter.setAttribute("color-interpolation-filters", "sRGB");
    const img = document.createElementNS(NS, "feImage");
    img.setAttribute("x", "0");
    img.setAttribute("y", "0");
    img.setAttribute("result", "map");
    const disp = document.createElementNS(NS, "feDisplacementMap");
    disp.setAttribute("in", "SourceGraphic");
    disp.setAttribute("in2", "map");
    disp.setAttribute("xChannelSelector", "R");
    disp.setAttribute("yChannelSelector", "B");
    disp.setAttribute("scale", String(-(opts.strength ?? 40)));
    filter.append(img, disp);
    ensureDefs().appendChild(filter);

    const blur = opts.blur ?? 10;
    const update = () => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (!w || !h) return;
      const r = Math.min(opts.radius, h / 2, w / 2);
      img.setAttribute("width", String(w));
      img.setAttribute("height", String(h));
      img.setAttribute("href", mapUrl(w, h, r, opts.edge ?? Math.min(18, h / 4)));
      el.style.backdropFilter = `blur(${blur}px) url(#${id}) saturate(185%)`;
      el.classList.add("refract");
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      ro.disconnect();
      filter.remove();
      el.style.backdropFilter = "";
      el.classList.remove("refract");
    };
  }, [ref, ready, opts.radius, opts.strength, opts.edge, opts.blur]);
}
