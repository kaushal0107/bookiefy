import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["server/**/*.test.ts"],
    environment: "node",
    env: {
      ALLOW_DEV_TOKENS: "true",
      ALLOW_MOCK_PAYMENTS: "true",
    },
    testTimeout: 30000,
    hookTimeout: 30000,
    pool: "forks",
    fileParallelism: false,
  },
});
