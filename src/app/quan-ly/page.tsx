"use client";
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useFund } from "@/components/Fund";
import Sheet from "@/components/Sheet";
import BillBtn from "@/components/Bill";
import { I, Jersey } from "@/components/icons";
import { admin, billUrl, removeBills, uploadBill, changePassword, currentEmail, fetchAdmin, isAdmin, isDemo, signIn, signOut } from "@/lib/data";
import { SIZES, type AdminData, type AdminExpense, type AdminMember, type AdminSettings, type BankTxn } from "@/lib/types";
import { collectQ, dm, fineColor, fk, fmt, norm, payCode, qLabel, qOf, qShift, qShort, sum, today } from "@/lib/util";

type Tab = "thu" | "ck" | "phat" | "chi" | "tv" | "nhac" | "cd";
const TABS: [Tab, string][] = [["thu", "Thu quỹ"], ["ck", "Chuyển khoản"], ["phat", "Phạt"], ["chi", "Khoản chi"], ["tv", "Thành viên"], ["nhac", "Nhắc nhở"], ["cd", "Cài đặt"]];

/** Nút cần bấm 2 lần để xác nhận (xoá, huỷ…). */
function Confirm({ children, onConfirm, ask = "Bấm lại để xác nhận", className = "btn g sm" }: { children: ReactNode; onConfirm: () => void; ask?: string; className?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 3000); return () => clearTimeout(t); }, [armed]);
  return <button className={className + (armed ? " warn" : "")} onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}>{armed ? ask : children}</button>;
}

export default function AdminPage() {
  const { setSignedIn } = useFund();
  const [state, setState] = useState<"loading" | "out" | "denied" | "in">("loading");
  const [email, setEmail] = useState<string | null>(null);

  const check = useCallback(async () => {
    const e = await currentEmail();
    setEmail(e);
    setSignedIn(!!e);
    if (!e) return setState("out");
    setState((await isAdmin()) ? "in" : "denied");
  }, [setSignedIn]);
  useEffect(() => { check(); }, [check]);

  if (state === "loading") return <section className="panel on"><div className="card"><p className="hint">Đang kiểm tra đăng nhập…</p></div></section>;
  if (state === "out") return <Login onDone={check} />;
  if (state === "denied")
    return (
      <section className="panel on">
        <div className="card">
          <div className="ch"><I n="lock" /><h3>Tài khoản chưa có quyền điều hành</h3></div>
          <p className="hint">{email} đã đăng nhập nhưng chưa được cấp quyền. Nhờ người quản trị thêm email này vào bảng admins trên Supabase.</p>
          <div className="tools" style={{ marginTop: 12 }}><button className="btn g" onClick={async () => { await signOut(); check(); }}><I n="logout" />Đăng xuất</button></div>
        </div>
      </section>
    );
  return <Console email={email ?? ""} onSignOut={async () => { await signOut(); check(); }} />;
}

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try { await signIn(email.trim(), pw); onDone(); }
    catch (x) { setErr(x instanceof Error && /invalid/i.test(x.message) ? "Sai email hoặc mật khẩu." : "Không đăng nhập được, thử lại sau."); }
    finally { setBusy(false); }
  };
  return (
    <section className="panel on">
      <div className="ph"><div><h2>Đăng nhập điều hành</h2><p className="hint">Chỉ dành cho thủ quỹ và người điều hành quỹ.</p></div></div>
      <form className="card sform" onSubmit={submit} style={{ maxWidth: 440 }}>
        <label className="f">Email<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="f">Mật khẩu<input type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        {err && <p className="hint" style={{ color: "var(--red)", margin: 0 }} role="alert">{err}</p>}
        <button className="btn y" disabled={busy}>{busy ? "Đang đăng nhập…" : "Đăng nhập"}</button>
        {isDemo && <p className="hint" style={{ margin: 0 }}>Bản demo: nhập email và mật khẩu bất kỳ.</p>}
      </form>
    </section>
  );
}

function Console({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const { q, dueQ, reload, toast } = useFund();
  const [d, setD] = useState<AdminData | null>(null);
  const [tab, setTab] = useState<Tab>("thu");
  const [err, setErr] = useState("");

  const refresh = useCallback(async () => {
    try { setD(await fetchAdmin()); setErr(""); } catch (e) { setErr(e instanceof Error ? e.message : "Lỗi tải dữ liệu"); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  /** Chạy một thao tác ghi, rồi tải lại dữ liệu; trả về true nếu thành công. */
  const run = useCallback(async (fn: () => Promise<unknown>, msg?: string, undo?: () => Promise<unknown>) => {
    try {
      await fn();
      await Promise.all([refresh(), reload()]);
      if (msg) toast(msg, undo ? async () => { await undo(); await Promise.all([refresh(), reload()]); } : undefined);
      return true;
    } catch (e) {
      toast("Không lưu được: " + (e instanceof Error ? e.message : "lỗi"));
      return false;
    }
  }, [refresh, reload, toast]);

  if (err) return <section className="panel on"><div className="card"><p className="hint">Lỗi: {err}</p><button className="btn g" onClick={refresh}>Thử lại</button></div></section>;
  if (!d) return <section className="panel on"><div className="card"><p className="hint">Đang tải…</p></div></section>;

  const p = { d, q, run };
  const pd = { d, q: dueQ, run };
  const pendingTx = d.bank.txns.filter((t) => t.status === "unmatched").length;
  return (
    <section className="panel on">
      <div className="ph">
        <div><h2>Quản lý</h2><p className="hint">Đăng nhập: {email}</p></div>
        <div className="tools" style={{ margin: 0 }}><span className="badge"><I n="lock" />Điều hành</span><PasswordBtn /><button className="btn g sm" onClick={onSignOut}><I n="logout" />Đăng xuất</button></div>
      </div>
      <div className="chips wr" role="tablist" aria-label="Công cụ quản lý">
        {TABS.map(([k, l]) => <button key={k} className="chip" role="tab" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}{k === "ck" && pendingTx ? <span className="cnt">{pendingTx}</span> : null}</button>)}
      </div>
      {tab === "thu" && pendingTx > 0 && <button className="card banner" onClick={() => setTab("ck")}><I n="bank" /><span><b>{pendingTx} chuyển khoản chưa khớp</b><small>Không đọc được mã hoặc thiếu tiền, bấm để gán tay.</small></span><I n="chev" /></button>}
      {tab === "thu" && <Dues {...pd} />}
      {tab === "ck" && <BankTab {...pd} />}
      {tab === "phat" && <Fines {...p} />}
      {tab === "chi" && <Expenses {...p} />}
      {tab === "tv" && <Members {...p} />}
      {tab === "nhac" && <Remind d={d} q={dueQ} />}
      {tab === "cd" && <SettingsForm {...p} />}
    </section>
  );
}

type P = { d: AdminData; q: string; run: (fn: () => Promise<unknown>, msg?: string, undo?: () => Promise<unknown>) => Promise<boolean> };
const activeOf = (d: AdminData) => d.members.filter((m) => m.active).sort((a, b) => (a.shirt_no ?? 999) - (b.shirt_no ?? 999));
const nameOf = (d: AdminData, id: string) => d.members.find((m) => m.id === id)?.name ?? "(đã xoá)";

function PasswordBtn() {
  const { toast } = useFund();
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState("");
  return (
    <>
      <button className="btn g sm" onClick={() => setOpen(true)}>Đổi mật khẩu</button>
      <Sheet title="Đổi mật khẩu" open={open} onClose={() => setOpen(false)}>
        <form className="sform" onSubmit={async (e) => { e.preventDefault(); try { await changePassword(pw); toast("Đã đổi mật khẩu"); setOpen(false); setPw(""); } catch (x) { toast("Không đổi được: " + (x instanceof Error ? x.message : "")); } }}>
          <label className="f">Mật khẩu mới (ít nhất 8 ký tự)<input type="password" minLength={8} required autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
          <button className="btn y">Lưu</button>
        </form>
      </Sheet>
    </>
  );
}

/* ---------------- Chuyển khoản (tự động ghi nhận qua SePay) ---------------- */
const txTime = (t: BankTxn) => (t.txn_at ? new Date(t.txn_at).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
function BankTab({ d, q, run }: P) {
  const { toast } = useFund();
  const [f, setF] = useState<"todo" | "all">("todo");
  const [asg, setAsg] = useState<BankTxn | null>(null);
  const [showKey, setShowKey] = useState(false);
  const cfg = d.bank.cfg;
  const todo = d.bank.txns.filter((t) => t.status === "unmatched");
  const list = f === "todo" ? todo : d.bank.txns;
  const hook = typeof window !== "undefined" ? `${window.location.origin}/api/sepay` : "/api/sepay";
  const copy = async (t: string, msg: string) => { try { await navigator.clipboard.writeText(t); toast(msg); } catch { toast("Không copy được"); } };
  const sample = activeOf(d).find((m) => m.shirt_no != null);

  if (!cfg) return <div className="card"><p className="hint">Chưa tạo bảng chuyển khoản trên Supabase (chạy file <b>supabase/bank.sql</b>).</p></div>;
  return (
    <>
      <div className="card">
        <div className="ch"><I n="bank" /><h3>Tự động ghi nhận chuyển khoản</h3>
          <button className={"btn sm sp " + (cfg.enabled ? "g" : "y")} onClick={() => run(() => admin.bankEnable(!cfg.enabled), cfg.enabled ? "Đã tắt tự động ghi nhận" : "Đã bật tự động ghi nhận")}>{cfg.enabled ? "Tắt" : "Bật"}</button></div>
        <div className="kv"><span>Trạng thái</span><b>{cfg.enabled ? <span className="pill ok"><I n="check" />Đang bật</span> : <span className="pill wait">Đang tắt</span>}</b></div>
        <div className="kv"><span>Nội dung CK trên QR riêng</span><b>{`HNE<số áo> Q${q.slice(-1)} ${q.slice(2, 4)}`}</b></div>
        <p className="hint" style={{ margin: "6px 0 0" }}>Mỗi người một mã theo số áo, VD áo số {sample?.shirt_no ?? 4}: <b>{payCode(sample?.shirt_no ?? 4, q)}</b>. Chỉ nộp phạt: <b>{payCode(sample?.shirt_no ?? 4, null)}</b>.</p>
        <p className="hint" style={{ margin: "8px 0 0" }}>Tiền về đúng mã: ghi quỹ quý (đủ {fk(d.settings.fee)}) rồi trừ phạt cũ nhất. Không đọc được mã hoặc thiếu tiền: nằm ở danh sách bên dưới để gán tay.</p>
        <details className="setup">
          <summary>Cách nối SePay (làm 1 lần)</summary>
          <ol className="steps">
            <li>Đăng ký <b>my.sepay.vn</b> (gói Free: 50 giao dịch/tháng), liên kết đúng tài khoản nhận quỹ <b>{d.settings.bank_no || "(chưa nhập ở Cài đặt)"}</b>.</li>
            <li>Vào <b>Tích hợp WebHooks → Thêm webhooks</b>: Bắn khi <b>Có tiền vào</b>, URL như dưới, <b>Kiểu chứng thực: API Key</b>, dán khoá bên dưới.</li>
            <li>Bấm <b>Bật</b> ở trên. Thử chuyển 1 khoản nhỏ với nội dung <b>{sample ? payCode(sample.shirt_no, null) : "HNE11 PHAT"}</b> để kiểm tra.</li>
          </ol>
          <div className="f" style={{ marginTop: 10 }}>URL webhook<div className="keybox"><span>{hook}</span><button type="button" className="btn g sm" onClick={() => copy(hook, "Đã copy URL")}><I n="copy" />Copy</button></div></div>
          <div className="f" style={{ marginTop: 8 }}>Khoá webhook (API Key)<div className="keybox"><span>{showKey ? cfg.webhook_key : "•".repeat(24)}</span>
            <button type="button" className="btn g sm" onClick={() => setShowKey((v) => !v)}>{showKey ? "Ẩn" : "Hiện"}</button>
            <button type="button" className="btn g sm" onClick={() => copy(cfg.webhook_key, "Đã copy khoá, dán vào SePay")}><I n="copy" />Copy</button></div></div>
          <Confirm onConfirm={() => run(() => admin.bankRotateKey(), "Đã tạo khoá mới, nhớ cập nhật trong SePay")} ask="Khoá cũ sẽ ngừng chạy. Bấm lại">Tạo khoá mới</Confirm>
        </details>
      </div>
      <div className="tools">
        <div className="chips">
          <button className="chip" aria-pressed={f === "todo"} onClick={() => setF("todo")}>Chưa khớp{todo.length ? ` · ${todo.length}` : ""}</button>
          <button className="chip" aria-pressed={f === "all"} onClick={() => setF("all")}>Tất cả</button>
        </div>
      </div>
      <div className="list">
        {list.length ? list.map((t) => {
          const who = t.member_id ? nameOf(d, t.member_id) : "";
          const done = t.applied.map((a) => a.type === "due" ? `quỹ ${qShort(a.q!)}` : `phạt ${a.reason}`).join(", ");
          return (
            <div className="row txn" key={t.id}>
              <span className={"lg " + (t.status === "matched" ? "in" : "out")} aria-hidden="true">{t.status === "matched" ? "✓" : t.status === "ignored" ? "–" : "?"}</span>
              <span className="who"><b>{fmt(t.amount)}{who ? ` · ${who}` : ""}</b>
                <small>{txTime(t)} · {t.status === "matched" ? `Đã ghi ${done}${t.leftover ? ` · dư ${fmt(t.leftover)}` : ""}` : t.status === "ignored" ? "Đã bỏ qua" : t.note || "Chưa khớp"}</small>
                <small className="code">{t.content}</small></span>
              {t.status !== "matched" && <span className="acts">
                {t.status === "unmatched" && <button className="btn y sm" onClick={() => setAsg(t)}>Gán</button>}
                <button className="btn g sm" onClick={() => run(() => admin.bankSetStatus(t.id, t.status === "ignored" ? "unmatched" : "ignored"), t.status === "ignored" ? "Đã khôi phục" : "Đã bỏ qua")}>{t.status === "ignored" ? "Khôi phục" : "Bỏ qua"}</button>
              </span>}
            </div>
          );
        }) : <div className="empty">{f === "todo" ? (cfg.enabled ? "Không có chuyển khoản nào cần xử lý." : "Chưa bật tự động ghi nhận.") : "Chưa có giao dịch nào từ SePay."}</div>}
      </div>
      <Sheet title={asg ? `Gán ${fmt(asg.amount)}` : ""} open={!!asg} onClose={() => setAsg(null)}>
        {asg && <AssignForm d={d} t={asg} q={q} onDone={async (mid, qq) => { if (await run(() => admin.bankAssign(asg.id, mid, qq), `Đã ghi cho ${nameOf(d, mid)}`)) setAsg(null); }} />}
      </Sheet>
    </>
  );
}
function AssignForm({ d, t, q, onDone }: { d: AdminData; t: BankTxn; q: string; onDone: (member: string, quarter: string | null) => void }) {
  const ms = activeOf(d);
  const [mid, setMid] = useState(t.member_id ?? "");
  const [kind, setKind] = useState<"due" | "fine">(t.amount >= d.settings.fee ? "due" : "fine");
  const [qq, setQq] = useState(t.quarter ?? q);
  const owe = sum(d.fines.filter((x) => x.member_id === mid && !x.paid), (x) => x.amount);
  const paid = d.dues.some((x) => x.member_id === mid && x.quarter === qq);
  return (
    <form className="sform" onSubmit={(e) => { e.preventDefault(); if (mid) onDone(mid, kind === "due" ? qq : null); }}>
      <p className="hint" style={{ margin: 0 }}>Nội dung: <b>{t.content || "(trống)"}</b> · {txTime(t)}</p>
      <label className="f">Thành viên<select required value={mid} onChange={(e) => setMid(e.target.value)}>
        <option value="">Chọn người chuyển…</option>
        {ms.map((m) => <option key={m.id} value={m.id}>{m.shirt_no != null ? `${m.shirt_no} · ` : ""}{m.name}</option>)}
      </select></label>
      <div className="f">Ghi vào<div className="pick">
        <button type="button" className="pk" aria-pressed={kind === "due"} onClick={() => setKind("due")}>Quỹ quý + phạt</button>
        <button type="button" className="pk" aria-pressed={kind === "fine"} onClick={() => setKind("fine")}>Chỉ nộp phạt</button>
      </div></div>
      {kind === "due" && <div className="f">Quý<div className="qsw mini" style={{ justifyContent: "flex-start" }}>
        <button type="button" onClick={() => setQq(qShift(qq, -1))} aria-label="Quý trước"><I n="chev" className="l" /></button>
        <b style={{ padding: "0 10px" }}>{qLabel(qq)}</b>
        <button type="button" onClick={() => setQq(qShift(qq, 1))} aria-label="Quý sau"><I n="chev" /></button></div></div>}
      {mid && <p className="hint" style={{ margin: 0 }}>
        {kind === "due" ? (paid ? `${nameOf(d, mid)} đã đóng ${qShort(qq)}, tiền sẽ trừ vào phạt. ` : t.amount < d.settings.fee ? `Chưa đủ ${fmt(d.settings.fee)} cho quỹ quý. ` : `Ghi quỹ ${qShort(qq)} ${fmt(d.settings.fee)}. `) : ""}
        {owe ? `Phạt chờ nộp: ${fmt(owe)}.` : "Không có phạt chờ nộp."}</p>}
      <button className="btn y" disabled={!mid}>Ghi nhận</button>
      <p className="hint" style={{ margin: 0 }}>Muốn ghi số tiền khác (đóng một phần…), bấm “Bỏ qua” rồi ghi tay ở tab Thu quỹ/Phạt.</p>
    </form>
  );
}

/* ---------------- Thu quỹ ---------------- */
function DueQSwitch() {
  const { dueQ, setDueQ } = useFund();
  return (
    <div className="tools" style={{ marginBottom: 8 }}>
      <b style={{ fontSize: 17 }}>Thu quỹ {qLabel(dueQ)}</b>
      <div className="qsw mini"><button onClick={() => setDueQ(qShift(dueQ, -1))} aria-label="Quý trước"><I n="chev" className="l" /></button><button onClick={() => setDueQ(qShift(dueQ, 1))} aria-label="Quý sau"><I n="chev" /></button></div>
      {dueQ === collectQ() ? <span className="pill ok">Quý đang thu</span> : <button className="btn g sm" onClick={() => setDueQ(collectQ())}>Về quý đang thu</button>}
    </div>
  );
}
function Dues({ d, q, run }: P) {
  const fee = d.settings.fee;
  const [s, setS] = useState("");
  const [f, setF] = useState<"all" | "no" | "ok">("all");
  const [view, setView] = useState<"list" | "year">("list");
  const [sel, setSel] = useState<Set<string> | null>(null);
  const pm = useMemo(() => new Map(d.dues.filter((x) => x.quarter === q).map((x) => [x.member_id, x])), [d, q]);
  let act = activeOf(d).filter((m) => !s || norm(m.name + " " + (m.shirt_no ?? "")).includes(norm(s)));
  const pay = (id: string, qq = q) => run(() => admin.payDue(id, qq, fee, today()), `Đã thu quỹ ${qShort(qq)} của ${nameOf(d, id)}`, () => admin.unpayDue(id, qq));
  const unpay = (id: string, qq = q) => { const prev = d.dues.find((x) => x.member_id === id && x.quarter === qq); return run(() => admin.unpayDue(id, qq), "Đã huỷ", prev ? () => admin.payDue(id, qq, prev.amount, prev.paid_on) : undefined); };

  if (view === "year") {
    const y = q.split("-Q")[0];
    const qs = [1, 2, 3, 4].map((n) => `${y}-Q${n}`);
    return (
      <>
        <DuesTools {...{ s, setS, f, setF, view, setView, sel, setSel }} />
        <div className="list">
          {act.length ? (
            <table className="year"><thead><tr><th>Thành viên · {y}</th>{qs.map((x) => <th key={x}>Q{x.slice(-1)}</th>)}</tr></thead>
              <tbody>{act.map((m) => (
                <tr key={m.id}><td>{m.name}</td>{qs.map((x) => {
                  const on = d.dues.some((z) => z.member_id === m.id && z.quarter === x);
                  return <td key={x}><button className={"dot" + (on ? " on" : "")} aria-pressed={on} aria-label={`${m.name} ${qLabel(x)}`} onClick={() => (on ? unpay(m.id, x) : pay(m.id, x))}><I n="check" /></button></td>;
                })}</tr>
              ))}</tbody></table>
          ) : <div className="empty">Chưa có thành viên.</div>}
        </div>
      </>
    );
  }
  if (f === "no") act = act.filter((m) => !pm.has(m.id));
  if (f === "ok") act = act.filter((m) => pm.has(m.id));
  const toggle = (id: string) => setSel((o) => { const n = new Set(o); n.has(id) ? n.delete(id) : n.add(id); return n; });
  return (
    <>
      <DueQSwitch />
      <p className="hint" style={{ margin: "-4px 0 12px" }}>Mỗi người {fmt(fee)}. Bấm “Thu” khi đã nhận tiền.</p>
      <DuesTools {...{ s, setS, f, setF, view, setView, sel, setSel }} />
      <div className="list">
        {act.length ? act.map((m) => {
          const due = pm.get(m.id);
          if (sel && !due) {
            const on = sel.has(m.id);
            return (
              <button className={"row" + (on ? " sel" : "")} key={m.id} aria-pressed={on} onClick={() => toggle(m.id)}>
                <span className="ck"><I n="check" /></span><Jersey no={m.shirt_no} /><span className="who"><b>{m.name}</b><small>Chờ đóng</small></span><span className="amt">{fk(fee)}</span>
              </button>
            );
          }
          return (
            <div className="row" key={m.id}>
              <Jersey no={m.shirt_no} />
              <span className="who"><b>{m.name}</b><small>{due ? `Đóng ${fmt(due.amount)} ngày ${dm(due.paid_on)}` : "Chờ đóng"}</small></span>
              {!sel && <span className="acts">{due ? <Confirm onConfirm={() => unpay(m.id)} ask="Huỷ? Bấm lại">Huỷ</Confirm> : <button className="btn y sm" onClick={() => pay(m.id)}>Thu {fk(fee)}</button>}</span>}
            </div>
          );
        }) : <div className="empty">{activeOf(d).length ? "Không có ai trong mục này." : "Chưa có thành viên. Thêm ở mục Thành viên."}</div>}
      </div>
      {sel && (
        <div className="selbar on">
          <b>{sel.size ? `${sel.size} người · ${fmt(sel.size * fee)}` : "Chọn người đã nộp"}</b>
          <button className="btn sm" onClick={() => setSel(new Set(activeOf(d).filter((m) => !pm.has(m.id)).map((m) => m.id)))}>Chọn hết</button>
          <button className="btn y sm" disabled={!sel.size} onClick={async () => {
            const ids = [...sel];
            const ok = await run(async () => { for (const id of ids) await admin.payDue(id, q, fee, today()); }, `Đã thu ${ids.length} người`, async () => { for (const id of ids) await admin.unpayDue(id, q); });
            if (ok) setSel(null);
          }}>Thu {sel.size || ""}</button>
        </div>
      )}
    </>
  );
}
function DuesTools({ s, setS, f, setF, view, setView, sel, setSel }: {
  s: string; setS: (v: string) => void; f: string; setF: (v: "all" | "no" | "ok") => void; view: string; setView: (v: "list" | "year") => void; sel: Set<string> | null; setSel: (v: Set<string> | null) => void;
}) {
  return (
    <div className="tools">
      <label className="search"><I n="search" /><input type="search" value={s} onChange={(e) => setS(e.target.value)} placeholder="Tìm thành viên…" aria-label="Tìm thành viên" /></label>
      {view === "list" && <div className="chips">{([["all", "Tất cả"], ["no", "Chờ đóng"], ["ok", "Đã đóng"]] as const).map(([k, l]) => <button key={k} className="chip" aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}</div>}
      <div className="chips">
        <button className="chip" aria-pressed={view === "list"} aria-label="Xem theo quý" onClick={() => setView("list")}><I n="list" /></button>
        <button className="chip" aria-pressed={view === "year"} aria-label="Xem cả năm" onClick={() => { setView("year"); setSel(null); }}><I n="grid" /></button>
      </div>
      {view === "list" && <button className="btn g sm" onClick={() => setSel(sel ? null : new Set())}>{sel ? "Xong" : "Chọn nhiều"}</button>}
    </div>
  );
}

/* ---------------- Phạt ---------------- */
function Fines({ d, run }: P) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<"no" | "all">("no");
  const [s, setS] = useState("");
  const owe: Record<string, number> = {};
  d.fines.filter((x) => !x.paid).forEach((x) => (owe[x.member_id] = (owe[x.member_id] || 0) + x.amount));
  const top = Object.entries(owe).sort((a, b) => b[1] - a[1]);
  const list = d.fines.filter((x) => f === "all" || !x.paid).filter((x) => !s || norm(nameOf(d, x.member_id) + " " + x.reason).includes(norm(s)));
  return (
    <>
      <div className="tools"><button className="btn y" onClick={() => setOpen(true)} disabled={!activeOf(d).length}><I n="plus" />Ghi phạt</button></div>
      <div className="card">
        <div className="ch"><h3>Phạt chờ nộp</h3><span className="sp amt">{fmt(sum(top, (x) => x[1]))}</span></div>
        {top.length ? top.map(([id, a]) => (
          <div className="debt" key={id}><span>{nameOf(d, id)}</span><span style={{ display: "flex", alignItems: "center", gap: 8 }}><span className="amt" style={{ fontSize: 16 }}>{fmt(a)}</span>
            <button className="btn ok sm" onClick={() => { const fs = d.fines.filter((x) => x.member_id === id && !x.paid); run(async () => { for (const x of fs) await admin.updateFine(x.id, { paid: true, paid_on: today() }); }, `Đã thu ${fs.length} khoản phạt của ${nameOf(d, id)}`, async () => { for (const x of fs) await admin.updateFine(x.id, { paid: false, paid_on: null }); }); }}>Nộp hết</button></span></div>
        )) : <p className="hint">Không ai còn phạt chờ nộp.</p>}
        <p className="hint" style={{ marginTop: 10 }}>Bảng phạt: {d.settings.fine_types.map((x) => `${x.k} ${fk(x.a)}`).join(" · ")}</p>
      </div>
      <div className="tools">
        <label className="search"><I n="search" /><input type="search" value={s} onChange={(e) => setS(e.target.value)} placeholder="Tìm tên hoặc lỗi…" aria-label="Tìm khoản phạt" /></label>
        <div className="chips"><button className="chip" aria-pressed={f === "no"} onClick={() => setF("no")}>Chờ nộp</button><button className="chip" aria-pressed={f === "all"} onClick={() => setF("all")}>Tất cả</button></div>
      </div>
      <div className="list">
        {list.length ? list.map((x) => (
          <div className="row" key={x.id}>
            <span className={"ic " + fineColor(x.reason)} aria-hidden="true" />
            <span className="who"><b>{nameOf(d, x.member_id)}</b><small>{x.reason} · {dm(x.fined_on)}{x.paid ? ` · nộp ${dm(x.paid_on)}` : ""}</small></span>
            <span className={"amt" + (x.paid ? " plus" : "")}>{fmt(x.amount)}</span>
            <span className="acts">
              {x.paid
                ? <button className="btn g sm" onClick={() => run(() => admin.updateFine(x.id, { paid: false, paid_on: null }), "Đã chuyển về chờ nộp", () => admin.updateFine(x.id, { paid: true, paid_on: x.paid_on }))}>Chưa nộp</button>
                : <button className="btn ok sm" onClick={() => run(() => admin.updateFine(x.id, { paid: true, paid_on: today() }), `Đã thu phạt ${nameOf(d, x.member_id)}`, () => admin.updateFine(x.id, { paid: false, paid_on: null }))}>Đã nộp</button>}
              <Confirm onConfirm={() => run(() => admin.deleteFine(x.id), "Đã xoá khoản phạt", () => admin.addFine({ member_id: x.member_id, reason: x.reason, amount: x.amount, fined_on: x.fined_on, paid: x.paid, paid_on: x.paid_on }))} ask="Xoá? Bấm lại">Xoá</Confirm>
            </span>
          </div>
        )) : <div className="empty">{s ? "Không tìm thấy." : "Không có khoản phạt nào."}</div>}
      </div>
      <Sheet title="Ghi phạt" open={open} onClose={() => setOpen(false)}>
        <FineForm d={d} onSubmit={async (v) => { if (await run(() => admin.addFine(v), "Đã ghi phạt")) setOpen(false); }} />
      </Sheet>
    </>
  );
}
function FineForm({ d, onSubmit }: { d: AdminData; onSubmit: (v: { member_id: string; reason: string; amount: number; fined_on: string; paid: boolean; paid_on: null }) => void }) {
  const act = activeOf(d);
  const [m, setM] = useState(act[0]?.id ?? "");
  const [r, setR] = useState("");
  const [a, setA] = useState("");
  const [date, setDate] = useState(today());
  return (
    <form className="sform" onSubmit={(e) => { e.preventDefault(); onSubmit({ member_id: m, reason: r.trim(), amount: Number(a) || 0, fined_on: date, paid: false, paid_on: null }); }}>
      <label className="f">Thành viên<select value={m} onChange={(e) => setM(e.target.value)} required>{act.map((x) => <option key={x.id} value={x.id}>{x.name}{x.shirt_no != null ? ` · ${x.shirt_no}` : ""}</option>)}</select></label>
      <div className="f">Lỗi<div className="pick">{d.settings.fine_types.map((x) => <button type="button" key={x.k} className="pk" aria-pressed={r === x.k} onClick={() => { setR(x.k); setA(String(x.a)); }}>{x.k} · {fk(x.a)}</button>)}</div></div>
      <label className="f">Tên lỗi<input required maxLength={60} value={r} onChange={(e) => setR(e.target.value)} placeholder="Chọn ở trên hoặc tự gõ" /></label>
      <div className="two">
        <label className="f">Số tiền (đ)<input type="number" min={0} step={1000} inputMode="numeric" required value={a} onChange={(e) => setA(e.target.value)} /></label>
        <label className="f">Ngày<input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      <button className="btn y">Ghi phạt</button>
    </form>
  );
}

/* ---------------- Khoản chi ---------------- */
function Expenses({ d, q, run }: P) {
  const [edit, setEdit] = useState<Partial<AdminExpense> | null>(null);
  const qOfD = (s: string) => { const [y, m] = s.split("-").map(Number); return `${y}-Q${Math.floor((m - 1) / 3) + 1}`; };
  const list = d.expenses.filter((e) => qOfD(e.spent_on) === q);
  return (
    <>
      <div className="tools"><button className="btn y" onClick={() => setEdit({})}><I n="plus" />Ghi khoản chi</button><span className="hint" style={{ margin: 0 }}>{qLabel(q)} · {fmt(sum(list, (e) => e.amount))}</span></div>
      <div className="list">
        {list.length ? list.map((e) => (
          <div className="row" key={e.id}>
            <span className="lg out" aria-hidden="true">−</span>
            <span className="who"><b>{e.category}</b><small>{dm(e.spent_on)}{e.note ? " · " + e.note : ""}</small></span>
            <BillBtn paths={e.bills} title={e.category} />
            <span className="amt">−{fmt(e.amount)}</span>
            <span className="acts"><button className="btn g sm" onClick={() => setEdit(e)}>Sửa</button>
              <Confirm onConfirm={() => run(() => admin.deleteExpense(e.id), "Đã xoá khoản chi", () => admin.saveExpense({ spent_on: e.spent_on, category: e.category, amount: e.amount, note: e.note, bills: e.bills ?? [] }))} ask="Xoá? Bấm lại">Xoá</Confirm></span>
          </div>
        )) : <div className="empty">Chưa có khoản chi trong quý.</div>}
      </div>
      <Sheet title={edit?.id ? "Sửa khoản chi" : "Ghi khoản chi"} open={!!edit} onClose={() => setEdit(null)}>
        {edit && <ExpenseForm d={d} e={edit} onSubmit={async (v) => {
          const gone = (edit.bills ?? []).filter((p) => !(v.bills ?? []).includes(p));
          if (await run(() => admin.saveExpense(v), edit.id ? "Đã lưu" : "Đã ghi khoản chi")) {
            if (gone.length) removeBills(gone).catch(() => {});
            setEdit(null);
          }
        }} />}
      </Sheet>
    </>
  );
}
const MAX_BILLS = 6;
function ExpenseForm({ d, e, onSubmit }: { d: AdminData; e: Partial<AdminExpense>; onSubmit: (v: Omit<AdminExpense, "id"> & { id?: string }) => void }) {
  const cats = d.settings.categories;
  const [cat, setCat] = useState(e.category ?? cats[0] ?? "Khác");
  const [a, setA] = useState(e.amount ? String(e.amount) : "");
  const [date, setDate] = useState(e.spent_on ?? today());
  const [note, setNote] = useState(e.note ?? "");
  type Pic = { key: string; path?: string; file?: File; url: string };
  const [pics, setPics] = useState<Pic[]>(() => (e.bills ?? []).map((p) => ({ key: p, path: p, url: billUrl(p) ?? "" })).filter((x) => x.url));
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => () => pics.forEach((x) => x.file && URL.revokeObjectURL(x.url)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const left = MAX_BILLS - pics.length;
  const pick = (fl?: FileList | null) => {
    setErr("");
    const fs = Array.from(fl ?? []).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (!fs.length) { if (fl?.length) setErr("Chỉ nhận file ảnh"); return; }
    if (fs.length > left) setErr(`Tối đa ${MAX_BILLS} ảnh mỗi khoản chi, đã bỏ bớt ${fs.length - left} ảnh`);
    setPics((p) => [...p, ...fs.slice(0, Math.max(0, MAX_BILLS - p.length)).map((f) => ({ key: Math.random().toString(36).slice(2), file: f, url: URL.createObjectURL(f) }))]);
  };
  const drop = (k: string) => setPics((p) => { const x = p.find((y) => y.key === k); if (x?.file) URL.revokeObjectURL(x.url); return p.filter((y) => y.key !== k); });
  const move = (k: string, dir: -1 | 1) => setPics((p) => { const i = p.findIndex((y) => y.key === k), j = i + dir; if (i < 0 || j < 0 || j >= p.length) return p; const q = [...p]; [q[i], q[j]] = [q[j], q[i]]; return q; });
  const submit = async (x: FormEvent) => {
    x.preventDefault();
    setErr("");
    const news = pics.filter((p) => p.file);
    let done = 0;
    if (news.length) setBusy(`Đang tải ảnh 0/${news.length}…`);
    const up: string[] = [];
    try {
      const paths = await Promise.all(pics.map(async (p) => {
        if (p.path) return p.path;
        const r = await uploadBill(p.file!);
        up.push(r); done++; setBusy(`Đang tải ảnh ${done}/${news.length}…`);
        return r;
      }));
      setBusy("");
      onSubmit({ id: e.id, category: cat, amount: Number(a) || 0, spent_on: date, note: note.trim(), bills: paths });
    } catch (er) {
      removeBills(up).catch(() => {});
      setBusy(""); setErr("Tải ảnh lỗi: " + (er instanceof Error ? er.message : "thử lại"));
    }
  };
  return (
    <form className="sform" onSubmit={submit}>
      <div className="f">Hạng mục<div className="pick">{cats.map((c) => <button type="button" key={c} className="pk" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}</div></div>
      <div className="two">
        <label className="f">Số tiền (đ)<input type="number" min={0} step={1000} inputMode="numeric" required value={a} onChange={(x) => setA(x.target.value)} /></label>
        <label className="f">Ngày<input type="date" required value={date} onChange={(x) => setDate(x.target.value)} /></label>
      </div>
      <label className="f">Ghi chú<input maxLength={120} value={note} onChange={(x) => setNote(x.target.value)} placeholder="VD: sân 2 trận" /></label>
      <div className="f">Ảnh bill <small className="hint" style={{ margin: 0 }}>(không bắt buộc · tối đa {MAX_BILLS} ảnh · cả đội xem được)</small>
        {pics.length ? (
          <div className="billgrid">
            {pics.map((p, k) => (
              <div className="bth" key={p.key}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`Ảnh bill ${k + 1}`} />
                <span className="bix">{k + 1}</span>
                <button type="button" className="bdel" onClick={() => drop(p.key)} aria-label={`Bỏ ảnh ${k + 1}`}><I n="x" /></button>
                {pics.length > 1 && <div className="bmv">
                  <button type="button" onClick={() => move(p.key, -1)} disabled={k === 0} aria-label="Đưa lên trước"><I n="chev" className="l" /></button>
                  <button type="button" onClick={() => move(p.key, 1)} disabled={k === pics.length - 1} aria-label="Đưa ra sau"><I n="chev" /></button>
                </div>}
              </div>
            ))}
            {left > 0 && (
              <label className="badd"><I n="plus" /><span>Thêm ảnh</span>
                <input type="file" accept="image/*" multiple hidden onChange={(x) => { pick(x.target.files); x.target.value = ""; }} />
              </label>
            )}
          </div>
        ) : (
          <label className="billdrop">
            <I n="receipt" /><span><b>Chụp hoặc chọn ảnh bill</b><small>Chọn được nhiều ảnh cùng lúc · tự thu nhỏ trước khi tải lên</small></span>
            <input type="file" accept="image/*" multiple hidden onChange={(x) => { pick(x.target.files); x.target.value = ""; }} />
          </label>
        )}
        {err && <span className="ferr">{err}</span>}
      </div>
      <button className="btn y" disabled={!!busy}>{busy || (e.id ? "Lưu" : "Ghi chi")}</button>
    </form>
  );
}

/* ---------------- Thành viên ---------------- */
const meLink = (token: string) => (typeof window !== "undefined" ? `${window.location.origin}/me/${token}` : `/me/${token}`);

function Members({ d, q, run }: P) {
  const { toast } = useFund();
  const [s, setS] = useState("");
  const [edit, setEdit] = useState<Partial<AdminMember> | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const owe: Record<string, number> = {};
  d.fines.filter((x) => !x.paid).forEach((x) => (owe[x.member_id] = (owe[x.member_id] || 0) + x.amount));
  const pm = new Set(d.dues.filter((x) => x.quarter === q).map((x) => x.member_id));
  const ms = [...d.members].sort((a, b) => Number(!a.active) - Number(!b.active) || (a.shirt_no ?? 999) - (b.shirt_no ?? 999)).filter((m) => !s || norm(m.name + " " + (m.shirt_no ?? "")).includes(norm(s)));
  const copy = async (t: string, msg: string) => { try { await navigator.clipboard.writeText(t); toast(msg); } catch { toast("Không copy được"); } };
  const m = d.members.find((x) => x.id === detail);
  return (
    <>
      <div className="tools">
        <button className="btn y" onClick={() => setEdit({})}><I n="plus" />Thêm người</button>
        <button className="btn g" onClick={() => copy(activeOf(d).map((x) => `${x.name}: ${meLink(x.token)}`).join("\n"), "Đã copy link riêng của cả đội")}><I n="link" />Copy tất cả link riêng</button>
        <label className="search"><I n="search" /><input type="search" value={s} onChange={(e) => setS(e.target.value)} placeholder="Tìm thành viên…" aria-label="Tìm thành viên" /></label>
      </div>
      <p className="hint" style={{ margin: "0 0 12px" }}>Gửi riêng từng người link của họ qua Zalo. Không dán cả danh sách vào nhóm chung.</p>
      <div className="list">
        {ms.length ? ms.map((x) => (
          <button className="row" key={x.id} onClick={() => setDetail(x.id)}>
            <Jersey no={x.shirt_no} off={!x.active} />
            <span className="who"><b>{x.name}</b><small>{x.shirt_size ? `Size ${x.shirt_size} · ` : ""}{!x.active ? "Tạm nghỉ" : pm.has(x.id) ? `Đã đóng ${qShort(q)}` : `Chờ đóng ${qShort(q)}`}{owe[x.id] ? ` · phạt chờ ${fk(owe[x.id])}` : ""}</small></span>
            <I n="chev" />
          </button>
        )) : <div className="empty">{s ? "Không tìm thấy." : "Chưa có thành viên."}</div>}
      </div>
      <Sheet title={edit?.id ? "Sửa thành viên" : "Thêm thành viên"} open={!!edit} onClose={() => setEdit(null)}>
        {edit && <MemberForm m={edit} onSubmit={async (v, keepOpen) => { const ok = await run(() => admin.saveMember(v), v.id ? "Đã lưu" : `Đã thêm ${v.name}`); if (ok && !keepOpen) setEdit(null); }} />}
      </Sheet>
      <Sheet title={m ? `${m.name}${m.shirt_no != null ? ` · số ${m.shirt_no}` : ""}${m.shirt_size ? ` · size ${m.shirt_size}` : ""}` : ""} open={!!m} onClose={() => setDetail(null)}>
        {m && (() => {
          const ds = d.dues.filter((x) => x.member_id === m.id).sort((a, b) => b.quarter.localeCompare(a.quarter));
          const fs = d.fines.filter((x) => x.member_id === m.id);
          const used = ds.length > 0 || fs.length > 0;
          return (
            <>
              <div className="stat3"><div><b>{fk(sum(ds, (x) => x.amount))}</b><span>Đã đóng quỹ</span></div><div><b>{ds.length}</b><span>Quý đã đóng</span></div><div><b>{fk(owe[m.id] || 0)}</b><span>Phạt chờ nộp</span></div></div>
              <div className="card" style={{ marginBottom: 12 }}>
                <div className="ch"><I n="link" /><h3>Link riêng</h3></div>
                <p className="hint" style={{ marginTop: 0, wordBreak: "break-all" }}>{meLink(m.token)}</p>
                <div className="tools" style={{ marginTop: 10, marginBottom: 0 }}>
                  <button className="btn y sm" onClick={() => copy(meLink(m.token), "Đã copy link riêng")}><I n="copy" />Copy link</button>
                  <Confirm onConfirm={() => run(() => admin.resetToken(m.id), "Đã tạo link mới, link cũ hết hiệu lực")} ask="Link cũ sẽ hỏng. Bấm lại">Tạo link mới</Confirm>
                </div>
              </div>
              <div className="tools">
                <button className="btn g sm" onClick={() => { setDetail(null); setEdit(m); }}>Sửa tên, số áo</button>
                <button className="btn g sm" onClick={() => run(() => admin.saveMember({ id: m.id, name: m.name, shirt_no: m.shirt_no, shirt_size: m.shirt_size, active: !m.active }), m.active ? "Đã chuyển sang nghỉ" : "Đã cho đá lại")}>{m.active ? "Chuyển sang nghỉ" : "Cho đá lại"}</button>
                {used ? <span className="hint" style={{ margin: 0 }}>Đã có giao dịch nên không xoá được, hãy chuyển sang nghỉ.</span>
                  : <Confirm onConfirm={async () => { if (await run(() => admin.deleteMember(m.id), `Đã xoá ${m.name}`)) setDetail(null); }} ask="Xoá? Bấm lại">Xoá</Confirm>}
              </div>
              <h3 style={{ fontSize: 17, margin: "10px 0 8px" }}>Đóng quỹ</h3>
              <div className="list">{ds.length ? ds.map((x) => <div className="row" key={x.id}><span className="who"><b>{qLabel(x.quarter)}</b><small>ngày {dm(x.paid_on)}</small></span><span className="amt plus">{fmt(x.amount)}</span></div>) : <div className="empty">Chưa đóng quý nào.</div>}</div>
              <h3 style={{ fontSize: 17, margin: "16px 0 8px" }}>Phạt</h3>
              <div className="list">{fs.length ? fs.map((x) => <div className="row" key={x.id}><span className={"ic " + fineColor(x.reason)} aria-hidden="true" /><span className="who"><b>{x.reason}</b><small>{dm(x.fined_on)} · {x.paid ? "đã nộp" : "chờ nộp"}</small></span><span className="amt">{fmt(x.amount)}</span></div>) : <div className="empty">Không có lỗi nào.</div>}</div>
            </>
          );
        })()}
      </Sheet>
    </>
  );
}
function MemberForm({ m, onSubmit }: { m: Partial<AdminMember>; onSubmit: (v: { id?: string; name: string; shirt_no: number | null; shirt_size: string | null; active?: boolean }, keepOpen: boolean) => void }) {
  const [name, setName] = useState(m.name ?? "");
  const [no, setNo] = useState(m.shirt_no != null ? String(m.shirt_no) : "");
  const [size, setSize] = useState(m.shirt_size ?? "");
  return (
    <form className="sform" onSubmit={(e) => { e.preventDefault(); onSubmit({ id: m.id, name: name.trim(), shirt_no: no === "" ? null : Number(no), shirt_size: size || null, active: m.active }, !m.id); if (!m.id) { setName(""); setNo(""); setSize(""); } }}>
      <div className="two">
        <label className="f">Tên<input required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="f">Số áo<input type="number" min={0} max={99} inputMode="numeric" value={no} onChange={(e) => setNo(e.target.value)} /></label>
      </div>
      <div className="f">Size áo<div className="pick">{SIZES.map((x) => <button type="button" key={x} className="pk" aria-pressed={size === x} onClick={() => setSize(size === x ? "" : x)}>{x}</button>)}</div></div>
      <button className="btn y">{m.id ? "Lưu" : "Thêm"}</button>
      {!m.id && <p className="hint" style={{ margin: 0 }}>Thêm xong form giữ mở để nhập người tiếp theo.</p>}
    </form>
  );
}

/* ---------------- Nhắc nhở ---------------- */
function Remind({ d, q }: { d: AdminData; q: string }) {
  const { toast, balance } = useFund();
  const [mode, setMode] = useState<"soft" | "name">("soft");
  const s = d.settings;
  const act = activeOf(d);
  const paid = new Set(d.dues.filter((x) => x.quarter === q).map((x) => x.member_id));
  const un = act.filter((m) => !paid.has(m.id));
  const bank = s.bank_no ? `\nChuyển khoản: ${[s.bank_name, s.bank_no, s.bank_holder].filter(Boolean).join(" · ")}\nNội dung: HNE<số áo> Q${q.slice(-1)} ${q.slice(2, 4)} (VD áo số 11: ${payCode(11, q)})` : "";
  const site = typeof window !== "undefined" ? `\nXem quỹ: ${window.location.origin}` : "";
  let text: string;
  if (mode === "soft") {
    text = `[${s.team}] Quỹ ${qShort(q)}: ${act.length - un.length}/${act.length} anh em đã đóng (${fk(s.fee)}/người).\n` +
      (un.length ? "Anh em nào chưa đóng hoặc còn phạt, bấm link riêng thủ quỹ đã gửi để xem số tiền và QR của mình nhé." : "Cả đội đã đóng đủ, cảm ơn anh em!") +
      bank + `\nSố dư quỹ hiện tại: ${fmt(balance)}.` + site;
  } else {
    const owe: Record<string, number> = {};
    d.fines.filter((x) => !x.paid).forEach((x) => (owe[x.member_id] = (owe[x.member_id] || 0) + x.amount));
    const ol = Object.entries(owe).sort((a, b) => b[1] - a[1]);
    text = [`[${s.team}] Nhắc quỹ ${qLabel(q)} (${fk(s.fee)}/người)`,
      un.length ? `Chưa đóng quỹ (${un.length}):\n${un.map((m) => `- ${m.name}${m.shirt_no != null ? ` · nội dung ${payCode(m.shirt_no, q)}` : ""}`).join("\n")}` : "Quỹ quý này: cả đội đã đóng đủ.",
      ...(ol.length ? [`Phạt chờ nộp:\n${ol.map(([id, a]) => { const sn = d.members.find((m) => m.id === id)?.shirt_no; return `- ${nameOf(d, id)} ${fk(a)}${sn != null ? ` · nội dung ${payCode(sn, null)}` : ""}`; }).join("\n")}`] : []),
    ].join("\n") + bank + "\nCảm ơn anh em!";
  }
  return (
    <div className="card">
      <div className="ch"><I n="bell" /><h3>Tin nhắn nhắc nhở</h3>
        <button className="btn y sm sp" onClick={async () => { try { await navigator.clipboard.writeText(text); toast("Đã copy tin nhắn"); } catch { toast("Không copy được"); } }}><I n="copy" />Copy</button></div>
      <div className="chips" style={{ marginBottom: 10 }}>
        <button className="chip" aria-pressed={mode === "soft"} onClick={() => setMode("soft")}>Nhắc chung</button>
        <button className="chip" aria-pressed={mode === "name"} onClick={() => setMode("name")}>Nhắc theo tên</button>
      </div>
      <textarea className="remind" readOnly value={text} aria-label="Nội dung nhắc nhở" />
      <p className="hint">“Nhắc chung” không nêu tên ai, dùng để gửi nhóm. “Nhắc theo tên” dùng khi nhắn riêng.</p>
    </div>
  );
}

/* ---------------- Cài đặt ---------------- */
function SettingsForm({ d, run }: P) {
  const s = d.settings;
  const [v, setV] = useState({
    team: s.team, fee: String(s.fee), opening: String(s.opening), bank_name: s.bank_name, bank_no: s.bank_no, bank_holder: s.bank_holder, bank_bin: s.bank_bin ?? "",
    fines: s.fine_types.map((x) => `${x.k} = ${x.a}`).join("\n"), cats: s.categories.join(", "),
  });
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const fine_types = v.fines.split("\n").map((l) => l.split("=")).filter((p) => p[0].trim()).map((p) => ({ k: p[0].trim(), a: Number(String(p[1] ?? "0").replace(/[^\d]/g, "")) || 0 }));
    const categories = v.cats.split(",").map((x) => x.trim()).filter(Boolean);
    const next: AdminSettings = {
      team: v.team.trim() || "HNE FC", fee: Number(v.fee) || 0, opening: Number(v.opening) || 0,
      bank_name: v.bank_name.trim(), bank_no: v.bank_no.trim(), bank_holder: v.bank_holder.trim(), bank_bin: v.bank_bin.trim() || null,
      fine_types: fine_types.length ? fine_types : s.fine_types, categories: categories.length ? categories : s.categories,
    };
    run(() => admin.saveSettings(next), "Đã lưu cài đặt");
  };
  return (
    <form className="card" onSubmit={submit} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 12, alignItems: "end" }}>
      <label className="f">Tên đội<input maxLength={40} value={v.team} onChange={set("team")} /></label>
      <label className="f">Quỹ mỗi quý (đ)<input type="number" min={0} step={1000} inputMode="numeric" value={v.fee} onChange={set("fee")} /></label>
      <label className="f">Số dư đầu kỳ (đ)<input type="number" step={1000} inputMode="numeric" value={v.opening} onChange={set("opening")} /></label>
      <label className="f">Ngân hàng<input maxLength={40} value={v.bank_name} onChange={set("bank_name")} placeholder="VD: Vietcombank" /></label>
      <label className="f">Số tài khoản<input maxLength={30} inputMode="numeric" value={v.bank_no} onChange={set("bank_no")} /></label>
      <label className="f">Chủ tài khoản<input maxLength={50} value={v.bank_holder} onChange={set("bank_holder")} /></label>
      <label className="f">Mã BIN (tuỳ chọn)<input maxLength={8} inputMode="numeric" value={v.bank_bin} onChange={set("bank_bin")} placeholder="Để trống nếu ngân hàng phổ biến" /></label>
      <label className="f" style={{ gridColumn: "1/-1" }}>Bảng phạt (mỗi dòng: Tên lỗi = số tiền)<textarea rows={4} value={v.fines} onChange={set("fines")} /></label>
      <label className="f" style={{ gridColumn: "1/-1" }}>Hạng mục chi (cách nhau bằng dấu phẩy)<input value={v.cats} onChange={set("cats")} /></label>
      <button className="btn">Lưu cài đặt</button>
    </form>
  );
}
