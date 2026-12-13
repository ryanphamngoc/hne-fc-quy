"use client";
import Link from "next/link";
import BankCard from "@/components/BankCard";
import { activeMembers, inQ, outQ, paidMap, useFund } from "@/components/Fund";
import { I } from "@/components/icons";
import { dm, fk, fmt, qLabel, qShift, qShort, sum } from "@/lib/util";

export default function Overview() {
  const { pub, q } = useFund();
  if (!pub) return <section className="panel on"><div className="card"><p className="hint">Đang tải…</p></div></section>;
  const s = pub.settings;
  const act = activeMembers(pub);
  const pm = paidMap(pub, q);
  const paid = act.filter((m) => pm.has(m.id));
  const target = act.length * (Number(s.fee) || 0);
  const got = sum([...pm.values()], (d) => d.amt);
  const rows = [3, 2, 1, 0].map((k) => qShift(q, -k)).map((x) => ({ q: x, t: inQ(pub, x), c: outQ(pub, x) }));
  const mx = Math.max(1, ...rows.map((r) => Math.max(r.t, r.c)));
  const recent = pub.expenses.slice(0, 5);

  return (
    <section className="panel on">
      <div className="ph"><div><h2>Tổng quan <small>{qLabel(q)}</small></h2><p className="hint">Quỹ của cả đội, minh bạch cho mọi người.</p></div></div>
      <div className="grid2">
        <div className="card">
          <div className="ch"><I n="heart" /><h3>Tiến độ quỹ {qShort(q)}</h3></div>
          <div className="due">{fmt(got)}</div>
          <div className="hint">trên mục tiêu {fmt(target)} · {fk(s.fee)}/người</div>
          <div className="prog"><i style={{ width: `${target ? Math.min(100, (got / target) * 100) : 0}%` }} /></div>
          <div className="hint">{paid.length ? `Cảm ơn ${paid.length} anh em đã đóng quỹ:` : "Chưa có ai đóng quỹ quý này."}</div>
          <div className="namechips">{paid.map((m) => <span className="nc" key={m.id}>{m.name}</span>)}</div>
        </div>
        <div className="card">
          <div className="ch"><I n="bank" /><h3>Đóng quỹ cho đội</h3></div>
          <BankCard s={s} content={`HNE ${qShort(q)}`} />
          <p className="priv"><I n="user" /><span>Thủ quỹ sẽ gửi mỗi người một link riêng để xem đúng số tiền cần đóng. Xem ở tab <Link href="/cua-toi" style={{ color: "inherit", fontWeight: 600 }}>Của tôi</Link>.</span></p>
        </div>
      </div>
      <div className="grid2">
        <div className="card">
          <div className="ch"><h3>Thu và chi 4 quý</h3></div>
          <div className="flow">
            {rows.map((r) => (
              <div className="fq" key={r.q}>
                <b>{qShort(r.q)}</b>
                <div className="bars">
                  <div className="fb t"><i style={{ width: `${(r.t / mx) * 80}%` }} /><span>{fk(r.t)}</span></div>
                  <div className="fb c"><i style={{ width: `${(r.c / mx) * 80}%` }} /><span>{fk(r.c)}</span></div>
                </div>
              </div>
            ))}
          </div>
          <div className="legend"><span><i />Thu</span><span><i />Chi</span></div>
        </div>
        <div className="card">
          <div className="ch"><I n="receipt" /><h3>Chi gần đây</h3><Link className="btn g sm sp" href="/thu-chi">Xem hết</Link></div>
          {recent.length ? recent.map((e) => (
            <div className="kv" key={e.id}><span>{dm(e.date)} · {e.cat}{e.note ? " · " + e.note : ""}</span><b>{fmt(e.amt)}</b></div>
          )) : <p className="hint">Chưa có khoản chi.</p>}
        </div>
      </div>
    </section>
  );
}
