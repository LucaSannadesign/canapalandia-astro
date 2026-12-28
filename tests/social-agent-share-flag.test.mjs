import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { loadSocialOptOutSlugs } from "../scripts/social-exclusions.mjs";

const execFileAsync = promisify(execFile);
// Uno slug reale con socialShare: false, scelto dai contenuti del repository.
const BLOCKED = [...loadSocialOptOutSlugs()][0];

test("solo socialShare: false nel frontmatter esclude un articolo", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "can-share-flag-"));
  try {
    await writeFile(path.join(dir, "file-name.mdx"), '---\nslug: "public-slug"\nsocialShare: false\n---\ntesto\n');
    await writeFile(path.join(dir, "allowed.mdx"), "---\nsocialShare: true\n---\n");
    await writeFile(path.join(dir, "unset.md"), "---\ntitle: x\n---\nsocialShare: false\n");
    assert.deepEqual([...loadSocialOptOutSlugs(dir)].sort(), ["file-name", "public-slug"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("senza contenuti leggibili non si procede", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "can-share-flag-"));
  try {
    assert.throws(() => loadSocialOptOutSlugs(dir), /No blog entries/);
    assert.throws(() => loadSocialOptOutSlugs(path.join(dir, "missing")));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// Feed locale: `items` dal più recente; `alternates` collega una pagina alle sue due lingue.
async function withLocalSite(items, alternates, run) {
  const received = [];
  const server = createServer((req, res) => {
    const origin = "http://127.0.0.1:" + server.address().port;
    if (req.url === "/rss.xml") {
      res.writeHead(200, { "content-type": "application/rss+xml" });
      res.end("<rss><channel>" + items.map((slug, index) =>
        `<item><title>${slug}</title><link>${origin}/blog/${slug}/</link><pubDate>` +
        new Date(Date.now() - (index + 1) * 60 * 60 * 1000).toUTCString() +
        "</pubDate><description>Local test</description></item>").join("") + "</channel></rss>");
      return;
    }
    if (req.url === "/make" && req.method === "POST") {
      let data = "";
      req.on("data", (chunk) => { data += chunk; });
      req.on("end", () => {
        received.push(data);
        res.writeHead(200).end("Accepted");
      });
      return;
    }
    const slug = req.url.split("/").filter(Boolean).pop();
    const links = Object.entries(alternates[slug] || {})
      .map(([lang, other]) => `<link rel="alternate" hreflang="${lang}" href="${origin}/blog/${other}/">`)
      .join("");
    res.writeHead(200, { "content-type": "text/html" });
    res.end(`<html><head>${links}<meta property="og:image" content="${origin}/cover.webp"></head><body><h1>${slug}</h1></body></html>`);
  });
  const folder = await mkdtemp(path.join(os.tmpdir(), "can-share-flag-"));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const origin = "http://127.0.0.1:" + server.address().port;
    await run({ origin, folder, received });
  } finally {
    server.close();
    await rm(folder, { recursive: true, force: true });
  }
}

const runSocialAgent = ({ origin, folder }) =>
  execFileAsync(process.execPath, ["scripts/social-agent.mjs"], {
    env: {
      ...process.env,
      RSS_URL: origin + "/rss.xml",
      MAKE_WEBHOOK_URL: origin + "/make",
      SOCIAL_CHANNELS: "facebook,instagram,linkedin",
      STATE_FILE: path.join(folder, "state.json"),
      DRY_RUN: "false",
      MIN_HOURS_BETWEEN_ARTICLES: "36",
    },
    timeout: 14000,
  });

test("il social agent salta l'articolo escluso e passa al successivo", async () => {
  await withLocalSite([BLOCKED, "allowed-article"], {}, async (site) => {
    await runSocialAgent(site);
    assert.equal(site.received.length, 3);
    assert.ok(site.received.every((payload) => payload.includes("allowed-article") && !payload.includes(BLOCKED)));
  });
});

test("il social agent non consegna la coppia se una delle due lingue è esclusa", async () => {
  const alternates = { "english-twin": { it: BLOCKED, en: "english-twin" } };
  await withLocalSite(["english-twin"], alternates, async (site) => {
    const { stdout } = await runSocialAgent(site);
    assert.match(stdout, /Skipping article excluded from social delivery: english-twin/);
    assert.equal(site.received.length, 0);
  });
});

test("Telegram non seleziona un articolo con socialShare: false", async () => {
  await withLocalSite([BLOCKED, "allowed-article"], {}, async ({ origin, folder }) => {
    const stateFile = path.join(folder, "telegram.json");
    await writeFile(stateFile, '{"sentPosts":[]}');
    const env = { ...process.env, RSS_URL: origin + "/rss.xml", STATE_FILE: path.relative(process.cwd(), stateFile), SHARE_MODE: "new" };
    delete env.TELEGRAM_BOT_TOKEN;
    delete env.TELEGRAM_CHAT_ID;
    delete env.MAKE_WEBHOOK_URL;
    const { stdout } = await execFileAsync(process.execPath, ["scripts/auto-share-telegram.mjs", "--dry-run"], {
      env, timeout: 14000,
    });
    assert.match(stdout, /Slug: allowed-article/);
  });
});
