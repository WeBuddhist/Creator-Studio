import type { Metadata } from "next";
import { Inter, Noto_Serif_Tibetan } from "next/font/google";
import "./globals.css";
import { site } from "@/lib/site";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

// Tibetan script only. Not preloaded: no Tibetan text is on screen at first
// paint, so the file is fetched when the first Tibetan glyph is needed.
const notoSerifTibetan = Noto_Serif_Tibetan({
  variable: "--font-noto-serif-tibetan",
  subsets: ["tibetan"],
  preload: false,
});

export const metadata: Metadata = {
  title: `${site.name} — ${site.tagline}`,
  description: site.description,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${notoSerifTibetan.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
