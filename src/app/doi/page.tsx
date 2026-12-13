"use client";
import { useState } from "react";
import FitName from "@/components/FitName";
import { activeMembers, paidMap, useFund } from "@/components/Fund";
import { I, Jersey } from "@/components/icons";
import { norm, qShort } from "@/lib/util";

type F = "all" | "on" | "off";
type P = "any" | "paid" | "wait";

export default function Roster() {
  const { pub, dueQ: q } = useFund();
  const [s, setS] = useState("");
  const [f, setF] = useState<F>("all");
  const [ps, setPs] = useState<P>("any");
  if (!pub) return null;
  const pm = paidMap(pub, q);
  const ns = norm(s);
  const nOn = pub.members.filter((m) => m.active).length;
  const nOff = pub.members.length - nOn;
  const nPaid = pub.members.filter((m) => m.active && pm.has(m.id)).length;
  const nWait = nOn - nPaid;
  const ms = [...pub.members]
    .sort((a, b) => Number(!a.active) - Number(!b.active) || (a.no ?? 999) - (b.no ?? 999))
    .filter((m) => f === "all" || (f === "on" ? m.active : !m.active))
    // lọc theo quỹ: chỉ xét người đang đá (người tạm nghỉ không phải đóng)
    .filter((m) => ps === "any" || (m.active && (ps === "paid" ? pm.has(m.id) : !pm.has(m.id))))
    .filter((m) => !ns || norm(m.name + " " + (m.no ?? "")).includes(ns));

  const sz: Record<string, number> = {};
  activeMembers(pub).forEach((m) => { if (m.size) sz[m.size] = (sz[m.size] || 0) + 1; });
  const sizes = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"].filter((k) => sz[k]);

  return (
    <section className="panel on">
      <div className="ph"><div><h2>Đội hình</h2><p className="hint">{nOn} thành viên đang đá · dấu ✓ là đã đóng quỹ {qShort(q)}.</p></div></div>
      <div className="tools">
        <label className="search"><I n="search" /><input type="search" value={s} onChange={(e) => setS(e.target.value)} placeholder="Tìm thành viên…" aria-label="Tìm thành viên" /></label>
        <div className="chips" role="group" aria-label="Lọc thành viên">
          {([["all", "Tất cả", pub.members.length], ["on", "Đang đá", nOn], ["off", "Tạm nghỉ", nOff]] as const).map(([k, l, n]) => (
            <button key={k} className="chip" aria-pressed={f === k} onClick={() => { setF(k); if (k === "off") setPs("any"); }}>{l} · {n}</button>
          ))}
        </div>
        <div className="chips" role="group" aria-label={`Lọc theo quỹ ${qShort(q)}`}>
          {([["any", `Quỹ ${qShort(q)}`, null], ["paid", "Đã đóng", nPaid], ["wait", "Chờ đóng", nWait]] as const).map(([k, l, n]) => (
            <button key={k} className="chip" aria-pressed={ps === k} onClick={() => { setPs(k); if (k !== "any" && f === "off") setF("all"); }}>{l}{n !== null ? ` · ${n}` : ""}</button>
          ))}
        </div>
      </div>
      <div className="list">
        {ms.length ? ms.map((m) => (
          <div className="row" key={m.id}>
            <Jersey no={m.no} off={!m.active} />
            <span className="who"><FitName as="b" name={m.name} />{m.size ? <small>Size {m.size}</small> : null}</span>
            {!m.active ? <span className="pill wait">Tạm nghỉ</span> : pm.has(m.id) ? <span className="pill ok"><I n="check" />{qShort(q)}</span> : null}
          </div>
        )) : <div className="empty">{s ? "Không tìm thấy." : ps === "wait" ? `Cả đội đã đóng quỹ ${qShort(q)} 🎉` : ps === "paid" ? `Chưa có ai đóng quỹ ${qShort(q)}.` : f === "off" ? "Không có ai tạm nghỉ." : "Chưa có thành viên."}</div>}
      </div>
      {sizes.length ? (
        <div className="card" style={{ marginTop: 14 }}><div className="ch"><h3>Size áo đội</h3><span className="sp hint" style={{ margin: 0 }}>{nOn} người đang đá</span></div>
          <div className="sizes">{sizes.map((k) => <span key={k}>{k}<b>{sz[k]}</b></span>)}</div></div>
      ) : null}
    </section>
  );
}
