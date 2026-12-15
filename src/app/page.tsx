"use client";
import Link from "next/link";
import FitName from "@/components/FitName";
import CountUp from "@/components/CountUp";
import { useEffect, useRef, useState, type ReactNode } from "react";
import BankCard from "@/components/BankCard";
import BillBtn from "@/components/Bill";
import { activeMembers, inQ, outQ, paidMap, useFund } from "@/components/Fund";
import { I, Jersey } from "@/components/icons";
import { fetchMe, isDemo } from "@/lib/data";
import { useRefraction } from "@/components/liquid";
import type { MeSnapshot } from "@/lib/types";
import { dm, fk, fmt, payCode, PICK_KEY, qOf, qShift, qShort, sum, today, TOKEN_KEY } from "@/lib/util";

/** Bố cục Tổng quan
 *  Phone (1 cột, theo thứ tự cần biết):  Số dư → Khoản của tôi → Chi gần đây → Tiến độ quỹ → Đóng quỹ → Thu chi năm → Tổng kết năm
 *  Desktop (2 cột): trái = tiền đi đâu (chi gần đây, thu chi năm, tổng kết); phải = việc cần làm (tiến độ, đóng quỹ)
 */
export default function Overview() {
  const { pub, q, balance, dueQ, live } = useFund();
  const [me, setMe] = useState<{ token: string; data: MeSnapshot } | null>(null);
  const [showBank, setShowBank] = useState(false);
  // Máy chưa mở link riêng: cho chọn tên để QR có mã HNE<số áo> (chỉ dùng dữ liệu công khai)
  const [pick, setPick] = useState("");
  useEffect(() => { try { setPick(localStorage.getItem(PICK_KEY) || ""); } catch {} }, []);
  const choose = (id: string) => { setPick(id); try { if (id) localStorage.setItem(PICK_KEY, id); else localStorage.removeItem(PICK_KEY); } catch {} };
  // Quý đang xem trong khối "Thu quỹ" — chỉ để xem lại, không đổi quý đang thu của cả trang
  const [viewQ, setViewQ] = useState<string | null>(null);
  const balRef = useRef<HTMLSpanElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  useRefraction(heroRef, { radius: 30, strength: 36, blur: 14 }, !!pub);

  useEffect(() => {
    let t: string | null = null;
    try { t = localStorage.getItem(TOKEN_KEY); } catch {}
    if (t) fetchMe(t).then((d) => d && setMe({ token: t!, data: d })).catch(() => {});
  }, [pub]);

  useEffect(() => {
    const el = balRef.current;
    if (!el) return;
    el.style.fontSize = "";
    let f = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth + 1 && f > 26) { f -= 2; el.style.fontSize = f + "px"; }
  }, [balance, pub]);

  if (!pub) return <section className="panel on"><div className="card"><p className="hint">Đang tải…</p></div></section>;
  const s = pub.settings;
  const year = q.split("-Q")[0];
  const act = activeMembers(pub);
  const pm = paidMap(pub, dueQ);
  const paid = act.filter((m) => pm.has(m.id));
  const vq = viewQ ?? dueQ;
  const vpm = paidMap(pub, vq);
  // người đóng sớm nhất lên đầu
  const vpaid = act.filter((m) => vpm.has(m.id))
    .sort((a, b) => { const x = vpm.get(a.id)!, y = vpm.get(b.id)!; return (x.date || "").localeCompare(y.date || "") || (x.at || "").localeCompare(y.at || "") || a.name.localeCompare(b.name, "vi"); });
  const target = act.length * (Number(s.fee) || 0);
  const got = sum([...vpm.values()], (d) => d.amt);
  const pct = target ? Math.min(100, (got / target) * 100) : 0;
  const vState = vq === dueQ ? (dueQ === qOf(today()) ? "Đang thu quỹ quý này." : `Đang thu trước cho quý ${dueQ.slice(-1)}/${dueQ.slice(0, 4)}.`) : vq < dueQ ? "Quý đã qua · chỉ để xem lại." : "Chưa đến kỳ thu.";

  const rows = [4, 3, 2, 1].map((n) => `${year}-Q${n}`).map((x) => ({ q: x, t: inQ(pub, x), c: outQ(pub, x) }));
  const mx = Math.max(1, ...rows.map((r) => Math.max(r.t, r.c)));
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

  // Khoản của người đang xem (nếu máy này đã mở link riêng)
  let myDue = 0, myPaid = false;
  if (me) {
    myPaid = me.data.dues.some((d) => d.q === dueQ);
    const pend = sum(me.data.fines.filter((f) => !f.paid), (f) => f.amt);
    myDue = (myPaid || !me.data.member.active ? 0 : Number(s.fee) || 0) + pend;
  }

  // Ai đang chuyển khoản ở khối "Đóng quỹ cho đội": người của link riêng, nếu không thì người tự chọn tên
  const fee = Number(s.fee) || 0;
  const picked = !me && pick ? act.find((m) => m.id === pick) ?? null : null;
  let payAmt: number | undefined;
  let payContent = `HNE ${qShort(dueQ)}`;
  let payNote: ReactNode = null;
  if (me) {
    const no = me.data.member.no;
    const base = myPaid || !me.data.member.active ? 0 : fee;
    const pend = myDue - base;
    if (myDue) { payAmt = myDue; payContent = payCode(no, base ? dueQ : null) ?? payContent; }
    else payContent = payCode(no, dueQ) ?? payContent;
    payNote = myDue
      ? <>QR đã điền sẵn {fmt(myDue)}{pend > 0 ? ` (gồm ${fmt(pend)} phạt)` : ""} và mã của <b>{me.data.member.name}</b>.</>
      : <><b>{me.data.member.name}</b> đã đủ quỹ {qShort(dueQ)}, không cần chuyển thêm.</>;
  } else if (picked) {
    const done = pm.has(picked.id);
    payContent = payCode(picked.no, done ? null : dueQ) ?? payContent;
    if (!done) payAmt = fee;
    payNote = done
      ? <><b>{picked.name}</b> đã đóng quỹ {qShort(dueQ)}. Nội dung này chỉ dùng để nộp phạt (nếu có).</>
      : <>Mã của <b>{picked.name}</b>, đã điền {fmt(fee)} quỹ {qShort(dueQ)}. Phạt (nếu có) xem ở link riêng.</>;
  }

  return (
    <section className="panel on ov">
      {/* Số dư — câu hỏi đầu tiên của mọi người */}
      <div className="score a-hero" ref={heroRef}>
        <div className="bal">
          <span className="lbl">Số dư quỹ hiện tại</span>
          <CountUp className="num big" ref={balRef} value={balance} />
          <span className="balsub">{isDemo ? "Đang chạy dữ liệu mẫu" : live ? <><i className="livedot" aria-hidden="true" />Cập nhật trực tiếp</> : "Cập nhật theo sổ của thủ quỹ"}</span>
        </div>
        <div className="tiles">
          <a className="tile" href="#tien-do">
            <span className="lbl">Đã đóng quỹ {qShort(dueQ)}</span>
            <span className="num">{paid.length}/{act.length}</span>
            <span className="pbar"><i style={{ width: `${act.length ? (paid.length / act.length) * 100 : 0}%` }} /></span>
            <span className="sub">{Math.round(pct)}% mục tiêu</span>
          </a>
          <Link className="tile" href="/thu-chi"><span className="lbl">Thu trong quý</span><span className="num">{fk(inQ(pub, q))}</span><span className="sub">Quỹ và phạt đã nộp</span></Link>
          <Link className="tile" href="/thu-chi"><span className="lbl">Chi trong quý</span><span className="num">{fk(outQ(pub, q))}</span><span className="sub">{pub.expenses.filter((e) => qOf(e.date) === q).length} khoản</span></Link>
        </div>
      </div>

      {/* Khoản của tôi — chỉ hiện trên máy đã mở link riêng */}
      {me && (
        <Link href={`/me/${me.token}`} className={"card mebar a-me" + (myDue ? "" : " ok")}>
          <Jersey no={me.data.member.no} />
          <span className="who"><FitName as="b" name={me.data.member.name} /><small>{myDue ? `Cần đóng ${fmt(myDue)} · quỹ ${qShort(dueQ)}${myDue > (Number(s.fee) || 0) ? " + phạt" : ""}` : `Đã đủ quỹ ${qShort(dueQ)}, cảm ơn!`}</small></span>
          <span className={"btn sm " + (myDue ? "y" : "g")}>{myDue ? "Đóng ngay" : "Xem"}<I n="chev" /></span>
        </Link>
      )}

      {/* 1. Chi gần đây */}
      <div className="card a-recent">
        <div className="ch"><I n="receipt" /><h3>Chi gần đây</h3><Link className="btn g sm sp" href="/thu-chi">Xem hết</Link></div>
        {recent.length ? recent.map((e) => (
          <div className="kv" key={e.id}><span>{dm(e.date)} · {e.cat}{e.note ? " · " + e.note : ""}</span><span className="kvr"><BillBtn paths={e.bills} title={e.cat} /><b>{fmt(e.amt)}</b></span></div>
        )) : <p className="hint">Chưa có khoản chi.</p>}
      </div>

      {/* 2a. Tiến độ quỹ */}
      <div className="card a-prog" id="tien-do">
        <div className="ch"><I n="heart" /><h3>Thu quỹ Q{vq.slice(-1)}/{vq.slice(0, 4)}</h3>
          <div className="qsw mini sp"><button onClick={() => setViewQ(qShift(vq, -1))} aria-label="Xem quý trước"><I n="chev" className="l" /></button><button onClick={() => setViewQ(qShift(vq, 1))} aria-label="Xem quý sau"><I n="chev" /></button></div></div>
        <p className="hint vstate" style={{ margin: "-4px 0 10px" }}>{vState}{vq !== dueQ && <> <button type="button" className="linkbtn" onClick={() => setViewQ(null)}>Về quý đang thu</button></>}</p>
        <div className="due">{fmt(got)}</div>
        <div className="hint">trên mục tiêu {fmt(target)} · {fk(s.fee)}/người</div>
        <div className="prog"><i style={{ width: `${pct}%` }} /></div>
        <div className="hint">{vpaid.length ? `Cảm ơn ${vpaid.length}/${act.length} anh em đã đóng quỹ:` : vq > dueQ ? "Chưa mở thu quý này." : "Chưa có ai đóng quỹ quý này."}</div>
        <div className="namechips">{vpaid.map((m) => <span className="nc" key={m.id} title={`Đóng ${dm(vpm.get(m.id)!.date)}`}>{m.name}</span>)}</div>
      </div>

      {/* 2b. Đóng quỹ cho đội — QR gập lại để trang ngắn trên điện thoại */}
      <div className="card a-pay">
        <div className="ch"><I n="bank" /><h3>Đóng quỹ cho đội</h3>
          <button className="btn g sm sp" onClick={() => setShowBank((v) => !v)} aria-expanded={showBank}>{showBank ? "Thu gọn" : "Hiện QR"}</button></div>
        {showBank && !me && (
          <label className="f whopick">Bạn là ai?
            <select value={picked ? picked.id : ""} onChange={(e) => choose(e.target.value)}>
              <option value="">Chọn tên để QR có mã riêng…</option>
              {[...act].sort((a, b) => (a.no ?? 999) - (b.no ?? 999)).map((m) => <option key={m.id} value={m.id} disabled={m.no == null}>{m.no != null ? `${m.no} · ` : ""}{m.name}</option>)}
            </select>
          </label>
        )}
        {showBank ? <BankCard s={s} amount={payAmt} content={payContent} /> : (
          <div className="kv"><span>{s.bankName || "Ngân hàng"}</span><b>{s.bankNo || "Chưa cập nhật"}</b></div>
        )}
        {showBank && s.autoBank && <p className="priv autonote"><span className="live on" aria-hidden="true" /><span>{payNote ? <>{payNote} Giữ nguyên nội dung để hệ thống tự ghi nhận.</> : <>Chọn tên ở trên để QR có mã <b>HNE&lt;số áo&gt;</b>. Nội dung chung <b>{payContent}</b> không tự ghi nhận được, thủ quỹ phải ghi tay.</>}</span></p>}
        <p className="priv"><I n="user" /><span>{me ? <>Số tiền của riêng bạn và QR điền sẵn ở <Link href={`/me/${me.token}`} style={{ color: "inherit", fontWeight: 600 }}>trang của bạn</Link>.</> : <>Mỗi người có link riêng do thủ quỹ gửi để xem đúng số tiền cần đóng. Xem ở tab <Link href="/cua-toi" style={{ color: "inherit", fontWeight: 600 }}>Của tôi</Link>.</>}</span></p>
      </div>

      {/* 3. Thu và chi năm nay */}
      <div className="card a-year">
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
      <div className="card a-sum">
        <div className="ch"><h3>Tổng kết năm {year}</h3></div>
        <div className="stat3 s4">
          <div><b className="plus">{fk(duesY)}</b><span>Thu quỹ</span></div>
          <div><b className="plus">{fk(finesY)}</b><span>Thu phạt</span></div>
          <div><b>{fk(outY)}</b><span>Đã chi</span></div>
          <div><b className={duesY + finesY - outY >= 0 ? "plus" : "minus"}>{fk(duesY + finesY - outY)}</b><span>Thu − chi</span></div>
        </div>
        <h3 style={{ fontSize: 16, margin: "4px 0 6px" }}>Chi theo hạng mục</h3>
        {cats.length ? cats.map(([k, a]) => (
          <div className="cat" key={k}><span>{k}</span><span className="b"><i style={{ width: `${(a / cmx) * 100}%` }} /></span><span className="amt" style={{ fontSize: 15 }}>{fmt(a)}</span></div>
        )) : <p className="hint">Năm nay chưa có khoản chi.</p>}
      </div>
    </section>
  );
}
