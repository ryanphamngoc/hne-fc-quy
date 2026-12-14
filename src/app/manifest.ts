import type { MetadataRoute } from "next";

// Cài web như app trên điện thoại. Không đặt start_url: app mở lại đúng trang lúc bấm "Thêm vào màn hình chính"
// (thêm từ trang riêng thì app mở thẳng vào khoản của mình).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Quỹ HNE FC",
    short_name: "HNE FC",
    description: "Quỹ đội bóng HNE FC: số dư, tiến độ đóng quỹ, thu chi minh bạch.",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0a2414",
    theme_color: "#0a2414",
    lang: "vi",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
