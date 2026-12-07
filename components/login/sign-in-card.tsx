import { AppleLogoIcon, WarningCircleIcon } from "@phosphor-icons/react/dist/ssr"

import { Button } from "@/components/ui/button"
import { CONNECTIONS, providerLoginUrl } from "@/lib/auth0"
import { site } from "@/lib/site"

/* The sign-in block. Each button is a plain navigation to the SDK's
   /auth/login with a `connection`, so Google and Apple open the provider
   straight away and Auth0's own chooser never shows. They are the only
   ways in: a first sign-in creates the account, so there is no separate
   sign-up.

   Plain anchors, not <Link>: /auth/login is served by the proxy, and a
   prefetch of it would start a sign-in nobody asked for. */

function GoogleMark({ className }: { className?: string }) {
  // Google's four-colour G, the one form its brand guidelines allow, so it
  // is the one icon here that does not take the text colour.
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3.01h3.88c2.27-2.09 3.58-5.17 3.58-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.11A11.99 11.99 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.29 14.28A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.28V6.61H1.28A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4.01-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.28 6.61l4.01 3.11C6.23 6.88 8.88 4.77 12 4.77Z"
      />
    </svg>
  )
}

const provider = "h-11 w-full gap-2.5 text-sm"

export function SignInCard({
  returnTo,
  failed = false,
}: {
  /** A path on this site, already checked (safeReturnTo). */
  returnTo: string
  /** The last attempt did not finish: say so, and how to carry on. */
  failed?: boolean
}) {
  return (
    <div className="w-full">
      <h1
        id="login-title"
        className="text-3xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-4xl"
      >
        Sign in to {site.name}
      </h1>
      <p className="mt-4 text-base leading-relaxed text-pretty text-muted-foreground">
        Use the Google or Apple account you use on Buddhist Creators.
      </p>

      {failed ? (
        <p className="mt-6 flex items-start gap-2.5 border bg-muted px-3.5 py-3 text-sm leading-normal">
          <WarningCircleIcon
            weight="fill"
            aria-hidden="true"
            className="mt-px size-[1.125rem] shrink-0 text-destructive"
          />
          Sign-in was not completed. Choose an account to try again.
        </p>
      ) : null}

      <div className="mt-8 flex flex-col gap-3">
        <Button
          variant="outline"
          nativeButton={false}
          className={provider}
          render={<a href={providerLoginUrl(returnTo, CONNECTIONS.google)} />}
        >
          <GoogleMark className="size-[1.125rem]" />
          Continue with Google
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          className={provider}
          render={<a href={providerLoginUrl(returnTo, CONNECTIONS.apple)} />}
        >
          {/* Apple's mark sits low in its box; a hair up centres it on the text. */}
          <AppleLogoIcon weight="fill" className="size-[1.125rem] -translate-y-px" />
          Continue with Apple
        </Button>
      </div>

      <p className="mt-6 text-[0.8125rem] leading-normal text-pretty text-muted-foreground">
        No account yet? Your first sign-in creates one.
      </p>
    </div>
  )
}
