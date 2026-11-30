import { defineConfig } from "vite";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
    publicDir: false,

    build: {
        outDir: resolve(__dirname, "dist"),
        emptyOutDir: false,

        rollupOptions: {
            input: resolve(__dirname, "src/content/content.ts"),

            output: {
                format: "iife",
                entryFileNames: "content/content.js",
            }
        }
    }
});