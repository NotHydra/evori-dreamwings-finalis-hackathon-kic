/// <reference types="vitest/config" />
import path from "node:path"

import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const root = import.meta.dirname

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(root, "./src"),
    },
  },
  server: {
    // index.css imports tokens from ../design-system, outside this Vite root.
    fs: {
      allow: [path.resolve(root, "..")],
    },
  },
  test: {
    // Only pure helpers are unit-tested, so no DOM environment is needed.
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
})
