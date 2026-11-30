
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";


const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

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
