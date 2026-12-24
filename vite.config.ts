import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** Vercel answers /shop with shop/index.html by itself, and /about in the same way. The local servers need to be told. */
const folders = (): Plugin => {
  const add = (server: { middlewares: { use: (f: (req: { url?: string }, res: unknown, next: () => void) => void) => void } }) => {
    server.middlewares.use((req, _res, next) => { req.url = req.url?.replace(/^\/(shop|about|admin)(?=$|\?)/, "/$1/"); next(); });
  };
  return { name: "folders", configureServer: add, configurePreviewServer: add };
};

export default defineConfig({
  plugins: [react(), folders()],
  build: {
    chunkSizeWarningLimit: 600, // Three.js is one large file, loaded after the text
    rollupOptions: { input: ["index.html", "shop/index.html", "about/index.html", "admin/index.html"] },
  },
});
