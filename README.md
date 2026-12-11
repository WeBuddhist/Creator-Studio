# WeBuddhist Create

The creator studio from WeBuddhist: tools that take a teaching from the source
text to every screen. It is a separate app from
[buddhistcreators.com](https://buddhistcreators.com). People sign in with
Firebase Authentication, in the Firebase project the WeBuddhist apps share.

[![The WeBuddhist Create home page](docs/images/home.png)](https://create.webuddhist.com)

The first tool is **Publish**: write one post, tailor it for each network,
and send it now or on a schedule to Instagram, Facebook Pages, Threads,
YouTube, LinkedIn and Bluesky.

## Running it locally

```bash
npm install
cp .env.example .env.local     # every setting is explained there
npm run db:migrate
npm run dev
```

With `PUBLISH_WORKER=on`, posts are really sent, to the real accounts you
connect under Publish, Accounts.

`npm run check` runs what CI runs: lint, formatting, types, tests and the
migration check. The tests make their own database and refuse to reach a real
network.

Code is formatted with Prettier (`.prettierrc.json`). A pre-commit hook
formats the files you are committing; `npm install` turns it on. `npm run
format` formats everything.

## Where things are

- How Publish works is written where it happens: start at `lib/publish/types.ts` and `lib/publish/worker.ts`.
- [docs/operations.md](docs/operations.md): deploying, and what to do when something is stuck.
- [docs/platform-setup.md](docs/platform-setup.md): the developer app each network needs, and its review.
