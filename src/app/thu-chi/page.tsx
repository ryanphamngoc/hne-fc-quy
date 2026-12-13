"use client";
import { useState } from "react";
import { useFund } from "@/components/Fund";
import { I } from "@/components/icons";
import BillBtn from "@/components/Bill";
import { dm, fmt, norm, qLabel, qOf, sum } from "@/lib/util";

export default function Ledger() {
  const { pub, q, ledger } = useFund();
  const [scope, setScope] = useState<"q" | "all">("q");
  const [s, setS] = useState("");
  const [more, setMore] = useState(false);
  if (!pub) return null;

  const exp = pub.expenses.filter((e) => qOf(e.date) === q);
  const by: Record<string, number> = {};
  exp.forEach((e) => (by[e.cat] = (by[e.cat] || 0) + e.amt));
  const mx = Math.max(1, ...Object.values(by));
  const ns = norm(s);
  const all = ledger.filter((x) => scope === "all" || qOf(x.date) === q).filter((x) => !ns || norm(x.t + " " + x.who).includes(ns)).reverse();
  const list = more ? all : all.slice(0, 15);

  return (
    <section className="panel on">
      <div className="ph"><div><h2>Thu chi <small>{qLabel(q)}</small></h2><p className="hint">Mọi khoản vào ra của quỹ, kèm số dư sau từng giao dịch.</p></div></div>
      <div className="card">
        <div className="ch"><h3>Chi theo hạng mục</h3></div>
        {exp.length ? (
          <>
            {Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, a]) => (
              <div className="cat" key={k}><span>{k}</span><span className="b"><i style={{ width: `${(a / mx) * 100}%` }} /></span><span className="amt" style={{ fontSize: 15 }}>{fmt(a)}</span></div>
            ))}
            <div className="tot"><span>Tổng chi</span><span>{fmt(sum(exp, (e) => e.amt))}</span></div>
          </>
        ) : <p className="hint">Quý này chưa có khoản chi.</p>}
      </div>
      <div className="tools">
        <label className="search"><I n="search" /><input type="search" value={s} onChange={(e) => { setS(e.target.value); setMore(false); }} placeholder="Tìm tên, hạng mục…" aria-label="Tìm trong sổ thu chi" /></label>
        <div className="chips">
          <button className="chip" aria-pressed={scope === "q"} onClick={() => setScope("q")}>Quý này</button>
          <button className="chip" aria-pressed={scope === "all"} onClick={() => setScope("all")}>Tất cả</button>
        </div>
      </div>
      <div className="list">
        {list.length ? list.map((x, i) => (
          <div className="row" key={i}>
            <span className={"lg " + (x.a < 0 ? "out" : "in")} aria-hidden="true">{x.a < 0 ? "−" : "+"}</span>
            <span className="who"><b>{x.t}{x.who ? " · " + x.who : ""}</b><small>{dm(x.date)} · số dư {fmt(x.bal)}</small></span>
            <BillBtn paths={x.bills} title={x.t} />
            <span className={"amt" + (x.a < 0 ? "" : " plus")}>{x.a < 0 ? "−" : "+"}{fmt(Math.abs(x.a))}</span>
          </div>
        )) : <div className="empty">{s ? "Không tìm thấy." : "Chưa có giao dịch."}</div>}
        {all.length > list.length && <button className="more" onClick={() => setMore(true)}>Xem thêm {all.length - list.length} giao dịch</button>}
      </div>
    </section>
  );
}
