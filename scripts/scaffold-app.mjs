#!/usr/bin/env node
// One-time scaffold for a self-contained Next.js 15 app. Kept for adding future products.
// Usage: node scripts/scaffold-app.mjs <name> <port> [--test]
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const [name, port, ...rest] = process.argv.slice(2);
if (!name || !port) { console.error("usage: scaffold-app.mjs <name> <port> [--test]"); process.exit(1); }
const test = rest.includes("--test");
const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "apps", name);
const w = (p, s) => { const f = join(dir, p); mkdirSync(dirname(f), { recursive: true }); if (!existsSync(f)) writeFileSync(f, s); };
const pkg = {
  name: `paas-${name}`, version: "0.1.0", private: true,
  scripts: { dev: `next dev -p ${port}`, build: "next build", start: `next start -p ${port}`, typecheck: "tsc --noEmit", ...(test ? { test: "vitest run" } : {}) },
  dependencies: { next: "15.5.29", react: "19.2.0", "react-dom": "19.2.0", zod: "3.25.76", "@fontsource-variable/bricolage-grotesque": "5.3.1", "@fontsource/ibm-plex-sans": "5.3.1" },
  devDependencies: { typescript: "5.9.3", "@types/node": "22.19.1", "@types/react": "19.2.2", "@types/react-dom": "19.2.2", tailwindcss: "4.3.5", "@tailwindcss/postcss": "4.3.5", ...(test ? { vitest: "3.2.7" } : {}) },
  engines: { node: ">=20" },
};
w("package.json", JSON.stringify(pkg, null, 2) + "\n");
w("tsconfig.json", JSON.stringify({ compilerOptions: { target: "ES2022", lib: ["dom", "dom.iterable", "esnext"], allowJs: false, skipLibCheck: true, strict: true, noEmit: true, esModuleInterop: true, module: "esnext", moduleResolution: "bundler", resolveJsonModule: true, isolatedModules: true, jsx: "preserve", incremental: true, plugins: [{ name: "next" }], paths: { "@/*": ["./src/*"] } }, include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"], exclude: ["node_modules"] }, null, 2) + "\n");
w("next.config.ts", `import type { NextConfig } from "next";\n\nconst config: NextConfig = { reactStrictMode: true, poweredByHeader: false };\n\nexport default config;\n`);
w("postcss.config.mjs", `export default { plugins: { "@tailwindcss/postcss": {} } };\n`);
w("next-env.d.ts", `/// <reference types="next" />\n/// <reference types="next/image-types/global" />\n\n// NOTE: This file should not be edited\n`);
w("src/app/globals.css", `@import "tailwindcss";\n@import "../shared/theme.css";\n`);
console.log("scaffolded", dir);
