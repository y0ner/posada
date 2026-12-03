import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    fileParallelism: false,
    env: {
      NODE_ENV: "test",
      DB_ENGINE: "sqlite",
      DB_STORAGE: ":memory:",
      JWT_SECRET: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    },
  },
});
