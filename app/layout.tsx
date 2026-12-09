import type { Metadata, Viewport } from "next";
import { Geist, Inter, Noto_Serif_Tibetan } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { site } from "@/lib/site";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

// Titles only (the `font-heading` utility, app/globals.css): a tight
// grotesque in the manner of the display faces the big AI products use,
// and open-licensed, which theirs are not.
const geist = Geist({
  variable: "--font-geist",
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
  // Relative addresses below, and the shared link's picture, are made
  // absolute with this.
  metadataBase: new URL(site.url),
  title: `${site.name} · ${site.tagline}`,
  description: site.description,
  applicationName: site.name,
  keywords: ["Buddhist", "Dharma", "creator studio", "teachings", "video", "publishing", "WeBuddhist"],
  // The card a shared link shows. Each page's own title and description
  // fill in the rest, and app/opengraph-image.tsx is the picture.
  openGraph: { type: "website", siteName: site.name, locale: "en_US" },
  twitter: { card: "summary_large_image" },
  // The studio and sign-in say noindex for themselves.
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
};

export const viewport: Viewport = {
  // The browser's own chrome around the page, where it is coloured. It goes
  // by the system: a choice made in the studio menu does not reach it.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#131211" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${geist.variable} ${notoSerifTibetan.variable} h-full antialiased`}
      // The theme's class is on this element before React gets here (components/theme-provider.tsx).
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          {/* First in the tab order and off the top of the screen until the
              keyboard reaches it. Every page marks its content with id="content". */}
          <a
            href="#content"
            className="fixed top-3 left-3 z-50 -translate-y-20 bg-background px-3 py-2 text-sm font-medium outline-2 outline-primary focus-visible:translate-y-0 motion-safe:transition-transform motion-safe:duration-150"
          >
            Skip to content
          </a>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
