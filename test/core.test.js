const test = require("node:test");
const assert = require("node:assert");
const L = require("../app/js/lang.js");
const M = require("../app/js/model.js");
const I = require("../app/js/interpreter.js");
const Y = require("../app/js/layout.js");
const EXAMPLES = require("../app/js/examples.js");
const LESSONS = require("../app/js/lessons.js");
const { EXERCISES, verify } = require("../app/js/exercises.js");

const doc = spec => M.autoDoc(M.fromSpec(spec));
const run = (spec, inputs = [], opts) => I.runAll(M.graphOf(doc(spec)), inputs.map(String), opts);
const freeOf = d => {
  const l = Y.auto(d.body), g = M.compile(d.body);
  return { mode: "free", title: "t", nodes: g.nodes.map(n => { const p = l.nodes.find(x => x.id === n.id); return { ...n, x: p.x, y: p.y }; }), edges: g.edges };
};

test("ifadeler", () => {
  const vars = new Map([["a", 7], ["yaş", 15], ["d", [4, 5]]]);
  const ev = s => L.evaluate(L.parseCondition(s).cond, vars);
  assert.strictEqual(ev("a mod 2 = 1 ve yaş >= 15"), true);
  assert.strictEqual(ev("değil (a > 3) veya a <> 7"), false);
  assert.strictEqual(ev("2 + 3 * 4 ^ 2"), 50);
  assert.strictEqual(ev("-2 ^ 2"), -4);
  assert.strictEqual(ev("d[1] + uzunluk(d)"), 7);
  assert.strictEqual(ev("karekök(16) == 4 && 'a' + 1 == \"a1\""), true);
  assert.throws(() => ev("b > 1"), /henüz yok/);
  assert.throws(() => ev("a / 0"), /sıfıra/);
  assert.throws(() => ev("0 < a < 10"), /ve/);
  assert.throws(() => ev("d[2]"), /0 ile 1/);
  assert.throws(() => ev("process(1)"), /fonksiyon yok/);
  assert.throws(() => ev("uzunluk([d, d]) = 2"), /başka bir dizi/);
});

test("kutu metinleri", () => {
  assert.strictEqual(L.parseProcess("Kaba ılık su, maya, şeker koy.").kind, "verbal");
  assert.strictEqual(L.parseProcess("Hamur 70'ten sıcak olmasın").kind, "verbal");
  assert.strictEqual(L.parseProcess("a = 1, b = 2; i++\nc += a").list.length, 4);
  assert.throws(() => L.parseProcess("toplam = a +"));
  assert.strictEqual(L.parseInput('"Ad?", ad, yas').items.length, 2);
  assert.strictEqual(L.parseOutput("Sınavı geçtin. Tebrikler.").plain, true);
  assert.throws(() => L.parseOutput('"yarım'));
  assert.ok(L.parseLoop("i<11 i++").step);
  assert.ok(L.parseLoop("i <= n; i = i + 2").step);
  assert.strictEqual(L.parseLoop("tahmin != gizli").step, null);
  assert.throws(() => L.parseLoop("i = 1"), /döngüden önceki/);
});

test("virgüllü ondalık sayılar her kutuda çalışır", () => {
  const print = text => run([["process", "x = 2,5"], ["output", text]]).outputs[0];
  assert.strictEqual(print("2,5 * 2"), "5");
  assert.strictEqual(print("(2,5 + 1) * x"), "8.75");
  assert.strictEqual(print('"Fiyat: ",2,5'), "Fiyat: 2.5");
  assert.strictEqual(print("yuvarla(2,4) + karekök(6,25)"), "4.5");
  const vars = new Map([["x", 3]]);
  assert.strictEqual(L.evaluate(L.parseCondition("x > 2,5").cond, vars), true);
  assert.strictEqual(L.evaluate(L.parseCondition("x < 2,5 veya x = 3,0 ?").cond, vars), true);
  assert.deepStrictEqual(L.parseProcess("a = 1,5,b = 2,5; c=0,1").list.map(s => s.value.v), [1.5, 2.5, 0.1]);
  for (const text of ["x < 4,5 x += 0,5", "x<4,5,x+=0,5"])
    assert.deepStrictEqual(run([["process", "x = 3,5"], ["loop", text, [["output", "x"]]]]).outputs, ["3.5", "4"]);
});

test("ayırıcı virgüller boşluksuz da ayırır", () => {
  const print = text => run([["process", "a=1,b=2"], ["output", text]], [], { random: () => 0.5 }).outputs[0];
  assert.strictEqual(print("a,b"), "1 2");
  assert.strictEqual(print("[1,2]"), "[1, 2]");
  assert.strictEqual(print("[65,90,45][1]"), "90");
  assert.strictEqual(print("uzunluk([1,2])"), "2");
  assert.strictEqual(print("rastgele(1,100)"), "51");
  assert.strictEqual(print("yuvarla(rastgele(1,100))"), "51");
  assert.strictEqual(print("[yuvarla(2,4),(0,5),3]"), "[2, 0.5, 3]");
  assert.strictEqual(print("1,2,3"), "1 2 3");
  assert.strictEqual(print("2, 5"), "2 5");
  assert.strictEqual(print("1.5,2"), "1.5 2");
  assert.strictEqual(print('"Toplam: ",a'), "Toplam: 1");
  assert.ok(L.parseLoop("i<11,i++").step);
});

test("veri girişine düz cümle yazılabilir", () => {
  for (const text of ["Sınav puanını giriniz.", "Yaşın kaç?", "Puan:", "Kilonuz (kg):", "Boyunuz (cm)", "Ali'nin yaşını gir", "1'den 10'a kadar bir sayı giriniz", "a ve b sayılarını\ngiriniz.", '"Puanını giriniz"'])
    assert.strictEqual(L.parseInput(text).items.length, 0, text);
  for (const text of ["a b", "a + b", "a = 5", "i < n i++", "3", "a,,b", '"Yaşın kaç? yas', '"Yaşın kaç?" yas', ""])
    assert.throws(() => L.parseInput(text), /değişken adı/, text);
  assert.strictEqual(L.nameInput("Sınav puanını giriniz.", " puan "), '"Sınav puanını giriniz.", puan');
  assert.strictEqual(L.nameInput('"Puanını giriniz"', "puan"), '"Puanını giriniz", puan');
  for (const [text, names, count] of [["a ve b sayılarını\ngiriniz.", "a, b", 2], ["Notu giriniz.", "notlar[i]", 1], ["“Adını \"tam\" yaz”", "ad", 1], ["Sayı ".repeat(100).trim(), "x", 1]]) {
    const named = L.nameInput(text, names);
    assert.strictEqual(L.parseInput(named).items.length, count, text);
    assert.ok(named.length <= 500);
  }
  for (const names of ["", "sınav puanı", "5", "a + b", '"Ad", ad', "a b"]) assert.throws(() => L.nameInput("Puanını giriniz.", names), /tek sözcük/, names);
});

test("değişkeni belli olmayan girişler ve adayları bulunur", () => {
  const book = [["input", "Sınav puanını giriniz."], ["if", "puan < 70", [["output", '"Tekrar gir"']], [["output", '"Geçtin"']]]];
  const unnamed = g => { const r = I.unnamedInputs(g); return [r.nodes.map(n => n.text), r.names]; };
  const d = doc(book);
  for (const g of [M.graphOf(d), M.graphOf(M.deserialize(M.serialize(d))), M.graphOf(M.deserialize(M.serialize(freeOf(d))))])
    assert.deepStrictEqual(unnamed(g), [["Sınav puanını giriniz."], ["puan"]]);
  assert.match(run(book, [80]).error, /hangi değişkene/);
  d.body[0].text = L.nameInput(d.body[0].text, "puan");
  assert.deepStrictEqual(I.runAll(M.graphOf(d), ["69,5"]).outputs, ["Tekrar gir"]);
  assert.deepStrictEqual(unnamed(M.graphOf(d)), [[], []]);
  assert.deepStrictEqual(unnamed(M.graphOf(doc([["input", "Birinci sayıyı giriniz."], ["input", "İkinci sayıyı giriniz."], ["process", "t = 0\ni = 1"],
    ["loop", "i <= 3 i++", [["process", "t = t + a * b"]]], ["output", '"Sonuç: ", t']]))), [["Birinci sayıyı giriniz.", "İkinci sayıyı giriniz."], ["a", "b"]]);
});

test("kitaptaki döngü 1'den 10'a yazdırır", () => {
  const r = run([["process", "i=1"], ["loop", "i<11 i++", [["output", "i"]]]]);
  assert.deepStrictEqual(r.outputs, ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
});

test("iç içe döngü, boş dal ve boş gövde", () => {
  const r = run([["process", "t=0\ni=0"], ["loop", "i<3 i++", [["process", "j=0"], ["loop", "j<3 j++", [["if", "i=j", [], [["process", "t++"]]]]]]], ["output", "t"]]);
  assert.deepStrictEqual(r.outputs, ["6"]);
  assert.deepStrictEqual(run([["process", "i=0"], ["loop", "i<3 i++", []], ["output", "i"]]).outputs, ["3"]);
});

test("girdiler, dizi ve metin", () => {
  const r = run([["process", "d = dizi(3)\ni=0"], ["loop", "i<3 i++", [["input", "d[i]"]]], ["output", "d, \" / \", d[0]+d[2]"]], ["1,5", "x", "2"]);
  assert.deepStrictEqual(r.outputs, ["[1.5, x, 2] / 3.5"]);
});

test("hatalar şekli gösterir", () => {
  assert.match(run([["loop", "1 = 1", []]], [], { maxSteps: 50 }).error, /Sonsuz döngü/);
  assert.match(run([["process", ""]]).error, /boş/);
  assert.match(run([["output", "Merhaba"]]).error, /tırnak/);
});

test("tüm örnekler çalışır ve serbest çizime gidip geri döner", () => {
  for (const ex of EXAMPLES) {
    const d = doc(ex.spec), g = M.graphOf(d);
    assert.strictEqual(M.check(g), null, ex.id);
    let guess = 50, low = 1, high = 100;
    const r = new I.Runner(g);
    for (;;) {
      const ev = r.next();
      assert.notStrictEqual(ev.type, "error", ex.id + ": " + ev.message);
      if (ev.type === "done") break;
      if (ev.type === "output" && ev.text.startsWith("Daha büyük")) { low = guess + 1; guess = (low + high) >> 1; }
      if (ev.type === "output" && ev.text.startsWith("Daha küçük")) { high = guess - 1; guess = (low + high) >> 1; }
      if (ev.type === "input") r.provide(String(ex.id === "tahmin" ? guess : 6));
    }
    const back = M.toTree(freeOf(d));
    assert.deepStrictEqual(back, d.body, ex.id);
    assert.deepStrictEqual(M.deserialize(M.serialize(d)).body, d.body);
    assert.deepStrictEqual(M.deserialize(M.serialize(freeOf(d))).edges, g.edges);
  }
});

test("yapısal olmayan serbest çizim ağaca çevrilmez ama çalışır", () => {
  // karar ile geriye dönen döngü
  const d = {
    mode: "free", title: "t",
    nodes: [["start", ""], ["process", "i=0"], ["connector", ""], ["process", "i++"], ["if", "i<3"], ["output", "i"], ["end", ""]]
      .map(([type, text], k) => ({ id: "k" + k, type, text, x: 0, y: k * 80 })),
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 2, "yes"], [4, 5, "no"], [5, 6]].map(([a, b, port = "next"]) => ({ from: "k" + a, to: "k" + b, port }))
  };
  assert.deepStrictEqual(I.runAll(d).outputs, ["3"]);
  assert.strictEqual(M.toTree(d), null);
});

test("bozuk dosyalar reddedilir", () => {
  for (const bad of ["x", "{}", '{"app":"chartie","mode":"auto","body":[{"id":"a","type":"hack","text":""}]}',
    '{"app":"chartie","mode":"auto","body":[{"id":"\\"><img>","type":"process","text":""}]}',
    '{"app":"chartie","mode":"free","nodes":[],"edges":[]}']) assert.throws(() => M.deserialize(bad), /chartie/);
});

test("yerleşimde şekiller üst üste binmez", () => {
  const specs = EXAMPLES.map(e => e.spec).concat(LESSONS.flatMap(l => l.pages).filter(p => p.diagram).map(p => p.diagram));
  specs.push([["if", "a", [["if", "b", [["if", "c", [], []]], [["loop", "d", [["if", "e", [], []]]]]]], [["loop", "f", [["loop", "g", []]]]]]]);
  for (const spec of specs) {
    const { nodes } = Y.auto(M.fromSpec(spec));
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j];
      assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2, `${a.text} / ${b.text}`);
    }
  }
});

const SOLUTIONS = {
  selam: [["output", '"Merhaba"']],
  topla: [["input", "a, b"], ["output", "a + b"]],
  kare: [["input", "k"], ["output", '"Alan: ", k*k'], ["output", '"Çevre: ", 4*k']],
  ortalama: [["input", "a,b,c"], ["output", "(a+b+c)/3"]],
  gecti: [["input", "o"], ["if", "o>=50", [["output", '"Geçti"']], [["output", '"Kaldı"']]]],
  buyuk: [["input", "a,b"], ["if", "a>b", [["output", "a"]], [["output", "b"]]]],
  isaret: [["input", "s"], ["if", "s>0", [["output", '"Pozitif"']], [["if", "s<0", [["output", '"Negatif"']], [["output", '"Sıfır"']]]]]],
  say: [["process", "i=1"], ["loop", "i<11 i++", [["output", "i"]]]],
  geri: [["process", "i=20"], ["loop", "i>=2 i-=2", [["output", "i"]]]],
  ntoplam: [["input", "n"], ["process", "t=0\ni=1"], ["loop", "i<=n i++", [["process", "t+=i"]]], ["output", "t"]],
  carpim: [["input", "n"], ["process", "i=1"], ["loop", "i<=10 i++", [["output", 'n, " x ", i, " = ", n*i']]]],
  faktoriyel: [["input", "n"], ["process", "s=1\ni=2"], ["loop", "i<=n i++", [["process", "s*=i"]]], ["output", "s"]],
  enbuyuk5: [["input", "e"], ["process", "i=1"], ["loop", "i<5 i++", [["input", "x"], ["if", "x>e", [["process", "e=x"]], []]]], ["output", "e"]]
};

test("her alıştırmanın çözümü geçer, boş diyagram kalır", () => {
  for (const ex of EXERCISES) {
    const res = verify(ex, doc(SOLUTIONS[ex.id]));
    assert.ok(res.ok, ex.id + ": " + res.message);
    assert.strictEqual(verify(ex, doc([])).ok, false, ex.id);
  }
});

test("alıştırma denetimi ezbere yazmayı ve yanlış sınırı yakalar", () => {
  const by = id => EXERCISES.find(e => e.id === id);
  assert.strictEqual(verify(by("topla"), doc([["input", "a,b"], ["output", "8"]])).ok, false);
  assert.match(verify(by("gecti"), doc([["input", "o"], ["if", "o>50", [["output", '"Geçti"']], [["output", '"Kaldı"']]]])).message, /Girdi 50/);
  assert.match(verify(by("say"), doc([["output", '"1 2 3 4 5 6 7 8 9 10"']])).message, /Döngü/);
  const sentence = [["input", "Not ortalamanı giriniz."], ["if", "o>=50", [["output", '"Geçti"']], [["output", '"Kaldı"']]]];
  assert.match(verify(by("gecti"), doc(sentence)).message, /hangi değişkene/);
  sentence[0][1] = L.nameInput(sentence[0][1], "o");
  assert.ok(verify(by("gecti"), doc(sentence)).ok);
});
