import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SalaryFlow — วางแผนเงินเดือน & กระแสเงินสด",
  description:
    "เครื่องมือวางแผนและจัดสรรเงินเดือนแบบ Local-First พร้อมสูตรคำนวณอัตโนมัติ ปฏิทินค่าอาหาร/ทริป และภาพรวม 12 เดือน",
  applicationName: "SalaryFlow",
  appleWebApp: {
    capable: true,
    title: "SalaryFlow",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#133e63",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased bg-[#e6ebf0] text-[#162433] selection:bg-[#1b7fb3]/20">
        {children}
      </body>
    </html>
  );
}
