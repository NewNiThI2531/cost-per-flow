import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SalaryFlow — วางแผนเงินเดือน & กระแสเงินสด",
    short_name: "SalaryFlow",
    description:
      "เครื่องมือวางแผนและจัดสรรเงินเดือนแบบ Local-First พร้อมสูตรคำนวณอัตโนมัติ ปฏิทินค่าอาหาร/ทริป และภาพรวม 12 เดือน",
    start_url: "/",
    display: "standalone",
    background_color: "#e6ebf0",
    theme_color: "#133e63",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
      {
        src: "/icon-192",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
