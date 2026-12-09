import type { Metadata } from "next"

import { Footer } from "@/components/home/footer"
import { Hero } from "@/components/home/hero"
import { Integrations } from "@/components/home/integrations"
import { Features } from "@/components/home/sections"

export const metadata: Metadata = { alternates: { canonical: "/" } }

export default function Home() {
  return (
    <>
      <main id="content" tabIndex={-1} className="outline-none">
        <Hero />
        <Features />
        <Integrations />
      </main>
      <Footer />
    </>
  )
}
