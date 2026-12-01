// Escribe docs/guia-panel.md desde src/lib/admin/guide.ts (la misma fuente que la página "Ayuda" del panel).
//   pnpm docs:guia
import { writeFile } from "node:fs/promises";
import { guideMarkdown } from "../../src/lib/admin/guide.ts";

await writeFile("docs/guia-panel.md", guideMarkdown());
console.log("docs/guia-panel.md actualizado.");
