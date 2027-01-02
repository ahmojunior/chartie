const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const isPhone = require("../app/js/phone.js");

test("telefon tanınır, bilgisayar ve tablet dışarıda kalmaz", () => {
  const webkit = "AppleWebKit/537.36 (KHTML, like Gecko)";
  for (const ua of [
    `Mozilla/5.0 (Linux; Android 10; K) ${webkit} Chrome/143.0.0.0 Mobile Safari/537.36`,
    `Mozilla/5.0 (Linux; Android 10; K) ${webkit} SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`,
    "Mozilla/5.0 (Android 16; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1"
  ]) assert.ok(isPhone(ua), ua);
  for (const ua of [
    `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${webkit} Chrome/143.0.0.0 Safari/537.36`,
    `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${webkit} Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`,
    "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15",
    `Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) ${webkit} Chrome/143.0.0.0 Safari/537.36`,
    `Mozilla/5.0 (Linux; Android 10; K) ${webkit} Chrome/143.0.0.0 Safari/537.36`,
    "Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1",
    `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${webkit} chartie/1.0.0 Chrome/142.0.0.0 Electron/45.8.3 Safari/537.36`
  ]) assert.ok(!isPhone(ua), ua);
});

test("sayfanın dosyaları yerinde ve adresleri göreli (/chartie/ altında da kökte de açılır)", () => {
  const app = path.join(__dirname, "..", "app");
  const links = (file, pattern) => [...fs.readFileSync(path.join(app, file), "utf8").matchAll(pattern)].map(m => path.posix.join(path.posix.dirname(file), m[1]));
  const files = links("index.html", /<(?:script|link)[^>]* (?:src|href)="([^"]+)"/g);
  assert.ok(files.length > 10);
  for (const css of files.filter(f => f.endsWith(".css"))) files.push(...links(css, /url\(([^)]+)\)/g));
  for (const f of files) assert.ok(!/^(\/|\w+:)/.test(f) && fs.existsSync(path.join(app, f)), f);
});
