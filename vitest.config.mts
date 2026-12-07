import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: {
    alias: {
      "server-only": fileURLToPath(new URL("./tests/server-only.ts", import.meta.url)),
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  test: {
    include: ["{lib,components,app}/**/*.test.{ts,tsx}"],
    // Makes and migrates the test database once (tests/database.ts names it).
    globalSetup: ["./tests/global-setup.ts"],
    // Points lib/db at it in every test file.
    setupFiles: ["./tests/setup.ts"],
    // The files share one database, so they take turns.
    fileParallelism: false,
  },
})
