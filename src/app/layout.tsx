import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { SiteHeader, SiteHeaderFallback } from "@/components/SiteHeader";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Flyleaf Frames — Custom book covers",
  description: "Design custom covers for one book or a whole set, printed to fit your shelf.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Suspense fallback={<SiteHeaderFallback />}>
          <SiteHeader />
        </Suspense>
        <div className="flex flex-1 flex-col">{children}</div>
        <footer className="border-t border-line px-6 py-8 text-center text-sm text-ash">
          © Flyleaf Frames · Custom book covers, printed in Canada ·{" "}
          <Link href="/terms" className="hover:text-bone">
            Terms
          </Link>{" "}
          ·{" "}
          <Link href="/privacy" className="hover:text-bone">
            Privacy
          </Link>
        </footer>
      </body>
    </html>
  );
}
