import type { Metadata } from "next";
import { Noto_Sans_Tamil } from "next/font/google";
import { Toaster } from "sonner";
import { WorkerLanguageProvider } from "@/components/language-provider";
import "./globals.css";

const notoTamil = Noto_Sans_Tamil({
  subsets: ["tamil", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-tamil",
});

export const metadata: Metadata = {
  title: "kathirsolar",
  applicationName: "kathirsolar",
  description:
    "kathirsolar field worker portal for site work completion, WhatsApp OTP verification, assigned tasks & worker profile.",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={notoTamil.variable}>
      <body className="font-sans antialiased selection:bg-[#FFE36B] selection:text-[#166534]">
        <WorkerLanguageProvider>{children}</WorkerLanguageProvider>
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
