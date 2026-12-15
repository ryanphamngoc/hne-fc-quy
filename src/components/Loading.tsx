"use client";
import { useEffect, useState } from "react";
import Ball from "./Ball";

/** Màn chờ lần đầu mở web: quả bóng nảy trên sân, mờ dần khi dữ liệu về. */
export function Splash({ ready, error }: { ready: boolean; error?: string | null }) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => setGone(true), 480);
    return () => clearTimeout(t);
  }, [ready]);
  if (gone) return null;
  return (
    <div className={"splash" + (ready ? " out" : "")} role="status" aria-live="polite" aria-busy={!ready}>
      <div className="sp-stage" aria-hidden="true">
        <Ball className="sp-ball" label="" />
        <span className="sp-shadow" />
      </div>
      <b className="sp-name">HNE FC<small>Est. 2019</small></b>
      <span className="sp-msg">{error ? "Mạng chậm, đang thử lại…" : "Đang tải quỹ đội…"}</span>
      <span className="sp-bar" aria-hidden="true"><i /></span>
    </div>
  );
}

/** Khung xương lấp lánh thay cho chữ "Đang tải…" khi chuyển trang. */
export function Skeleton({ kind = "page" }: { kind?: "page" | "me" | "admin" }) {
  return (
    <section className="panel on" aria-busy="true" aria-label="Đang tải">
      {kind === "page" && <div className="card sk-hero"><i className="sk w40" /><i className="sk h48 w70" /><i className="sk w55" /><div className="sk-row"><i className="sk tile" /><i className="sk tile" /></div></div>}
      {kind === "me" && <div className="card"><div className="sk-row"><i className="sk av" /><div className="sk-col"><i className="sk w60" /><i className="sk w40" /></div></div><i className="sk w100" /><i className="sk w100" /><i className="sk w70" /></div>}
      {kind === "admin" && <div className="card"><div className="sk-row"><i className="sk chip" /><i className="sk chip" /><i className="sk chip" /><i className="sk chip" /></div><i className="sk w100" /><i className="sk w100" /><i className="sk w100" /></div>}
      <div className="card"><i className="sk w40" /><i className="sk w100" /><i className="sk w85" /><i className="sk w100" /></div>
    </section>
  );
}
