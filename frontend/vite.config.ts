import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { fileURLToPath } from "node:url"

const srcDir = fileURLToPath(new URL("./src", import.meta.url))

const apiProxy = {
  "/api": {
    target: "http://127.0.0.1:8080",
    changeOrigin: true,
    secure: false,
    
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": srcDir,
    },
  },
  server: {
    port : 5173,
    allowedHosts: [".trycloudflare.com"],
    proxy: apiProxy,
  },
  preview: {
    port: 4173,
    allowedHosts: [".trycloudflare.com"],
    proxy: apiProxy,
  },
})