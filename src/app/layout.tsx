import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { FundProvider } from "@/components/Fund";
import Shell from "@/components/Shell";

export const metadata: Metadata = {
  title: "Quỹ HNE FC · Hanoi E-commerce Football Club",
  description: "Quỹ đội bóng HNE FC (Hanoi E-commerce Football Club, est. 2019): số dư, tiến độ đóng quỹ, thu chi minh bạch cho cả đội.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef5ea" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <FundProvider>
          <Shell>{children}</Shell>
        </FundProvider>
      </body>
    </html>
  );
}
