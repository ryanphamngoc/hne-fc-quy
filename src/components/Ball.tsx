"use client";
import { useId } from "react";

/** Logo tạm của HNE FC: quả bóng đen trắng cổ điển. */
export default function Ball({ className, label = "Logo HNE FC" }: { className?: string; label?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg className={className}  viewBox="0 0 100 100" role="img" aria-label={label}><defs><clipPath id={`bc${uid}`}><circle cx="50" cy="50" r="46"/></clipPath><radialGradient id={`bs${uid}`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#fff"/><stop offset=".7" stopColor="#ececec"/><stop offset="1" stopColor="#bdbdbd"/></radialGradient></defs><circle cx="50" cy="50" r="46" fill={`url(#bs${uid})`}/><g clipPath={`url(#bc${uid})`}><g fill="#111"><polygon points="50.00,35.00 64.27,45.36 58.82,62.14 41.18,62.14 35.73,45.36"/><polygon points="50.00,23.00 36.69,13.33 41.77,-2.33 58.23,-2.33 63.31,13.33"/><polygon points="75.68,41.66 80.76,26.00 97.22,26.00 102.31,41.66 88.99,51.33"/><polygon points="65.87,71.84 82.33,71.84 87.41,87.50 74.10,97.17 60.78,87.50"/><polygon points="34.13,71.84 39.22,87.50 25.90,97.17 12.59,87.50 17.67,71.84"/><polygon points="24.32,41.66 11.01,51.33 -2.31,41.66 2.78,26.00 19.24,26.00"/></g><path d="M50.00 35.00L50.00 23.00 M64.27 45.36L75.68 41.66 M58.82 62.14L65.87 71.84 M41.18 62.14L34.13 71.84 M35.73 45.36L24.32 41.66 M63.31 13.33L80.76 26.00 M88.99 51.33L82.33 71.84 M60.78 87.50L39.22 87.50 M17.67 71.84L11.01 51.33 M19.24 26.00L36.69 13.33 M58.23 -2.33L57.77 0.61 M41.77 -2.33L42.23 0.61 M102.31 41.66L99.38 42.12 M97.22 26.00L94.58 27.35 M74.10 97.17L72.75 94.53 M87.41 87.50L85.32 85.39 M12.59 87.50L14.68 85.39 M25.90 97.17L27.25 94.53 M-2.31 41.66L0.62 42.12 M2.78 26.00L5.42 27.35" stroke="#111" strokeWidth="2" fill="none" strokeLinecap="round"/></g><circle cx="50" cy="50" r="46" fill="none" stroke="#111" strokeWidth="2.4"/></svg>
  );
}
