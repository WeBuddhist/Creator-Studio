"use client"

import { useSyncExternalStore } from "react"
import { useTheme } from "next-themes"
import { DesktopIcon, MoonIcon, SunIcon, type Icon } from "@phosphor-icons/react"

import { cn } from "@/lib/utils"

/* Light, dark or the system's choice: three radio buttons, so the arrow
   keys move between them. The choice holds across pages
   (components/theme-provider.tsx). It takes its colour from the text around
   it, so it sits as well on the studio menu's red as on the page. `compact`
   is the icons alone, for a header. */

const choices: { value: string; label: string; icon: Icon }[] = [
  { value: "system", label: "System", icon: DesktopIcon },
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
]

// The choice is the browser's (localStorage), so the server, and the first
// render in the browser, know nothing: no button is checked until mounted.
const subscribe = () => () => {}
const useMounted = () => useSyncExternalStore(subscribe, () => true, () => false)

export function Appearance({ compact, className }: { compact?: boolean; className?: string }) {
  const { theme, setTheme } = useTheme()
  const mounted = useMounted()

  return (
    <fieldset className={className}>
      <legend className={compact ? "sr-only" : "mb-2 text-xs opacity-70"}>Appearance</legend>
      <div className={cn("flex", !compact && "-mx-2.5 flex-wrap")}>
        {choices.map(({ value, label, icon: Glyph }) => (
          <label
            key={value}
            className={cn(
              "flex cursor-pointer items-center gap-1.5 opacity-70 outline-offset-2 outline-current transition-opacity duration-150 has-checked:bg-current/15 has-checked:opacity-100 has-focus-visible:outline-2 hover:opacity-100",
              compact ? "size-8 justify-center" : "px-2.5 py-1.5 text-sm",
            )}
          >
            <input
              type="radio"
              name="appearance"
              value={value}
              checked={mounted && theme === value}
              onChange={() => setTheme(value)}
              className="sr-only"
            />
            <Glyph className="size-4" aria-hidden />
            <span className={cn(compact && "sr-only")}>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
