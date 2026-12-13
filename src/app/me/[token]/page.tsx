"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import BankCard from "@/components/BankCard";
import { paidMap, useFund } from "@/components/Fund";
import { I, Jersey } from "@/components/icons";
import { fetchMe } from "@/lib/data";
import type { MeSnapshot } from "@/lib/types";
import { dm, fineColor, fk, fmt, qLabel, qShort, sum, TOKEN_KEY } from "@/lib/util";

export default function MyPage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const { pub, dueQ: q } = useFund();
  const [me, setMe] = useState<MeSnapshot | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    fetchMe(token).then((d) => {
      if (!live) return;
      setMe(d);
      try { if (d) localStorage.setItem(TOKEN_KEY, token); } catch {}
    }).catch(() => live && setMe(null));
    return () => { live = false; };
  }, [token, pub]);

  const forget = () => { try { localStorage.removeItem(TOKEN_KEY); } catch {} router.push("/cua-toi"); };

  if (me === undefined || !pub) return <section className="panel on"><div className="card"><p className="hint">Đang tải…</p></div></section>;
  if (me === null)
    return (
      <section className="panel on">
        <div className="card">
          <div className="ch"><I n="lock" /><h3>Link không đúng hoặc đã được đổi</h3></div>
          <p className="hint">Nhắn thủ quỹ gửi lại link riêng của bạn.</p>
          <div className="tools" style={{ marginTop: 12 }}><button className="btn g" onClick={forget}>Nhập link khác</button><Link className="btn" href="/">Về tổng quan</Link></div>
        </div>
      </section>
    );

  const m = me.member;
  const s = pub.settings;
  const d = me.dues.find((x) => x.q === q);
  const pend = sum(me.fines.filter((f) => !f.paid), (f) => f.amt);
  const dueNow = (d || !m.active ? 0 : Number(s.fee) || 0) + pend;
  const paidCount = paidMap(pub, q).size;

  return (
    <section className="panel on">
      <div className="ph"><div><h2>Của tôi</h2><p className="hint">Chỉ bạn xem được trang này bằng link riêng.</p></div></div>
      <div className="grid2">
        <div className="card">
          <div className="mehead">
            <Jersey no={m.no} off={!m.active} />
            <div><h3>{m.name}</h3><span className="hint">{m.active ? "Đang đá" : "Đang tạm nghỉ"}</span></div>
            <button className="btn g sm" onClick={forget} style={{ marginLeft: "auto" }}>Không phải tôi</button>
          </div>
          <div className="kv"><span>Quỹ {qLabel(q)}</span><b>{d ? <span className="pill ok"><I n="check" />Đã đóng {dm(d.date)}</span> : !m.active ? <span className="pill wait">Không cần đóng</span> : <span className="pill wait">Chờ đóng {fk(s.fee)}</span>}</b></div>
          <div className="kv"><span>Phạt chờ nộp</span><b>{pend ? fmt(pend) : "Không có"}</b></div>
          <div className="kv"><span>Tổng đã đóng quỹ</span><b>{fmt(sum(me.dues, (x) => x.amt))} · {me.dues.length} quý</b></div>
          <p className="priv"><I n="users" /><span>Quý này đội đã có {paidCount} người đóng quỹ.</span></p>
        </div>
        <div className="card">
          <div className="ch"><I n="bank" /><h3>{dueNow ? `Cần chuyển ${fmt(dueNow)}` : "Bạn đã đủ, cảm ơn!"}</h3></div>
          {dueNow ? <BankCard s={s} amount={dueNow} content={`HNE ${qShort(q)} ${m.name}`} /> : <p className="hint">Không có khoản nào cần đóng lúc này.</p>}
        </div>
      </div>
      <div className="card">
        <div className="ch"><h3>Lịch sử của bạn</h3></div>
        {me.dues.map((x) => <div className="kv" key={x.q}><span>Quỹ {qShort(x.q)} · {dm(x.date)}</span><b className="plus">{fmt(x.amt)}</b></div>)}
        {me.fines.map((f, i) => (
          <div className="kv" key={i}>
            <span style={{ display: "flex", gap: 8, alignItems: "center" }}><span className={"ic " + fineColor(f.reason)} aria-hidden="true" />{f.reason} · {dm(f.date)}</span>
            <b>{fmt(f.amt)} · {f.paid ? "đã nộp" : "chờ nộp"}</b>
          </div>
        ))}
        {!me.dues.length && !me.fines.length && <p className="hint">Chưa có giao dịch.</p>}
        <p className="priv"><I n="lock" /><span>Thủ quỹ cập nhật khi nhận được tiền. Đừng chia sẻ link này cho người khác.</span></p>
      </div>
    </section>
  );
}
