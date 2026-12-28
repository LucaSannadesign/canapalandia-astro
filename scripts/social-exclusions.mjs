import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BLOG_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/content/blog");

/**
 * Slug degli articoli con `socialShare: false` nel frontmatter.
 * Il flag assente o `true` non esclude nulla.
 * Se i contenuti non sono leggibili lancia un errore: meglio nessun invio che un invio non voluto.
 */
export function loadSocialOptOutSlugs(blogDir = BLOG_DIR) {
  const files = fs.readdirSync(blogDir, { recursive: true }).filter((file) => /\.mdx?$/.test(file));
  if (!files.length) throw new Error(`No blog entries found to check socialShare in ${blogDir}`);

  const slugs = new Set();
  for (const file of files) {
    const source = fs.readFileSync(path.join(blogDir, file), "utf8");
    const frontmatter = source.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/)?.[1] || "";
    if (!/^socialShare:[ \t]*(?:false|False|FALSE)[ \t]*(?:#.*)?\r?$/m.test(frontmatter)) continue;

    // Lo slug nell'URL può venire dal frontmatter o dal nome del file: si escludono entrambi.
    slugs.add(path.basename(file).replace(/\.mdx?$/, ""));
    const declared = frontmatter.match(/^slug:[ \t]*["']?([^"'\r\n#]+)/m)?.[1].trim();
    const leaf = declared?.split("/").filter(Boolean).pop();
    if (leaf) slugs.add(leaf);
  }
  return slugs;
}
