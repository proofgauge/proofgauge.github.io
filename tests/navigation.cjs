// Exercise the real page with a small synthetic catalogue, offline clipboard
// stubs and intercepted image requests. Nothing is sent to an external site.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test, before, after } = require("node:test");
const { chromium } = require("playwright");

const base = "http://127.0.0.1:41031/gallery/";
const url = base + "?ref=unrelated";
const categories = [{ key:"demo", label:"Demo", count:3 }];
const repos = ["alpha", "beta", "gamma"].map((name, i) => ({
  name, description:["Japanese 日本語", "English project", "Japanese text"][i],
  category:"demo", category_label:"Demo", language:i === 2 ? "Ruby" : "Python",
  url:base + name, thumbnails:i ? [] : [base + "first.png", base + "second.png"]
}));
const checks = {alpha:{suite:"tests", workflow:"ci.yml", command:"example", focus:"Search", terms:"fixture"}};
const source = fs.readFileSync(path.join(__dirname, "../gallery/index.html"), "utf8");
const html = source.replace(/<!-- generated:catalog -->[\s\S]*?<!-- \/generated:catalog -->/, () =>
  '<script id="data" type="application/json">' + JSON.stringify({repos, categories}) + '</script>' +
  '<script id="checks" type="application/json">' + JSON.stringify(checks) + '</script>'
);
let browser;
before(async () => { browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}); });
after(async () => { await browser?.close(); });

async function open(t, hash = "view=list", imageHandler) {
  const page = await browser.newPage({reducedMotion:"reduce"});
  page.setDefaultTimeout(15000);
  const errors = [];
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    window.writes = [];
    Object.defineProperty(navigator, "clipboard", {
      value: {writeText: async value => window.writes.push(value)},
    });
  });
  await page.route("**/*", route => {
    const request = route.request();
    if (request.url() === url && request.resourceType() === "document") {
      return route.fulfill({status:200, contentType:"text/html; charset=utf-8", body:html});
    }
    if (imageHandler && request.resourceType() === "image") return imageHandler(route);
    errors.push("Unplanned request " + request.url());
    return route.abort();
  });
  await page.goto(url + "#" + hash, {waitUntil:"domcontentloaded"});
  await page.locator("#q").waitFor();
  return page;
}

test("Back restores the incoming search and each completed edit in one step", async t => {
  const page = await open(t, "q=alpha&view=list");
  const q = page.locator("#q");
  const initial = await page.evaluate(() => history.length);
  for (const word of ["b", "be", "bet", "beta"]) await q.fill(word);
  assert.equal(await page.evaluate(() => history.length), initial + 1);
  await q.press("Enter");
  await q.fill("gamma");
  for (const [direction, expected] of [
    ["goBack", "beta"], ["goBack", "alpha"], ["goForward", "beta"], ["goForward", "gamma"]
  ]) {
    await page[direction]();
    await page.waitForFunction(v => document.querySelector("#q").value === v, expected);
    assert.equal(await page.locator(".card h2").innerText(), expected);
    assert.equal(new URL(page.url()).search, "?ref=unrelated");
  }
  await q.press("Escape");
  assert.equal(await q.inputValue(), "");
  await page.goBack();
  await page.waitForFunction(() => document.querySelector("#q").value === "gamma");
});

test("Japanese composition leaves results and URL unchanged until commit", async t => {
  const page = await open(t);
  const q = page.locator("#q");
  await q.focus();
  await q.evaluate(el => {
    el.dispatchEvent(new CompositionEvent("compositionstart"));
    el.value = "にほ";
    el.dispatchEvent(new InputEvent("input", {isComposing:true}));
    el.dispatchEvent(new KeyboardEvent("keydown", {key:"Escape", bubbles:true, isComposing:true}));
  });
  assert.equal(await q.inputValue(), "にほ");
  assert.equal(await page.locator(".card").count(), 3);
  assert.equal(new URL(page.url()).hash, "#view=list");
  await q.evaluate(el => {
    el.value = "日本語";
    el.dispatchEvent(new CompositionEvent("compositionend", {data:el.value}));
    el.dispatchEvent(new InputEvent("input"));
  });
  assert.equal(await page.locator(".card h2").innerText(), "alpha");
  assert.equal(await page.locator(".card mark").innerText(), "日本語");
  assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get("q"), "日本語");
  await page.goBack();
  await page.waitForFunction(() => document.querySelectorAll(".card").length === 3);
});

test("only requested public filters are copied, even from a tracked URL", async t => {
  const page = await open(t, "view=list&cat=demo&lang=Python&evidence=1&q=日本語&other=discard");
  const button = page.locator("#share");
  assert.deepEqual(await page.evaluate(() => window.writes), []);
  await button.focus();
  await button.press("Enter");
  await page.waitForFunction(() => window.writes.length);
  assert.equal(await button.evaluate(el => el === document.activeElement), true);
  const [link] = await page.evaluate(() => window.writes);
  const expected = new URL(await page.locator('link[rel="canonical"]').getAttribute("href"));
  expected.hash = new URLSearchParams({cat:"demo",lang:"Python",q:"日本語",evidence:"1",view:"list"});
  assert.equal(link, expected.href);
  await page.locator("#reset").click();
  assert.equal(await page.locator("#shareStatus").textContent(), "");
  await page.evaluate(hash => { location.hash = hash; }, expected.hash);
  await page.waitForFunction(() => document.querySelector("#evidence").checked);
  assert.equal(await page.locator(".card h2").innerText(), "alpha");
  assert.equal(await page.locator("img").count(), 0);
});

test("denied clipboard access offers selected text and Escape returns focus", async t => {
  const page = await open(t, "view=list&q=" + "a".repeat(159) + "🌱");
  assert.equal(await page.locator("#q").inputValue(), "a".repeat(159));
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => { throw new Error("unavailable"); };
  });
  await page.locator("#share").click();
  const fallback = page.locator("#shareUrl");
  assert.ok(await fallback.evaluate(el =>
    el.readOnly && el.selectionStart === 0 && el.selectionEnd === el.value.length && el.value.length > 159));
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({width,height:800});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  await fallback.press("Escape");
  assert.ok(await fallback.isHidden());
  assert.equal(await page.evaluate(() => document.activeElement.id), "share");
});

test("a late clipboard rejection cannot expose a stale link", async t => {
  const page = await open(t, "view=list&q=alpha");
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => new Promise((_, reject) => { window.failCopy = reject; });
  });
  await page.locator("#share").click();
  await page.locator("#q").fill("beta");
  await page.evaluate(() => window.failCopy(new Error("too late")));
  assert.ok(await page.locator("#shareUrl").isHidden());
  assert.equal(await page.locator("#shareStatus").textContent(), "");
  assert.equal(await page.evaluate(() => document.activeElement.id), "q");
});

test("retained cards stay attached and previously hidden results return in order", async t => {
  const page = await open(t);
  await page.locator("summary").click();
  const deltas = await page.evaluate(() => {
    const grid = document.querySelector("#grid");
    const observer = new MutationObserver(() => {});
    observer.observe(grid, {childList:true});
    const q = document.querySelector("#q");
    return ["a", "japanese", "alpha", ""].map(value => {
      q.value = value;
      q.dispatchEvent(new InputEvent("input"));
      const mutations = observer.takeRecords();
      return [mutations.reduce((n, r) => n + r.removedNodes.length, 0),
              mutations.reduce((n, r) => n + r.addedNodes.length, 0)];
    });
  });
  assert.deepEqual(deltas, [[0,0], [1,0], [1,0], [0,2]]);
  assert.deepEqual(await page.locator(".card h2").allTextContents(), ["alpha", "beta", "gamma"]);
  assert.ok(await page.locator("details[open] code").isVisible());
  assert.ok(await page.locator("summary").evaluate(el => document.activeElement === el));
});

test("switching to text stops pending thumbnail retries and grid can recover", async t => {
  const requests = [];
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const page = await open(t, "q=alpha", async route => {
    requests.push(route.request().url());
    await pending;
    await route.fulfill({status:404, body:"missing"});
  });
  try {
    await page.locator("img").scrollIntoViewIfNeeded();
    await page.evaluate(() => { window.oldImage = document.images[0]; });
    await page.locator("#list").click();
    assert.equal(await page.locator("img").count(), 0);
    assert.ok(await page.evaluate(() => {
      const image = window.oldImage;
      image.dispatchEvent(new Event("error"));
      return image.onerror === null && !image.hasAttribute("src");
    }));
  } finally {
    release();
  }
  assert.deepEqual(requests, [base + "first.png"]);
  await page.locator("#cards").click();
  await page.waitForFunction(() => !document.images.length);
  assert.deepEqual(requests, [base + "first.png", base + "first.png", base + "second.png"]);
  assert.ok(await page.locator(".fallback").isVisible());
  await page.locator("#q").fill("no matches");
  await page.locator("#q").fill("alpha");
  assert.ok(await page.locator(".fallback").isVisible());
  assert.equal(await page.locator("img").count(), 0);
  assert.equal(requests.length, 3);
});
