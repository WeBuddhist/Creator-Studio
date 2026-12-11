import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { AccountMenu } from "@/components/studio/account-menu"
import { LOGOUT_PATH } from "@/lib/sign-in"

/* The account's button, rendered to HTML. It does not open the menu. */

describe("the account's menu", () => {
  const html = renderToStaticMarkup(
    <AccountMenu>
      <span>Someone</span>
    </AccountMenu>,
  )

  it("is a button that says it opens a menu, with who is signed in on it", () => {
    const button = html.match(/<button\b[^>]*>/)?.[0]
    expect(button).toContain('aria-haspopup="menu"')
    expect(html).toContain("Someone")
  })

  it("signs out with a POST, never a link", () => {
    expect(html).toMatch(new RegExp(`<form\\b[^>]*action="${LOGOUT_PATH}"[^>]*method="post"`))
    expect(html).not.toContain(`href="${LOGOUT_PATH}"`)
  })
})
