const test = require("node:test");
const assert = require("node:assert");
const M = require("../app/js/model.js");
const I = require("../app/js/interpreter.js");
const Trace = require("../app/js/trace.js");

function trace(graph, inputs = [], opts) {
  if (Array.isArray(graph)) graph = M.graphOf(M.autoDoc(M.fromSpec(graph)));
  const runner = new I.Runner(graph, opts), t = new Trace(runner), queue = inputs.slice();
  for (;;) {
    let ev = runner.next();
    t.add(ev);
    while (ev.type === "input") { ev = runner.provide(queue.shift()); t.add(ev); }
    if (ev.type === "done" || ev.type === "error") return t;
  }
}
/* satırlar kâğıttaki gibi: işlem | değişkenler, o adımda değer alan * ile | ekran */
const lines = t => t.rows.map(r => [r.text + (r.answer && " → " + r.answer),
  ...t.names.map((_, c) => (r.set.includes(c) ? "*" : "") + (r.values[c] === undefined ? "" : r.values[c])), r.out].join(" | "));

test("izleme tablosu her adımda bütün değişkenleri gösterir", () => {
  const t = trace([["process", "toplam = 0\ni = 1"], ["loop", "i <= 2 i++", [["process", "toplam = toplam + i"]]], ["output", '"Toplam: ", toplam']]);
  assert.deepStrictEqual(t.names, ["toplam", "i"]);
  assert.deepStrictEqual(lines(t), [
    "toplam = 0; i = 1 | *0 | *1 | ",
    "i <= 2 → Evet | 0 | 1 | ", // ilk gelişte artırma yapılmaz
    "toplam = toplam + i | *1 | 1 | ",
    "i++; i <= 2 → Evet | 1 | *2 | ",
    "toplam = toplam + i | *3 | 2 | ",
    "i++; i <= 2 → Hayır | 3 | *3 | ",
    '"Toplam: ", toplam | 3 | 3 | Toplam: 3'
  ]);
});

test("izleme tablosunda dizi, iç içe karar ve sütunlar", () => {
  const t = trace([["process", "d = [3, 8]"], ["process", "d[0] = 9"], ["if", "d[0] > 5", [["process", "a = 1"]], [["process", "b = 2"]]], ["sub", "Sonucu\ndüzenle"]]);
  // b hiç değer almasa da sütunu baştan bellidir; eski satırdaki dizi sonradan değişmez
  assert.deepStrictEqual(lines(t), ["d = [3, 8] | *[3, 8] |  |  | ", "d[0] = 9 | *[9, 8] |  |  | ", "d[0] > 5 → Evet | [9, 8] |  |  | ", "a = 1 | [9, 8] | *1 |  | ", "Sonucu düzenle | [9, 8] | 1 |  | "]);
  assert.ok(trace([["process", "d = dizi(10000)"]]).rows[0].values[0].length <= 201);
});

test("veri girişi tek satırdır, değerler girildikçe dolar", () => {
  const runner = new I.Runner(M.graphOf(M.autoDoc(M.fromSpec([["input", '"İki sayı", a, b'], ["output", "a + b"]])))), t = new Trace(runner);
  const seen = [() => runner.next(), () => runner.next(), () => runner.provide("4"), () => runner.provide("2,5"), () => runner.next()].map(go => { t.add(go()); return lines(t).at(-1); });
  assert.deepStrictEqual(seen, [undefined, '"İki sayı", a, b |  |  | ', '"İki sayı", a, b | *4 |  | ', '"İki sayı", a, b | *4 | *2.5 | ', "a + b | 4 | 2.5 | 6.5"]);
});

test("hata ve adım sınırı son satırda görünür", () => {
  const t = trace([["process", "a = 1"], ["process", "a = 2; b = a / 0"]]);
  assert.deepStrictEqual(lines(t), ["a = 1 | *1 |  | ", "a = 2; b = a / 0 | *2 |  | Bir sayı sıfıra bölünemez."]); // hataya kadar yapılan atama da görünür
  assert.deepStrictEqual(t.rows.map(r => r.failed), [false, true]);
  const endless = trace([["process", "i = 1"], ["loop", "i < 5", [["process", "x = i"]]]], [], { maxSteps: 200 });
  assert.strictEqual(endless.rows.length, 200);
  assert.match(endless.rows.at(-1).out, /Sonsuz döngü/);
  assert.ok(endless.rows.every((r, i) => !i || r.set.length || r.values === endless.rows[i - 1].values)); // değişmeyen satırlar aynı listeyi paylaşır
});

test("serbest çizimde bağlantı dairesi satır olmaz", () => {
  const graph = {
    nodes: [["start", ""], ["process", "i=0"], ["connector", ""], ["process", "i++"], ["if", "i<2"], ["end", ""]].map(([type, text], k) => ({ id: "k" + k, type, text })),
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 2, "yes"], [4, 5, "no"]].map(([a, b, port = "next"]) => ({ from: "k" + a, to: "k" + b, port }))
  };
  const t = trace(graph);
  assert.deepStrictEqual(lines(t), ["i=0 | *0 | ", "i++ | *1 | ", "i<2 → Evet | 1 | ", "i++ | *2 | ", "i<2 → Hayır | 2 | "]);
  assert.deepStrictEqual(t.rows.map(r => r.nodeId), ["k1", "k3", "k4", "k3", "k4"]);
});
