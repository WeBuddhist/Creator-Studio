// A migration that has reached the main branch has been applied to the
// production database (the deploy runs `npm run db:migrate`), so it is never
// edited or removed: a change to the schema is a new migration. This fails
// when the files under drizzle/ differ from <base> in any other way than by
// additions.
//
//   node scripts/check-migrations.mjs [base]     base defaults to origin/main
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"

const JOURNAL = "drizzle/meta/_journal.json"
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim()

const base = process.argv[2] ?? "origin/main"
let from
try {
  from = git("merge-base", base, "HEAD")
} catch {
  console.error(`check-migrations: cannot find "${base}" (fetch it, or name another base).`)
  process.exit(2)
}

// Against the working tree, so a change that is not committed yet counts.
const changed = git("diff", "--name-status", "--no-renames", from, "--", "drizzle")
  .split("\n")
  .filter(Boolean)
  .map((line) => line.split("\t"))

const problems = []
for (const [status, file] of changed) {
  if (status === "A") continue
  if (status === "M" && file === JOURNAL) {
    const before = JSON.parse(git("show", `${from}:${JOURNAL}`)).entries
    const after = JSON.parse(readFileSync(JOURNAL, "utf8")).entries
    const kept = before.every((entry, index) => JSON.stringify(entry) === JSON.stringify(after[index]))
    if (!kept) problems.push(`${JOURNAL}: an entry that is already on ${base} was changed or removed`)
    continue
  }
  problems.push(`${file}: ${status === "D" ? "removed" : "changed"}`)
}

if (problems.length > 0) {
  console.error(`Migrations already on ${base} must not change. Write a new one (npm run db:generate) instead:\n`)
  for (const problem of problems) console.error(`  ${problem}`)
  process.exit(1)
}
console.log(`Migrations: nothing already on ${base} was changed.`)
