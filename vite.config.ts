import { defineConfig } from "vitest/config";

const puertoApi = process.env.PORT ?? "3001";

export default defineConfig({
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": {
        target: `http://127.0.0.1:${puertoApi}`,
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      input: {
        plano: "index.html",
        jugar: "jugar.html",
        vueltas: "vueltas.html",
      },
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});