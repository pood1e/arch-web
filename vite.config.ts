/// <reference types="vitest/config" />
import { readdirSync, statSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// ARCH_DATA 指向数据目录，默认为 example：每个一级子目录是一张结构图或一个示意图页，根目录的 *.json 为演进路线。
const data = resolve(process.env.ARCH_DATA || "example");
const singleFile = process.env.ARCH_SINGLEFILE === "1";
const outDir = process.env.ARCH_OUT_DIR || "dist";
const isTest = !!process.env.VITEST;

const path = relative(import.meta.dirname, data)
  .split(sep)
  .join("/");
const prefix = path.startsWith("..") ? `${path}/` : `/${path}/`;

/** 检查数据目录是否包含 Mermaid 示意图，单文件模式下按需裁剪 Mermaid 体积。 */
function hasExplainers(dir: string): boolean {
  try {
    for (const entry of readdirSync(dir)) {
      const full = resolve(dir, entry);
      if (!statSync(full).isDirectory()) continue;
      if (readdirSync(full).some((file) => file.endsWith(".mmd"))) return true;
    }
  } catch {
    return true;
  }
  return false;
}

const withExplainers = hasExplainers(data);
const elkModule = singleFile || isTest ? "./src/layout/elkBundled.ts" : "./src/layout/elkWorker.ts";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(singleFile ? [viteSingleFile({ removeViteModuleLoader: true })] : []),
  ],
  define: {
    __ARCH_DATA_PREFIX__: JSON.stringify(prefix),
    __ARCH_SINGLEFILE__: JSON.stringify(singleFile),
    __ARCH_HAS_EXPLAINERS__: JSON.stringify(withExplainers),
  },
  resolve: {
    alias: [
      ...(singleFile && !withExplainers
        ? [
            {
              find: "@/lib/mermaid",
              replacement: new URL("./src/lib/mermaidStub.ts", import.meta.url).pathname,
            },
          ]
        : []),
      { find: "@elk-engine", replacement: new URL(elkModule, import.meta.url).pathname },
      { find: "@data", replacement: `${data}/` },
      { find: "@", replacement: new URL("./src/", import.meta.url).pathname },
    ],
  },
  server: { fs: { allow: [".", data] } },
  build: {
    outDir,
    ...(singleFile
      ? {
          assetsInlineLimit: Number.MAX_SAFE_INTEGER,
          cssCodeSplit: false,
        }
      : {}),
  },
  test: {
    include: ["src/**/*.test.ts", `${path}/**/*.test.ts`],
    environment: "node",
  },
});
