// 数据目录在构建时由 ARCH_DATA 选择，见 vite.config.ts。
import { indexData } from "@/model/catalog";

const fragmentFiles = import.meta.glob<string>("@data/*/**/*.json", {
  query: "?raw",
  import: "default",
  eager: true,
});
const figureFiles = import.meta.glob<string>("@data/*/*.mmd", {
  query: "?raw",
  import: "default",
  eager: true,
});
const migrationFiles = import.meta.glob<string>("@data/*.json", {
  query: "?raw",
  import: "default",
  eager: true,
});

export const {
  diagrams: DIAGRAMS,
  explainers: EXPLAINERS,
  migrations: MIGRATIONS,
  pages: PAGES,
} = indexData(
  { fragments: fragmentFiles, figures: figureFiles, migrations: migrationFiles },
  __ARCH_DATA_PREFIX__,
);
