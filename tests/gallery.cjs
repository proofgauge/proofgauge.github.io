// Exercise the static page over loopback. No remote services or previews required.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { chromium } = require("playwright");
const { repos, categories } = require("../gallery/repos.json");
const checks = require("../gallery/checks.json");
const pageSource = fs.readFileSync(path.join(__dirname, "../gallery/index.html"));
const server = http.createServer((req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(pageSource);
});

async function main() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const url = "http://127.0.0.1:" + server.address().port + "/gallery/?ref=home";
    const page = await browser.newPage({reducedMotion:"reduce"});
    const errors = [], remote = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", route => {
      const href = route.request().url();
      if (href.startsWith(url)) return route.continue();
      remote.push(href);
      return route.abort();
    });
    const count = () => page.locator(".card").count();
    const grid = page.locator("#grid");
    const q = page.locator("#q");
    const screenshot = async name => {
      if (process.env.SCREENSHOTS) {
        await page.screenshot({path: path.join(process.env.SCREENSHOTS, name + ".png")});
      }
    };
    await page.goto(url + "#evidence=1&view=list");
    assert.deepEqual(errors, []);
    assert.equal(await count(), Object.keys(checks).length);
    assert.deepEqual(remote, []);
    assert.equal(await page.locator("img").count(), 0);
    for (const [name, details] of Object.entries(checks)) {
      const card = page.locator(".card").filter({has:page.getByRole("heading", {name, exact:true})});
      const base = "https://github.com/proofgauge/" + name;
      assert.equal(await card.locator(".project").getAttribute("href"), base);
      assert.equal(await card.getByText("Test files").getAttribute("href"), base + "/tree/main/" + details.suite);
      assert.equal(await card.getByText("CI history").getAttribute("href"), base + "/actions/workflows/" + details.workflow);
      await card.locator("summary").click();
      assert.equal(await card.locator("code").innerText(), details.command);
    }
    await page.evaluate(() => scrollTo(0,0));
    await screenshot("proof-list");
    for (const width of [320, 390, 721, 768, 1024, 1440]) {
      await page.setViewportSize({width, height:850});
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      assert.ok(await page.evaluate(() => {
        const left = selector => document.querySelector(selector).getBoundingClientRect().left;
        return left("h1") >= 16 && left("h1") === left("#q") && left(".brand") === left("#grid");
      }));
      if (width === 390) await screenshot("proof-phone");
    }
    await page.locator("#reset").click();
    assert.equal(await count(), repos.length);
    assert.equal(await page.locator("img").count(), 0);
    for (const c of categories) {
      await page.selectOption("#cat", c.key);
      assert.equal(await count(), c.count);
    }
    await page.selectOption("#cat", "ai");
    await page.selectOption("#lang", "TypeScript");
    assert.equal(await count(), repos.filter(r => r.category === "ai" && r.language === "TypeScript").length);
    await page.keyboard.press("/");
    assert.ok(await q.evaluate(el => el === document.activeElement));
    await q.fill("ＤＯＮＥ　検証");
    assert.equal(await grid.locator("h2").innerText(), "done-gauge");
    assert.equal(await grid.locator("mark").first().innerText(), "done");
    await page.reload();
    assert.equal(await count(), 1);
    assert.equal(new URL(page.url()).search, "?ref=home");
    await q.press("Escape");
    assert.equal(await q.inputValue(), "");
    await q.fill('<img src="x"> [.*$^\\?]');
    assert.equal(await count(), 0);
    await page.locator("#empty button").click();
    assert.equal(await count(), repos.length);
    await q.fill("mark ".repeat(30));
    assert.equal(await grid.locator("mark mark").count(), 0);
    await page.locator(".erase").click();
    assert.deepEqual(remote, []);
    await page.locator("#cards").click();
    await page.waitForFunction(() => ![...document.images].some(img => img.getBoundingClientRect().top < innerHeight));
    assert.ok(remote.length > 0 && remote.every(href => href.startsWith("https://raw.githubusercontent.com/proofgauge/")));
    assert.ok(await page.locator(".fallback").first().isVisible());
    await screenshot("proof-grid");
    for (const width of [320, 390, 768, 1024]) {
      await page.setViewportSize({width, height:900});
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      assert.ok(await page.evaluate(() => {
        const left = selector => document.querySelector(selector).getBoundingClientRect().left;
        return left("h1") >= 16 && left("h1") === left("#q") && left(".brand") === left("#grid");
      }));
    }
    await page.locator("#featured").click();
    assert.equal(await count(), Object.keys(checks).length);
    await page.goBack();
    await page.waitForFunction(n => document.querySelectorAll(".card").length === n, repos.length);
    await page.goForward();
    await page.waitForFunction(() => document.getElementById("evidence").checked);
    await page.evaluate(() => location.hash = "cat=bogus&lang=absent&view=list&q=当番");
    await page.waitForFunction(() => document.getElementById("q").value === "当番");
    assert.equal(await grid.locator("h2").innerText(), "toban");
    assert.deepEqual(errors, []);
    const plain = await browser.newPage({javaScriptEnabled:false});
    await plain.goto(url);
    assert.equal(await plain.locator("noscript li").count(), repos.length);
    assert.equal(await plain.locator('noscript a[href*="/actions/workflows/"]').count(), Object.keys(checks).length);
    assert.equal(await plain.locator(".controls").isVisible(), false);
    console.log("Gallery passed: filters, history, search safety, test links, image failures, screen widths and no-JS.");
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
