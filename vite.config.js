import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
    // No `hmr.port` pin: pinning it to 3000 meant that whenever the dev server
    // ran on any other port, HMR kept dialling 3000 — which left that port
    // answering plain HTTP requests with "426 Upgrade Required" and broke hot
    // reload. Vite now follows the dev server's own port automatically.
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
        changeOrigin: true,
      }
    }
  },
});
