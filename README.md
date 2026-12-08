# WeBuddhist Create

The creator studio from WeBuddhist: tools that take a teaching from the source
text to every screen. It is a separate app from
[buddhistcreators.com](https://buddhistcreators.com) and shares only its
sign-in (the same Auth0 tenant).

The first tool is **Publish**: write one post, tailor it for each network,
and send it now or on a schedule to Instagram, Facebook Pages, Threads,
YouTube, LinkedIn and Bluesky.

## Running it locally

```bash
npm install
cp .env.example .env.local     # then fill in the Auth0 values
createdb studio_creator_dev
npm run db:migrate
npm run dev
```

Open <http://localhost:3000>. With `PUBLISH_WORKER=on` (the default in
`.env.example`) posts are actually sent, to the real accounts you connect
under Publish, Accounts. There is no pretend network in the app; the tests
have their own (`tests/sandbox-network.ts`).

| Command | What it does |
| --- | --- |
| `npm run dev` | The app, with the publish worker if `PUBLISH_WORKER=on` |
| `npm test` | All tests. They use their own database, `studio_creator_test`, and never talk to a real network or to AWS |
| `npm run lint` | ESLint |
| `npm run db:generate` | Write a migration after changing `lib/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |

## Where things are

- [docs/architecture.md](docs/architecture.md): how a post gets from the composer to a network.
- [docs/operations.md](docs/operations.md): deploying, settings, and what to do when something is stuck.
- [docs/platform-setup.md](docs/platform-setup.md): the developer app each network needs, and its review.
