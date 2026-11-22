
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";

export default defineConfig({
    root: resolve(__dirname, "src"),
    base: "./",
    publicDir: resolve(__dirname, "public"),

    plugins: [
        react(),
        tailwindcss()
    ],

    build: {
        outDir: resolve(__dirname, "dist"),
        emptyOutDir: true,

        rollupOptions: {
            input: {
                popup: resolve(__dirname, "src/popup/index.html"),
                profile: resolve(__dirname, "src/profile/index.html")
            }
        }
    }
});
