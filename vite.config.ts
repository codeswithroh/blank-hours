import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const page = (path: string) => new URL(path, import.meta.url).pathname

export default defineConfig({
  plugins: [react()],
  define: {
    __BACKEND_URL__: JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ""),
    __BACKEND_KEY__: JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? "hpk_v1.local"),
  },
  build: {
    rolldownOptions: {
      input: { landing: page("index.html"), desk: page("desk/index.html"), method: page("method/index.html") },
    },
  },
  server: { proxy: { "/rest": { target: "http://localhost:3999", rewrite: (path) => path.replace(/^\/rest/, "") } } },
  preview: { proxy: { "/rest": { target: "http://localhost:3999", rewrite: (path) => path.replace(/^\/rest/, "") } } },
})
