"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useLiquidLight, useRefraction } from "./liquid";
import Ball from "./Ball";
import InstallApp from "./InstallApp";
import { Splash } from "./Loading";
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
  return (
    <svg className="bg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="wSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--w-sky1)" }} />
          <stop offset=".55" style={{ stopColor: "var(--w-sky2)" }} />
          <stop offset="1" style={{ stopColor: "var(--w-sky3)" }} />
        </linearGradient>
        <linearGradient id="wStand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--w-stand1)" }} />
          <stop offset="1" style={{ stopColor: "var(--w-stand2)" }} />
        </linearGradient>
        <linearGradient id="wPitch" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--w-pitch1)" }} />
          <stop offset="1" style={{ stopColor: "var(--w-pitch2)" }} />
        </linearGradient>
        <radialGradient id="wGlow" cx=".5" cy=".5" r=".5">
          <stop offset="0" style={{ stopColor: "var(--w-glow)", stopOpacity: 1 }} />
          <stop offset="1" style={{ stopColor: "var(--w-glow)", stopOpacity: 0 }} />
        </radialGradient>
        <radialGradient id="wPool" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fff" stopOpacity=".16" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="wHaze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--w-haze)", stopOpacity: 0 }} />
          <stop offset=".5" style={{ stopColor: "var(--w-haze)", stopOpacity: .55 }} />
          <stop offset="1" style={{ stopColor: "var(--w-haze)", stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#wSky)" />
      <ellipse cx="150" cy="40" rx="520" ry="360" fill="url(#wGlow)" />
      <ellipse cx="1290" cy="40" rx="520" ry="360" fill="url(#wGlow)" />
      <path d="M0 476C260 398 1180 398 1440 476V476H0Z" fill="url(#wStand)" />
      <g className="wl-lights" fill="var(--w-dot)"><circle cx="60" cy="441" r="1.6"/><circle cx="98" cy="439" r="1.6"/><circle cx="136" cy="436" r="1.6"/><circle cx="174" cy="434" r="1.6"/><circle cx="212" cy="432" r="1.6"/><circle cx="250" cy="430" r="1.6"/><circle cx="288" cy="428" r="1.6"/><circle cx="326" cy="426" r="1.6"/><circle cx="364" cy="424" r="1.6"/><circle cx="402" cy="422" r="1.6"/><circle cx="440" cy="420" r="1.6"/><circle cx="478" cy="417" r="1.6"/><circle cx="516" cy="415" r="1.6"/><circle cx="554" cy="413" r="1.6"/><circle cx="592" cy="411" r="1.6"/><circle cx="630" cy="409" r="1.6"/><circle cx="668" cy="407" r="1.6"/><circle cx="706" cy="405" r="1.6"/><circle cx="744" cy="405" r="1.6"/><circle cx="782" cy="407" r="1.6"/><circle cx="820" cy="410" r="1.6"/><circle cx="858" cy="412" r="1.6"/><circle cx="896" cy="414" r="1.6"/><circle cx="934" cy="416" r="1.6"/><circle cx="972" cy="418" r="1.6"/><circle cx="1010" cy="420" r="1.6"/><circle cx="1048" cy="422" r="1.6"/><circle cx="1086" cy="424" r="1.6"/><circle cx="1124" cy="426" r="1.6"/><circle cx="1162" cy="429" r="1.6"/><circle cx="1200" cy="431" r="1.6"/><circle cx="1238" cy="433" r="1.6"/><circle cx="1276" cy="435" r="1.6"/><circle cx="1314" cy="437" r="1.6"/><circle cx="1352" cy="439" r="1.6"/><circle cx="1390" cy="441" r="1.6"/></g>
      <path d="M200 470H1240L2220 900H-780Z" fill="url(#wPitch)" />
      <path d="M200 470H1240L1263 480H177ZM147 493H1293L1333 511H107ZM55 534H1385L1454 564H-14ZM-106 604H1546L1666 657H-226ZM-385 727H1825L2035 819H-595Z" fill="var(--w-stripe)" />
      <ellipse cx="300" cy="640" rx="520" ry="180" fill="url(#wPool)" />
      <ellipse cx="1140" cy="640" rx="520" ry="180" fill="url(#wPool)" />
      <g fill="none" stroke="var(--w-line)" strokeWidth="2" strokeLinejoin="round">
        <path d="M-690 900L223 474H1217L2130 900" />
        <path d="M6 575H1434" />
        <ellipse cx="720" cy="575" rx="205" ry="27" />
        <path d="M429 474L401 496H1039L1011 474" />
        <path d="M-105 900L14 805H1426L1545 900" />
        <path d="M662 474V460H778V474" strokeWidth="2.5" />
      </g>
      <rect y="420" width="1440" height="110" fill="url(#wHaze)" />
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
          <div>
            <h1>{s?.team ?? "HNE FC"}<small className="est">Est. 2019</small></h1>
            <p className="tag">Hanoi E-Commerce Football Club</p>
          </div>
          <div className="qsw">
            <button onClick={() => setQ(qShift(q, -1))} aria-label="Quý trước"><I n="chev" className="l" /></button>
            <span aria-live="polite">{qLabel(q)}</span>
            <button onClick={() => setQ(qShift(q, 1))} aria-label="Quý sau"><I n="chev" /></button>
          </div>
        </div>
        {error && <p className="status" role="status">Không tải được dữ liệu: {error}</p>}
      </div>
    </header>
  );
}

function SplashGate() {
  const { pub, error } = useFund();
  return <Splash ready={!!pub} error={error} />;
}

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { signedIn, pub, balance, q } = useFund();
  const items = signedIn ? [...NAV, { href: "/quan-ly", label: "Quản lý", icon: "sliders" }] : NAV;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [drop, setDrop] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [moving, setMoving] = useState(false);
  const first = useRef(true);
  useLiquidLight();
  useRefraction(wrapRef, { radius: 30, strength: 46, blur: 12 });

  // Giọt kính trượt tới tab đang chọn
  const measure = () => {
    const a = wrapRef.current?.querySelector<HTMLElement>("a[aria-current]");
    setDrop(a ? { x: a.offsetLeft, y: a.offsetTop, w: a.offsetWidth, h: a.offsetHeight } : null);
  };
  useLayoutEffect(() => {
    measure();
    if (first.current) { first.current = false; return; }
    setMoving(true);
    const t = setTimeout(() => setMoving(false), 560);
    return () => clearTimeout(t);
  }, [path, signedIn]);
  useEffect(() => {
    const ro = new ResizeObserver(measure);
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h) || (h === "/cua-toi" && path.startsWith("/me")));
  return (
    <>
      <IconSprite />
      <Wallpaper />
      <Header />
      <nav className="nav" aria-label="Mục chính">
        <div className="wrap" ref={wrapRef}>
          {drop && <span className={"drop" + (moving ? " mv" : "")} aria-hidden="true" style={{ transform: `translate(${drop.x}px,${drop.y}px)`, width: drop.w, height: drop.h }} />}
          <span className="side">HNE FC · Quỹ đội</span>
          {items.map((it) => (
            <Link key={it.href} href={it.href} aria-current={active(it.href) ? "page" : undefined}>
              <I n={it.icon} />{it.label}
            </Link>
          ))}
        </div>
      </nav>
      <main className="wrap">{children}</main>
      <SplashGate />
      <footer className="foot" aria-label="Chân trang">
        <div className="fb1"><Ball /><b>{pub?.settings.team ?? "HNE FC"}</b></div>
        <p>Hanoi E-Commerce Football Club · Est. 2019</p>
        <div className="install"><InstallApp /></div>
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
