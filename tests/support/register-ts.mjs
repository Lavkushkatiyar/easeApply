import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      // Vite resolves these extensionless TypeScript imports in the extension build.
      if (error.code !== "ERR_MODULE_NOT_FOUND" || !context.parentURL?.endsWith(".ts") ||
          !/^\.{1,2}\//.test(specifier) || /\.(?:[cm]?[jt]sx?|json)$/.test(specifier)) {
        throw error;
      }
      return nextResolve(specifier + ".ts", context);
    }
  },
});
