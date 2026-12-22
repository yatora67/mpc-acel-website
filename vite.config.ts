import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 600, // Three.js is one large file, loaded after the text
    rollupOptions: { input: ["index.html", "admin/index.html"] },
  },
});
