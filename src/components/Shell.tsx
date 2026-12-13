"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import Ball from "./Ball";
import { I, IconSprite } from "./icons";
import { useFund } from "./Fund";
import { fmt, qLabel, qShift } from "@/lib/util";

const NAV = [
  { href: "/", label: "Tổng quan", icon: "home" },
  { href: "/thu-chi", label: "Thu chi", icon: "receipt" },
  { href: "/cua-toi", label: "Của tôi", icon: "user" },
  { href: "/doi", label: "Đội", icon: "users" },
];

function Wallpaper() {
  const g = (id: string, a: string, b: string) => (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" style={{ stopColor: `var(--${a})` }} />
      <stop offset="1" style={{ stopColor: `var(--${b})` }} />
    </linearGradient>
  );
  const front = "M0 805C320 765 640 792 920 832S1300 852 1440 812V900H0Z";
  return (
    <svg className="bg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--s1)" }} />
          <stop offset="1" style={{ stopColor: "var(--s2)" }} />
        </linearGradient>
        {g("w1", "d1a", "d1b")}{g("w2", "d2a", "d2b")}{g("w3", "d3a", "d3b")}{g("w4", "d4a", "d4b")}
        <pattern id="mow" width="160" height="900" patternUnits="userSpaceOnUse"><rect width="80" height="900" fill="#fff" /></pattern>
      </defs>
      <rect width="1440" height="900" fill="url(#sky)" />
      <path d="M0 430C260 330 520 360 760 420S1220 520 1440 390V900H0Z" fill="url(#w1)" />
      <path d="M0 570C300 470 600 520 860 585S1260 645 1440 540V900H0Z" fill="url(#w2)" />
      <path d="M0 700C240 635 520 655 780 712S1240 765 1440 680V900H0Z" fill="url(#w3)" />
      <path d={front} fill="url(#w4)" />
      <path d={front} fill="url(#mow)" opacity=".14" />
      <g fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="2"><ellipse cx="720" cy="872" rx="150" ry="24" /><path d="M720 830V900" /></g>
    </svg>
  );
}

function Header() {
  const { pub, q, setQ, error } = useFund();
  const s = pub?.settings;

  return (
    <header className="hero">
      <div className="wrap">
        <div className="bar1">
          <span className="icon"><Ball className="crest" /></span>
          <div>
            <h1>{s?.team ?? "HNE FC"}</h1>
            <p className="tag">Hanoi E-commerce Football Club · Est. 2019</p>
          </div>
          <div className="qsw">
            <button onClick={() => setQ(qShift(q, -1))} aria-label="Quý trước"><I n="chev" className="l" /></button>
            <span aria-live="polite">{qLabel(q)}</span>
            <button onClick={() => setQ(qShift(q, 1))} aria-label="Quý sau"><I n="chev" /></button>
          </div>
        </div>
        {error && <p className="status" role="status">Không tải được dữ liệu: {error}</p>}
        {!pub && !error && <p className="status" role="status">Đang tải dữ liệu…</p>}
      </div>
    </header>
  );
}

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { signedIn, pub, balance, q } = useFund();
  const items = signedIn ? [...NAV, { href: "/quan-ly", label: "Quản lý", icon: "sliders" }] : NAV;
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h) || (h === "/cua-toi" && path.startsWith("/me")));
  return (
    <>
      <IconSprite />
      <Wallpaper />
      <Header />
      <nav className="nav" aria-label="Mục chính">
        <div className="wrap">
          <span className="side">HNE FC · Quỹ đội</span>
          {items.map((it) => (
            <Link key={it.href} href={it.href} aria-current={active(it.href) ? "page" : undefined}>
              <I n={it.icon} />{it.label}
            </Link>
          ))}
        </div>
      </nav>
      <main className="wrap">{children}</main>
      <footer className="foot" aria-label="Chân trang">
        <div className="fb1"><Ball /><b>{pub?.settings.team ?? "HNE FC"}</b></div>
        <p>Hanoi E-commerce Football Club · Est. 2019</p>
        <nav className="fl" aria-label="Liên kết nhanh">
          {NAV.map((it) => <Link key={it.href} href={it.href}>{it.label}</Link>)}
          <Link href="/quan-ly">{signedIn ? "Quản lý" : "Đăng nhập điều hành"}</Link>
        </nav>
        <hr />
        <p>Quỹ đội minh bạch. Số liệu do thủ quỹ cập nhật.</p>
        {pub && <p>Số dư {fmt(balance)} · {qLabel(q)}</p>}
      </footer>
    </>
  );
}
