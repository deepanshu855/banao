import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    hmr: {
      // Stabilise HMR — prevents reloads triggered by unrelated socket errors.
      clientPort: 5173,
    },
    proxy: {
      // REST API — forwarded to the backend/ingress
      "/api/agent": { target: "http://127.0.0.1:80", changeOrigin: true, ws: true },
      "/api": {
        target: "http://127.0.0.1:80",
        changeOrigin: true,
        secure: false,
        configure: (proxy) => {
          proxy.on("error", (err) => console.log("proxy error", err));
          proxy.on("proxyReq", (upstream, req, res) => {
            if (req.url?.startsWith("/api/ai/invoke")) {
              res.once("close", () => { if (!res.writableEnded) upstream.destroy(); });
            }
          });
          proxy.on("proxyRes", (res, req) =>
            console.log("API response", res.statusCode),
          );
        },
      },
    },
  },
});
