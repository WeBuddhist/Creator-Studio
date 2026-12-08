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
  title: `${site.name} · ${site.tagline}`,
  description: site.description,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${notoSerifTibetan.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* First in the tab order and off the top of the screen until the
            keyboard reaches it. Every page marks its content with id="content". */}
        <a
          href="#content"
          className="fixed top-3 left-3 z-50 -translate-y-20 bg-background px-3 py-2 text-sm font-medium outline-2 outline-primary focus-visible:translate-y-0 motion-safe:transition-transform motion-safe:duration-150"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
