import type { Metadata } from "next";
import '@fontsource-variable/nunito';
import "./globals.css";
import "./pond.css";
import FrogCompanion from '@/components/FrogCompanion';
import { Navbar } from "@/components/Navbar";
import { AccountProvider } from "@/components/AccountProvider";
import { Footer } from "@/components/Footer";
import StudyStorageNotice from '@/components/StudyStorageNotice';

export const metadata: Metadata = {
  title: "Học cùng VuyAnh 🌸 — Học tiếng Nhật JLPT N3, N2, N1",
  description:
    "Chọn cấp độ JLPT N3, N2 hoặc N1, luyện từ vựng, ngữ pháp và dịch câu. Theo dõi lịch học cá nhân, ôn Tango và luyện đề N3.",
  icons: {
    icon: "/images/sen.svg",
    apple: "/images/sen.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className="scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col bg-[#fbfdfb] text-slate-800 antialiased selection:bg-[#A5D6A7]/50 selection:text-[#1B5E20]">
        <AccountProvider>
          <a href="#main-content" className="sr-only focus:not-sr-only focus:p-4">Chuyển đến nội dung</a>
          <FrogCompanion>
            <Navbar>
              <StudyStorageNotice />
              <main id="main-content" className="flex-1 min-w-0">{children}</main>
              <Footer />
            </Navbar>
          </FrogCompanion>
        </AccountProvider>
      </body>
    </html>
  );
}
