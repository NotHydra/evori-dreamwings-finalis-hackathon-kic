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
    // index.css imports the token file from ../design-system, which sits outside
    // this Vite root. Without this the dev server refuses to serve it.
    fs: {
      allow: [path.resolve(root, "..")],
    },
  },
})
