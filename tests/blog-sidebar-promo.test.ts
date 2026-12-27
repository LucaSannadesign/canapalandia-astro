import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

describe("Bilingual advertising sidebar banner", () => {
  const promo = read("src/components/blog/SidebarPromo.astro");
  it("uses the same card once in both language sidebars", () => {
    for (const [file, lang] of [["BlogSidebar", "it"], ["EnglishBlogSidebar", "en"]]) {
      const sidebar = read("src/components/blog/" + file + ".astro");
      assert.equal(sidebar.split('<SidebarPromo lang="' + lang + '" />').length, 2);
      assert.ok(sidebar.includes('import SidebarPromo from "./SidebarPromo.astro"'));
      assert.ok(!sidebar.includes('class="promo-card"'));
    }
    assert.equal(promo.split('class="promo-card"').length, 2);
  });

  it("keeps localized copy and advertising destinations", () => {
    assert.match(promo, /it: \{[\s\S]*?Hai un progetto da far conoscere\?[\s\S]*?href: "\/pubblicita\/"[\s\S]*?Scopri le opportunità/);
    assert.match(promo, /en: \{[\s\S]*?Have a project you'd like to showcase\?[\s\S]*?href: "\/en\/advertising\/"[\s\S]*?Explore opportunities/);
    assert.ok(read("src/pages/en/advertising.astro").length > 0);
  });

  it("uses the existing desktop sticky and mobile inline layout for both languages", () => {
    const route = read("src/pages/blog/[slug].astro");
    assert.match(route, /@media \(min-width: 1024px\)[\s\S]*?\.post-sidebar :global\(\.editorial-sidebar\),\s*\.post-sidebar :global\(\.english-sidebar\)\s*\{\s*min-height: 100%;[\s\S]*?\.post-sidebar :global\(\.promo-card\)\s*\{\s*position: sticky;/);
    assert.match(route, /@media \(max-width: 1023px\)[\s\S]*?\.post-sidebar :global\(\.promo-card\)\s*\{\s*position: relative;/);
  });
});
