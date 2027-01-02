/* Web sürümünü gerçek tarayıcıda, GitHub Pages'teki gibi /chartie/ klasöründen sunarak dener. */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright-core");

const APP = path.join(__dirname, "..", "..", "app");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1";
let server, browser, url;

test.before(async () => {
  server = http.createServer((req, res) => {
    const at = new URL(req.url, "http://localhost").pathname, file = path.join(APP, at.replace(/^\/chartie/, "").replace(/\/$/, "/index.html"));
    if (!at.startsWith("/chartie/") || !fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(fs.readFileSync(file));
  });
  await new Promise(done => server.listen(0, "127.0.0.1", done));
  url = `http://127.0.0.1:${server.address().port}/chartie/`;
  browser = await chromium.launch({ channel: process.env.BROWSER || "chrome" });
});
test.after(async () => { await browser.close(); server.close(); });

async function open(options) {
  const page = await (await browser.newContext(options)).newPage(), problems = [];
  page.on("pageerror", e => problems.push(e.message));
  page.on("console", m => { if (m.type() === "error") problems.push(m.text()); });
  page.on("response", r => { if (r.status() >= 400) problems.push(r.status() + " " + r.url()); });
  await page.goto(url);
  return { page, problems };
}
const ready = page => page.waitForSelector("body[data-ready]");
const shapes = page => page.locator("#board .node").count();
async function add(page, type, text) {
  await page.locator(".slot").last().click();
  await page.click(`.menu [data-type=${type}]`);
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
}

test("bilgisayarda çizilir, internetsiz çalışır, kaydedilir, yenilenir ve açılır", async () => {
  const { page, problems } = await open({ viewport: { width: 1280, height: 600 } });
  await ready(page);
  await add(page, "input", '"Sayı?", a');
  await add(page, "output", "a * 2,5");

  await page.context().setOffline(true);
  await page.selectOption("#speed", "0");
  await page.click("#run");
  await page.fill("#answer", "4");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#screen .end");
  assert.match(await page.textContent("#screen"), /10/);
  await page.context().setOffline(false);

  const [file] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("Control+s")]);
  assert.match(file.suggestedFilename(), /\.chartie$/);
  const saved = await file.path();

  await page.reload();
  await ready(page);
  assert.strictEqual(await shapes(page), 4);
  await page.click("#new");
  assert.strictEqual(await shapes(page), 2);
  await page.setInputFiles("#file", { name: "odev.chartie", mimeType: "application/json", buffer: fs.readFileSync(saved) });
  await page.waitForFunction(() => document.querySelectorAll("#board .node").length === 4);
  assert.deepStrictEqual(problems, []);
});

test("her sekme yenilenince kendi çizimine döner", async () => {
  const { page } = await open();
  await ready(page);
  await add(page, "process", "a = 1");
  const other = await page.context().newPage();
  await other.goto(url);
  await ready(other);
  assert.strictEqual(await shapes(other), 3);
  await add(other, "process", "b = 2");
  await page.reload();
  await ready(page);
  assert.strictEqual(await shapes(page), 3);
});

test("izleme tablosu adımları gösterir, seçilen adımın şekli parlar", async () => {
  const { page, problems } = await open({ viewport: { width: 900, height: 620 } });
  await ready(page);
  await add(page, "process", "i = 1");
  await add(page, "loop", "i < 4");
  await page.selectOption("#speed", "0");
  await page.click("#trace-open");
  await page.click("#run");
  await page.waitForSelector("#screen .problem"); // sonsuz döngü: binlerce adım, ekranda yalnızca görünenler
  assert.strictEqual(await page.textContent("#trace .count"), "5000 adım");
  assert.ok(await page.locator("#trace tbody tr").count() < 60);
  assert.ok(await page.isVisible("#trace .failed .out"));

  const heights = await page.$$eval("#trace tr[id], #trace thead tr", rows => [...new Set(rows.map(r => r.getBoundingClientRect().height))]);
  assert.deepStrictEqual(heights.sort(), [28, 30]); // tracetable.js satırların yerini buna göre hesaplar

  await page.click("#trace .failed .num");
  await page.keyboard.press("Home");
  await page.waitForSelector("#trace-0[aria-selected=true]");
  assert.strictEqual(await page.textContent("#trace-0 .set"), "1");
  assert.strictEqual(await page.textContent("#board .active text"), "i = 1");
  await page.keyboard.press("ArrowDown");
  assert.match(await page.textContent("#board .active text"), /i < 4/);
  assert.match(await page.textContent("#vars-step"), /2\. adım/);

  // diyagram düzeltilirken tablo kalır, yeni çalıştırmada yenilenir
  await page.dblclick("#board .active");
  await page.keyboard.press("Control+a");
  await page.keyboard.type("i < 4 i++");
  await page.keyboard.press("Enter");
  assert.strictEqual(await page.textContent("#trace .count"), "5000 adım");
  assert.strictEqual(await page.locator("#trace [aria-selected=true], #board .active").count(), 0);
  await page.click("#run");
  await page.waitForSelector("#screen .end");
  assert.strictEqual(await page.textContent("#trace .count"), "5 adım");
  assert.deepStrictEqual(problems, []);
});

test("dar pencere kapatılmaz, telefonda bilgisayar istenir", async () => {
  const narrow = await open({ viewport: { width: 640, height: 400 } });
  await ready(narrow.page);
  assert.ok(await narrow.page.isVisible("#board"));
  assert.ok(await narrow.page.isHidden("#phone"));
  await narrow.page.click("#settings"); // ekranın dışında kalsa da kaydırılıp ulaşılır
  assert.ok(await narrow.page.isVisible("#dialog"));

  const { page, problems } = await open({ viewport: { width: 390, height: 844 }, userAgent: IPHONE, isMobile: true, hasTouch: true });
  assert.ok(await page.isVisible("#phone .mikey"));
  assert.ok(await page.isHidden("header") && await page.isHidden("main"));
  assert.match(await page.textContent("#address"), /^127\.0\.0\.1:\d+\/chartie$/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && localStorage.length === 0));
  assert.deepStrictEqual(problems, []);
});
