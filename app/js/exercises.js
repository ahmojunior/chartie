/* Alıştırmalar ve otomatik denetim. Öğrencinin diyagramı deneme girdileriyle çalıştırılır. */
(function (root) {
  "use strict";

  const L = typeof module !== "undefined" ? require("./lang.js") : root.Chartie.lang;
  const M = typeof module !== "undefined" ? require("./model.js") : root.Chartie.model;
  const I = typeof module !== "undefined" ? require("./interpreter.js") : root.Chartie.interpreter;

  const range = (a, b, s = 1) => { const r = []; for (let x = a; s > 0 ? x <= b : x >= b; x += s) r.push(x); return r; };

  /* test: in = girdiler; last = son yazılan sayı; all = yazılan tüm sayılar; seq = sırayla geçmesi gereken sayılar;
     has / not = yazıda geçmesi / geçmemesi gereken sözler */
  const EXERCISES = [
    {
      id: "selam", level: 1, title: "Selam ver",
      task: "Ekrana Merhaba yazdıran akış diyagramını çiz.",
      hint: "Başla ile Bitir arasına bir Yazdırma şekli ekle. Metni tırnak içine yaz.",
      tests: [{ in: [], has: ["merhaba"] }]
    },
    {
      id: "topla", level: 1, title: "İki sayının toplamı",
      task: "Kullanıcıdan iki sayı alan, toplamlarını bulup ekrana yazdıran diyagramı oluştur.",
      hint: "İki veri girişi, bir işlem, bir yazdırma.",
      tests: [{ in: [3, 5], last: 8 }, { in: [10, -4], last: 6 }, { in: [120, 30], last: 150 }]
    },
    {
      id: "kare", level: 1, title: "Karenin alanı ve çevresi",
      task: "Karenin bir kenarını al. Önce alanını, sonra çevresini ekrana yazdır.",
      hint: "Alan = kenar * kenar, çevre = 4 * kenar.",
      tests: [{ in: [5], all: [25, 20] }, { in: [3], all: [9, 12] }]
    },
    {
      id: "ortalama", level: 1, title: "Üç notun ortalaması",
      task: "Üç sınav notu al ve ortalamalarını yazdır.",
      hint: "Toplamayı parantez içine al: (a + b + c) / 3",
      tests: [{ in: [60, 70, 80], last: 70 }, { in: [90, 100, 95], last: 95 }]
    },
    {
      id: "gecti", level: 2, title: "Geçti mi, kaldı mı?",
      task: "Not ortalamasını al. 50 ve üzeriyse “Geçti”, değilse “Kaldı” yazdır.",
      hint: "Karar şekline ortalama >= 50 yaz. Sınır değeri 50'yi unutma.",
      needs: ["if"],
      tests: [{ in: [49], has: ["kaldı"], not: ["geçti"] }, { in: [50], has: ["geçti"], not: ["kaldı"] }, { in: [88], has: ["geçti"], not: ["kaldı"] }]
    },
    {
      id: "buyuk", level: 2, title: "Büyük olan sayı",
      task: "İki sayı al ve büyük olanı yazdır. Sayılar eşitse o sayıyı yazdır.",
      hint: "Tek bir karar şekli yeter: a > b",
      needs: ["if"],
      tests: [{ in: [4, 9], last: 9 }, { in: [12, 3], last: 12 }, { in: [7, 7], last: 7 }]
    },
    {
      id: "isaret", level: 2, title: "Pozitif, negatif, sıfır",
      task: "Bir sayı al. Durumuna göre “Pozitif”, “Negatif” ya da “Sıfır” yazdır.",
      hint: "İç içe iki karar kullan.",
      needs: ["if"],
      tests: [{ in: [8], has: ["pozitif"], not: ["negatif", "sıfır"] }, { in: [-2], has: ["negatif"], not: ["pozitif", "sıfır"] }, { in: [0], has: ["sıfır"], not: ["pozitif", "negatif"] }]
    },
    {
      id: "say", level: 3, title: "1'den 10'a kadar say",
      task: "Döngü kullanarak 1'den 10'a kadar olan sayıları ekrana yazdır.",
      hint: "Önce i = 1, sonra Döngü şekline i < 11 i++",
      needs: ["loop"],
      tests: [{ in: [], all: range(1, 10) }]
    },
    {
      id: "geri", level: 3, title: "İkişer ikişer geri say",
      task: "20'den 2'ye kadar, ikişer azalarak sayıları yazdır: 20, 18, 16 … 2",
      hint: "Döngü şeklinde artırma yerine azaltma yazabilirsin: i -= 2",
      needs: ["loop"],
      tests: [{ in: [], all: range(20, 2, -2) }]
    },
    {
      id: "ntoplam", level: 3, title: "1'den N'ye toplam",
      task: "Kullanıcıdan N sayısını al. 1'den N'ye kadar olan sayıların toplamını yazdır.",
      hint: "toplam = 0 ile başla, döngünün içinde toplam = toplam + i",
      needs: ["loop"],
      tests: [{ in: [5], last: 15 }, { in: [100], last: 5050 }, { in: [1], last: 1 }]
    },
    {
      id: "carpim", level: 3, title: "Çarpım tablosu",
      task: "Bir sayı al ve onun 1'den 10'a kadar olan katlarını sırayla yazdır.",
      hint: "Döngünün içinde n * i değerini yazdır.",
      needs: ["loop"],
      tests: [{ in: [7], seq: range(7, 70, 7) }, { in: [3], seq: range(3, 30, 3) }]
    },
    {
      id: "faktoriyel", level: 4, title: "Faktöriyel",
      task: "Bir N sayısı al ve N! değerini yazdır. 0! = 1 olduğunu unutma.",
      hint: "sonuc = 1 ile başla; döngüde sonuc = sonuc * i",
      needs: ["loop"],
      tests: [{ in: [5], last: 120 }, { in: [0], last: 1 }, { in: [7], last: 5040 }]
    },
    {
      id: "enbuyuk5", level: 4, title: "Beş sayının en büyüğü",
      task: "Döngü kullanarak kullanıcıdan 5 sayı al ve en büyüğünü yazdır. Sayılar negatif de olabilir.",
      hint: "İlk sayıyı enbuyuk kabul et, sonraki dört sayıyı döngüde karşılaştır.",
      needs: ["loop", "if"],
      tests: [{ in: [3, 9, 2, 7, 1], last: 9 }, { in: [-5, -2, -9, -3, -7], last: -2 }, { in: [1, 2, 3, 4, 50], last: 50 }]
    }
  ];

  const numbers = text => (text.match(/-?\d+([.,]\d+)?/g) || []).map(s => Number(s.replace(",", ".")));
  const same = (a, b) => Math.abs(a - b) < 1e-6;

  function hasCycle(g) {
    const state = new Map();
    const visit = id => {
      if (state.get(id) === 1) return true;
      if (state.get(id) === 2) return false;
      state.set(id, 1);
      const found = g.edges.some(e => e.from === id && visit(e.to));
      state.set(id, 2);
      return found;
    };
    return visit(g.nodes.find(n => n.type === "start").id);
  }

  /* { ok, message, nodeId, test } */
  function verify(exercise, doc) {
    const g = M.graphOf(doc);
    const problem = M.check(g);
    if (problem) return { ok: false, ...problem };
    for (const need of exercise.needs || []) {
      if (need === "if" && !g.nodes.some(n => n.type === "if")) return { ok: false, message: "Bu alıştırmada Karar şekli kullanmalısın." };
      if (need === "loop" && !hasCycle(g)) return { ok: false, message: "Bu alıştırmada tekrar eden adımlar için Döngü kullanmalısın." };
    }
    for (const test of exercise.tests) {
      const given = test.in.length ? `Girdi ${test.in.join(", ")} iken` : "Programı çalıştırınca";
      const r = I.runAll(g, test.in.map(String), { maxSteps: 3000 });
      if (r.error) return { ok: false, test, nodeId: r.nodeId, message: `${given}: ${r.error}` };
      if (r.asked < test.in.length) return { ok: false, test, message: `Program ${test.in.length} veri istemeliydi, ${r.asked} tane istedi.` };
      const text = r.outputs.join("\n"), low = L.lower(text), nums = numbers(text);
      const shown = r.outputs.length ? `“${r.outputs.slice(0, 12).join(" | ")}”` : "hiçbir şey";
      let expected = null;
      if (test.last !== undefined && !(nums.length && same(nums[nums.length - 1], test.last))) expected = `son olarak ${test.last}`;
      if (test.all && !(nums.length === test.all.length && test.all.every((v, i) => same(v, nums[i])))) expected = `sırayla ${test.all.join(", ")}`;
      if (test.seq) {
        let at = 0;
        for (const v of nums) if (at < test.seq.length && same(v, test.seq[at])) at++;
        if (at < test.seq.length) expected = `sırayla ${test.seq.join(", ")}`;
      }
      if (test.has && !test.has.every(w => low.includes(w))) expected = `içinde “${test.has.join("”, “")}” geçen bir yazı`;
      if (!expected && test.not && test.not.some(w => low.includes(w))) expected = `yalnızca “${test.has.join("”, “")}”`;
      if (expected) return { ok: false, test, message: `${given} ${expected} yazılmalıydı; senin programın ${shown} yazdı.` };
    }
    return { ok: true, message: `${exercise.tests.length} denemenin hepsi doğru!` };
  }

  const api = { EXERCISES, verify };
  if (typeof module !== "undefined") module.exports = api;
  else (root.Chartie = root.Chartie || {}).exercises = api;
})(this);
