"use client";
import Link from "next/link";
import BankCard from "@/components/BankCard";
import { activeMembers, inQ, outQ, paidMap, useFund } from "@/components/Fund";
import { I } from "@/components/icons";
import { dm, fk, fmt, qLabel, qShort, sum } from "@/lib/util";

export default function Overview() {
  const { pub, q } = useFund();
  if (!pub) return <section className="panel on"><div className="card"><p className="hint">Đang tải…</p></div></section>;
  const s = pub.settings;
  const year = q.split("-Q")[0];

  // 2. Tiến độ quỹ quý đang xem
  const act = activeMembers(pub);
  const pm = paidMap(pub, q);
  const paid = act.filter((m) => pm.has(m.id));
  const target = act.length * (Number(s.fee) || 0);
  const got = sum([...pm.values()], (d) => d.amt);

  // 3. Thu và chi 4 quý của năm
  const rows = [1, 2, 3, 4].map((n) => `${year}-Q${n}`).map((x) => ({ q: x, t: inQ(pub, x), c: outQ(pub, x) }));
  const mx = Math.max(1, ...rows.map((r) => Math.max(r.t, r.c)));

  // 4. Tổng kết năm
  const inYear = (d: string) => d.slice(0, 4) === year;
  const duesY = sum(pub.dues.filter((d) => d.q.startsWith(year)), (d) => d.amt);
  const finesY = sum(pub.finesPaid.filter((f) => inYear(f.date)), (f) => f.amt);
  const expY = pub.expenses.filter((e) => inYear(e.date));
  const outY = sum(expY, (e) => e.amt);
  const byCat: Record<string, number> = {};
  expY.forEach((e) => (byCat[e.cat] = (byCat[e.cat] || 0) + e.amt));
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const cmx = Math.max(1, ...cats.map((c) => c[1]));

  const recent = pub.expenses.slice(0, 5);

  return (
    <section className="panel on">
      <div className="ph"><div><h2>Tổng quan <small>{qLabel(q)}</small></h2><p className="hint">Quỹ của cả đội, minh bạch cho mọi người.</p></div></div>

      {/* 1. Chi gần đây */}
      <div className="card">
        <div className="ch"><I n="receipt" /><h3>Chi gần đây</h3><Link className="btn g sm sp" href="/thu-chi">Xem hết</Link></div>
        {recent.length ? recent.map((e) => (
          <div className="kv" key={e.id}><span>{dm(e.date)} · {e.cat}{e.note ? " · " + e.note : ""}</span><b>{fmt(e.amt)}</b></div>
        )) : <p className="hint">Chưa có khoản chi.</p>}
      </div>

      {/* 2. Tiến độ quỹ + Đóng quỹ cho đội */}
      <div className="grid2">
        <div className="card">
          <div className="ch"><I n="heart" /><h3>Tiến độ quỹ {qShort(q)}</h3></div>
          <div className="due">{fmt(got)}</div>
          <div className="hint">trên mục tiêu {fmt(target)} · {fk(s.fee)}/người</div>
          <div className="prog"><i style={{ width: `${target ? Math.min(100, (got / target) * 100) : 0}%` }} /></div>
          <div className="hint">{paid.length ? `Cảm ơn ${paid.length}/${act.length} anh em đã đóng quỹ:` : "Chưa có ai đóng quỹ quý này."}</div>
          <div className="namechips">{paid.map((m) => <span className="nc" key={m.id}>{m.name}</span>)}</div>
        </div>
        <div className="card">
          <div className="ch"><I n="bank" /><h3>Đóng quỹ cho đội</h3></div>
          <BankCard s={s} content={`HNE ${qShort(q)}`} />
          <p className="priv"><I n="user" /><span>Thủ quỹ sẽ gửi mỗi người một link riêng để xem đúng số tiền cần đóng. Xem ở tab <Link href="/cua-toi" style={{ color: "inherit", fontWeight: 600 }}>Của tôi</Link>.</span></p>
        </div>
      </div>

      {/* 3. Thu và chi năm nay */}
      <div className="card">
        <div className="ch"><h3>Thu và chi năm {year}</h3></div>
        <div className="flow">
          {rows.map((r) => (
            <div className="fq" key={r.q}>
              <b>Q{r.q.slice(-1)}</b>
              <div className="bars">
                <div className="fb t"><i style={{ width: `${(r.t / mx) * 80}%` }} /><span>{fk(r.t)}</span></div>
                <div className="fb c"><i style={{ width: `${(r.c / mx) * 80}%` }} /><span>{fk(r.c)}</span></div>
              </div>
            </div>
          ))}
        </div>
        <div className="legend"><span><i />Thu (quỹ + phạt đã nộp)</span><span><i />Chi</span></div>
      </div>

      {/* 4. Tổng kết năm */}
      <div className="card">
        <div className="ch"><h3>Tổng kết năm {year}</h3></div>
        <div className="stat3" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))" }}>
          <div><b className="plus">{fk(duesY)}</b><span>Thu quỹ</span></div>
          <div><b className="plus">{fk(finesY)}</b><span>Thu phạt</span></div>
          <div><b>{fk(outY)}</b><span>Đã chi</span></div>
          <div><b className={duesY + finesY - outY >= 0 ? "plus" : "minus"}>{fk(duesY + finesY - outY)}</b><span>Chênh lệch thu − chi</span></div>
        </div>
        <h3 style={{ fontSize: 16, margin: "4px 0 6px" }}>Chi theo hạng mục</h3>
        {cats.length ? cats.map(([k, a]) => (
          <div className="cat" key={k}><span>{k}</span><span className="b"><i style={{ width: `${(a / cmx) * 100}%` }} /></span><span className="amt" style={{ fontSize: 15 }}>{fmt(a)}</span></div>
        )) : <p className="hint">Năm nay chưa có khoản chi.</p>}
      </div>
    </section>
  );
}
