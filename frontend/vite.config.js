import process from "node:process";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwind()],
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/qa-output/django-*/**",
      ],
    },
    watch: { ignored: ["**/qa-output/django-*/**"] },
    proxy: {
      "/api/v1/": {
        target:
          loadEnv(mode, process.cwd(), "DJANGO_").DJANGO_PROXY_TARGET ||
          "http://127.0.0.1:8184",
        changeOrigin: true,
      },
    },
  },
}));
