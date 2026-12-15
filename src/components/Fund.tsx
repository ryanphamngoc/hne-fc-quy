"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fetchPublic, currentEmail, subscribeFund } from "@/lib/data";
import type { PublicSnapshot } from "@/lib/types";
import { collectQ, qOf, qShort, sum, today } from "@/lib/util";

export type LedgerRow = { date: string; t: string; who: string; a: number; bal: number; bills?: string[] };

type Toast = { msg: string; undo?: () => Promise<void> | void } | null;

type Ctx = {
  pub: PublicSnapshot | null;
  error: string | null;
  q: string;
  setQ: (q: string) => void;
  /** Quý đang thu quỹ (thông báo đóng quỹ cho thành viên) */
  dueQ: string;
  setDueQ: (q: string) => void;
  reload: () => Promise<void>;
  /** Đang nhận cập nhật trực tiếp */
  live: boolean;
  balance: number;
  ledger: LedgerRow[];
  signedIn: boolean;
  setSignedIn: (v: boolean) => void;
  toast: (msg: string, undo?: () => Promise<void> | void) => void;
};

const FundCtx = createContext<Ctx | null>(null);
export const useFund = () => {
  const c = useContext(FundCtx);
  if (!c) throw new Error("useFund must be inside FundProvider");
  return c;
};

export function FundProvider({ children }: { children: ReactNode }) {
  const [pub, setPub] = useState<PublicSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState(() => qOf(today()));
  const [dueQ, setDueQ] = useState(() => collectQ(today()));
  const [signedIn, setSignedIn] = useState(false);
  const [t, setT] = useState<Toast>(null);
  const [live, setLive] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(async () => {
    try {
      setPub(await fetchPublic());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải được dữ liệu");
    }
  }, []);

  useEffect(() => {
    reload();
    currentEmail().then((e) => setSignedIn(!!e));
    const onFocus = () => reload();
    window.addEventListener("focus", onFocus);
    // Điện thoại tắt màn hình thì mất kết nối: mở lại là tải ngay
    const onVis = () => { if (document.visibilityState === "visible") reload(); };
    document.addEventListener("visibilitychange", onVis);
    // Realtime: có người đóng quỹ / thủ quỹ ghi sổ → tải lại (gộp các tín hiệu sát nhau)
    let deb: ReturnType<typeof setTimeout> | null = null;
    const off = subscribeFund(() => { if (deb) clearTimeout(deb); deb = setTimeout(() => reload(), 350); }, setLive);
    return () => { window.removeEventListener("focus", onFocus); document.removeEventListener("visibilitychange", onVis); off(); if (deb) clearTimeout(deb); };
  }, [reload]);

  const toast = useCallback((msg: string, undo?: () => Promise<void> | void) => {
    setT({ msg, undo });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setT(null), undo ? 5000 : 2600);
  }, []);

  const { ledger, balance } = useMemo(() => {
    if (!pub) return { ledger: [] as LedgerRow[], balance: 0 };
    const name = (id: string) => pub.members.find((m) => m.id === id)?.name ?? "(đã xoá)";
    const rows = [
      ...pub.dues.map((d) => ({ date: d.date, t: "Đóng quỹ " + qShort(d.q), who: name(d.m), a: d.amt })),
      ...pub.finesPaid.map((f) => ({ date: f.date, t: "Nộp phạt", who: name(f.m), a: f.amt })),
      ...pub.expenses.map((e) => ({ date: e.date, t: e.cat, who: e.note || "", a: -e.amt, bills: e.bills })),
    ].sort((a, b) => a.date.localeCompare(b.date));
    let run = Number(pub.settings.opening) || 0;
    const ledger = rows.map((r) => ({ ...r, bal: (run += r.a) }));
    return { ledger, balance: run };
  }, [pub]);

  const value: Ctx = { pub, error, q, setQ, dueQ, setDueQ, reload, live, balance, ledger, signedIn, setSignedIn, toast };
  return (
    <FundCtx.Provider value={value}>
      {children}
      <div className={"toast" + (t ? " on" : "")} role="status" aria-live="polite">
        <span>{t?.msg}</span>
        {t?.undo && (
          <button onClick={async () => { const u = t.undo; setT(null); await u?.(); }}>Hoàn tác</button>
        )}
      </div>
    </FundCtx.Provider>
  );
}

/* Các phép tính dùng chung */
export const paidMap = (pub: PublicSnapshot, q: string) => new Map(pub.dues.filter((d) => d.q === q).map((d) => [d.m, d]));
export const inQ = (pub: PublicSnapshot, q: string) =>
  sum(pub.dues.filter((d) => d.q === q), (d) => d.amt) + sum(pub.finesPaid.filter((f) => qOf(f.date) === q), (f) => f.amt);
export const outQ = (pub: PublicSnapshot, q: string) => sum(pub.expenses.filter((e) => qOf(e.date) === q), (e) => e.amt);
export const activeMembers = (pub: PublicSnapshot) => pub.members.filter((m) => m.active);
