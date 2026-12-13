"use client";
import { useState } from "react";
import { activeMembers, paidMap, useFund } from "@/components/Fund";
import { I, Jersey } from "@/components/icons";
import { norm, qShort } from "@/lib/util";

export default function Roster() {
  const { pub, dueQ: q } = useFund();
  const [s, setS] = useState("");
  if (!pub) return null;
  const pm = paidMap(pub, q);
  const ns = norm(s);
  const ms = [...pub.members]
    .sort((a, b) => Number(!a.active) - Number(!b.active) || (a.no ?? 999) - (b.no ?? 999))
    .filter((m) => !ns || norm(m.name + " " + (m.no ?? "")).includes(ns));
  return (
    <section className="panel on">
      <div className="ph"><div><h2>Đội hình</h2><p className="hint">{activeMembers(pub).length} thành viên đang đá · dấu ✓ là đã đóng quỹ {qShort(q)}.</p></div></div>
      {(() => {
        const sz: Record<string, number> = {};
        activeMembers(pub).forEach((m) => { if (m.size) sz[m.size] = (sz[m.size] || 0) + 1; });
        const order = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"];
        const list = order.filter((k) => sz[k]);
        return list.length ? (
          <div className="card"><div className="ch"><h3>Size áo đội</h3><span className="sp hint" style={{ margin: 0 }}>{activeMembers(pub).length} người đang đá</span></div>
            <div className="sizes">{list.map((k) => <span key={k}>{k}<b>{sz[k]}</b></span>)}</div></div>
        ) : null;
      })()}
      <div className="tools"><label className="search"><I n="search" /><input type="search" value={s} onChange={(e) => setS(e.target.value)} placeholder="Tìm thành viên…" aria-label="Tìm thành viên" /></label></div>
      <div className="list">
        {ms.length ? ms.map((m) => (
          <div className="row" key={m.id}>
            <Jersey no={m.no} off={!m.active} />
            <span className="who"><b>{m.name}</b>{m.size ? <small>Size {m.size}</small> : null}</span>
            {!m.active ? <span className="pill wait">Tạm nghỉ</span> : pm.has(m.id) ? <span className="pill ok"><I n="check" />{qShort(q)}</span> : null}
          </div>
        )) : <div className="empty">{s ? "Không tìm thấy." : "Chưa có thành viên."}</div>}
      </div>
    </section>
  );
}
