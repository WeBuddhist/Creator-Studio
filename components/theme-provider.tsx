"use client"

import type { ReactNode } from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"

/* Light or dark, as the `.dark` class on <html> (app/globals.css). The
   choice is the system's until someone picks one in the studio menu
   (components/studio/appearance.tsx); a pick is kept in localStorage and
   holds on every page, the home page and sign-in included. A script in
   <head> sets the class before the first paint, so a dark page never
   flashes light. Nothing animates while the class changes: every colour
   would otherwise ease over at its own pace. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  )
}
