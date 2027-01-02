/* Kutuların içine yazılan küçük dil: sözcüklere ayırma, ayrıştırma ve hesaplama. eval kullanılmaz. */
(function (root) {
  "use strict";

  class LangError extends Error {
    constructor(message) { super(message); this.name = "LangError"; }
  }

  const lower = s => s.toLocaleLowerCase("tr");
  const KEYWORDS = { ve: "ve", veya: "veya", "değil": "değil", degil: "değil", mod: "%", "doğru": "true", dogru: "true", "yanlış": "false", yanlis: "false" };
  const ASSIGN_OPS = ["=", "+=", "-=", "*=", "/="];
  const SYMBOLS = ["++", "--", "+=", "-=", "*=", "/=", "==", "!=", "<>", "<=", ">=", "&&", "||",
    "+", "-", "*", "/", "%", "^", "=", "<", ">", "(", ")", "[", "]", ",", ";", "!"];
  const ALIASES = { "←": "=", "≤": "<=", "≥": ">=", "≠": "!=", "×": "*", "÷": "/", "−": "-" };
  const QUOTES = { '"': '"', "'": "'", "“": "”", "”": "”", "‘": "’", "’": "’" };

  function tokenize(src) {
    const out = [];
    let i = 0;
    while (i < src.length) {
      let c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (QUOTES[c]) {
        const close = QUOTES[c];
        let j = i + 1;
        while (j < src.length && src[j] !== close && src[j] !== c) j++;
        if (j >= src.length) throw new LangError("Tırnak işareti kapatılmamış.");
        out.push({ t: "str", v: src.slice(i + 1, j) });
        i = j + 1;
        continue;
      }
      if (/[0-9]/.test(c)) {
        const m = /^[0-9]+(\.[0-9]+)?(,[0-9]+(\.[0-9]+)?)*/.exec(src.slice(i))[0];
        const parts = m.split(",").flatMap((n, k) => [...(k ? [{ t: "op", v: "," }] : []), { t: "num", v: Number(n) }]);
        // 2,5 ondalık sayıdır; virgülün değer ayırdığı yerde ayrıştırıcı onu parts ile değiştirir
        if (/^[0-9]+,[0-9]+$/.test(m)) out.push({ t: "num", v: Number(m.replace(",", ".")), parts });
        else out.push(...parts);
        i += m.length;
        continue;
      }
      const word = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(src.slice(i));
      if (word) {
        const w = word[0], k = KEYWORDS[lower(w)];
        if (k === "true" || k === "false") out.push({ t: "bool", v: k === "true" });
        else if (k) out.push({ t: "op", v: k });
        else out.push({ t: "id", v: w, at: i });
        i += w.length;
        continue;
      }
      if (ALIASES[c]) { out.push({ t: "op", v: ALIASES[c] }); i++; continue; }
      const sym = SYMBOLS.find(s => src.startsWith(s, i));
      if (!sym) throw new LangError(`"${c}" işaretini anlayamadım.`);
      out.push({ t: "op", v: sym });
      i += sym.length;
    }
    return out;
  }

  /* ---------- ayrıştırıcı ---------- */

  class Parser {
    constructor(tokens) { this.k = tokens; this.i = 0; this.commaSplits = false; }
    peek() { return this.k[this.i]; }
    done() { return this.i >= this.k.length; }
    is(v) { const t = this.peek(); return !!t && t.t === "op" && t.v === v; }
    eat(v) { if (this.is(v)) { this.i++; return true; } return false; }
    need(v) { if (!this.eat(v)) throw new LangError(`Burada "${v}" bekliyordum.`); }
    /* [1,2] ve rastgele(1,100) içinde virgül değerleri ayırır; başka her yerde 2,5 tek sayıdır */
    within(commaSplits, parse) {
      const outer = this.commaSplits;
      this.commaSplits = commaSplits;
      const result = parse();
      this.commaSplits = outer;
      return result;
    }

    expr() { return this.or(); }
    or() {
      let a = this.and();
      while (this.eat("veya") || this.eat("||")) a = { op: "veya", a, b: this.and() };
      return a;
    }
    and() {
      let a = this.not();
      while (this.eat("ve") || this.eat("&&")) a = { op: "ve", a, b: this.not() };
      return a;
    }
    not() {
      if (this.eat("değil") || this.eat("!")) return { op: "değil", a: this.not() };
      return this.cmp();
    }
    cmp() {
      let a = this.add();
      const t = this.peek();
      if (t && t.t === "op" && ["=", "==", "!=", "<>", "<", ">", "<=", ">="].includes(t.v)) {
        this.i++;
        const op = t.v === "=" ? "==" : t.v === "<>" ? "!=" : t.v;
        a = { op, a, b: this.add() };
        const n = this.peek();
        if (n && n.t === "op" && ["<", ">", "<=", ">="].includes(n.v))
          throw new LangError('İki karşılaştırmayı "ve" ile ayır. Örnek: x > 0 ve x < 10');
      }
      return a;
    }
    add() {
      let a = this.mul();
      for (;;) {
        if (this.eat("+")) a = { op: "+", a, b: this.mul() };
        else if (this.eat("-")) a = { op: "-", a, b: this.mul() };
        else return a;
      }
    }
    mul() {
      let a = this.unary();
      for (;;) {
        if (this.eat("*")) a = { op: "*", a, b: this.unary() };
        else if (this.eat("/")) a = { op: "/", a, b: this.unary() };
        else if (this.eat("%")) a = { op: "%", a, b: this.unary() };
        else return a;
      }
    }
    unary() {
      if (this.eat("-")) return { op: "neg", a: this.unary() };
      if (this.eat("+")) return this.unary();
      return this.pow();
    }
    pow() {
      const a = this.postfix();
      return this.eat("^") ? { op: "^", a, b: this.unary() } : a;
    }
    postfix() {
      let a = this.primary();
      while (this.eat("[")) {
        const index = this.within(false, () => this.expr());
        this.need("]");
        a = { op: "index", a, b: index };
      }
      return a;
    }
    primary() {
      const t = this.peek();
      if (!t) throw new LangError("İfade yarım kalmış.");
      if (t.parts && this.commaSplits) { this.k.splice(this.i, 1, ...t.parts); return this.primary(); }
      this.i++;
      if (t.t === "num" || t.t === "str" || t.t === "bool") return { op: "lit", v: t.v };
      if (t.t === "id") {
        // tek değer alan fonksiyonda virgül ayırıcı olamaz: yuvarla(2,5)
        if (this.eat("(")) return { op: "call", name: t.v, args: this.within(arity(t.v) !== 1, () => this.list(")")) };
        return { op: "var", name: t.v };
      }
      if (t.v === "(") { const e = this.within(false, () => this.expr()); this.need(")"); return e; }
      if (t.v === "[") return { op: "array", items: this.within(true, () => this.list("]")) };
      throw new LangError(`"${t.v}" burada beklenmiyordu.`);
    }
    list(close) {
      const items = [];
      if (this.eat(close)) return items;
      do items.push(this.expr()); while (this.eat(","));
      this.need(close);
      return items;
    }

    /* hedef = değer | hedef += değer | hedef++ */
    statement() {
      const target = this.postfix();
      if (!isTarget(target)) throw new LangError("Atamanın solunda bir değişken adı olmalı. Örnek: toplam = a + b");
      const t = this.peek();
      if (t && t.t === "op" && (t.v === "++" || t.v === "--")) {
        this.i++;
        return { target, value: { op: t.v[0], a: target, b: { op: "lit", v: 1 } } };
      }
      if (t && t.t === "op" && ASSIGN_OPS.includes(t.v)) {
        this.i++;
        const value = this.expr();
        return { target, value: t.v === "=" ? value : { op: t.v[0], a: target, b: value } };
      }
      throw new LangError("İşlem kutusunda bir atama olmalı. Örnek: toplam = a + b");
    }
  }

  const isTarget = e => e.op === "var" || (e.op === "index" && e.a.op === "var");
  const hasAssignment = src => /(\+\+|--|←|(^|[^=<>!])=(?!=))/.test(src.replace(/(["'“‘]).*?(["'”’])/g, ""));
  const finish = p => { if (!p.done()) throw new LangError(`"${p.peek().v}" fazladan görünüyor.`); };

  /* İşlem kutusu: atamalar, ya da "Hamuru yoğur." gibi sözel bir adım */
  function parseProcess(text) {
    if (!hasAssignment(text)) return { kind: "verbal", text: text.trim() };
    const list = [];
    for (const line of text.split(/\n/)) {
      if (!line.trim()) continue;
      const p = new Parser(tokenize(line));
      while (!p.done()) {
        list.push(p.statement());
        if (!p.done() && !p.eat(",") && !p.eat(";")) finish(p);
      }
    }
    return { kind: "assign", list };
  }

  /* Kitaptaki gibi düz cümle: Sınav puanını giriniz.  Atama ve karşılaştırmalar ya da  a b  cümle sayılmaz. */
  const isSentence = s => /^[\p{L}\p{N}]/u.test(s) && !/["“”=<>≤≥≠←]|\+\+|--/.test(s) &&
    (/[\p{L})][.?!:…]+$/u.test(s) || (/\p{L}{3}/u.test(s) && /\p{L}[\p{L}\p{N}'’]*\s+(\(?\p{L}|\p{N})/u.test(s)));

  /* Veri girişi kutusu: a   |  a, b   |  "Sayı giriniz", a
     Yalnızca soru yazılmışsa items boştur: değişken belli değildir, uygulama sorup nameInput ile ekler. */
  function parseInput(text) {
    const items = [];
    let prompt = "";
    let p;
    const help = 'Veri girişi kutusuna değişken adı yaz. Örnek: puan  ya da  "Puanını giriniz", puan';
    try {
      p = new Parser(tokenize(text.replace(/\n/g, " ")));
      while (!p.done()) {
        const t = p.peek();
        if (t.t === "str") { prompt = t.v; p.i++; }
        else {
          const target = p.postfix();
          if (!isTarget(target)) throw new LangError(help);
          items.push({ target, prompt });
          prompt = "";
        }
        if (!p.done() && !p.eat(",")) throw new LangError(help);
      }
    } catch (e) {
      if (isSentence(text.trim())) return { items: [], prompt: text.trim() };
      throw new LangError(help);
    }
    if (!items.length && !prompt.trim()) throw new LangError(help);
    return { items, prompt };
  }

  /* Puanını giriniz.  ve  puan  →  "Puanını giriniz.", puan */
  function nameInput(text, names) {
    let named = null;
    try { named = parseInput(names); } catch (e) { /* aşağıda açıklanır */ }
    if (!named || !named.items.length || named.prompt || named.items.some(x => x.prompt))
      throw new LangError("Değişken adı tek sözcük olmalı. Örnek: puan");
    const tail = `", ${names.trim()}`; // bir kutuya en çok 500 karakter sığar
    return '"' + parseInput(text).prompt.replace(/"/g, "'").slice(0, 499 - tail.length) + tail;
  }

  /* Çıktı kutusu: "Toplam: ", toplam   |  tırnaksız düz cümle de olduğu gibi yazılır */
  function parseOutput(text) {
    const quoted = /["“”]/.test(text);
    try {
      const p = new Parser(tokenize(text.replace(/\n/g, " ")));
      const parts = [p.expr()];
      while (p.eat(",")) parts.push(p.expr());
      finish(p);
      return { parts };
    } catch (e) {
      if (quoted) throw e;
      return { parts: [{ op: "lit", v: text.trim() }], plain: true };
    }
  }

  /* Karar kutusu: tek bir koşul */
  function parseCondition(text) {
    const p = new Parser(tokenize(text.replace(/\n/g, " ").replace(/\?\s*$/, "")));
    const cond = p.expr();
    finish(p);
    return { cond };
  }

  /* Döngü kutusu: koşul ve isteğe bağlı artırma, kitaptaki gibi  i<11 i++ */
  function parseLoop(text) {
    const flat = text.replace(/\n/g, " ").replace(/\?\s*$/, "");
    const p = new Parser(tokenize(flat));
    if (p.k.length > 1 && p.k[0].t === "id" && p.k[1].t === "op" && p.k[1].v === "=")
      throw new LangError("Döngü kutusuna koşul yazılır (örnek: i < 11 i++). Başlangıç değerini döngüden önceki bir İşlem kutusunda ver.");
    const cond = p.expr();
    let step = null, at = flat.length; // at: artırmanın başladığı yer
    if (p.eat(";") || p.eat(",")) { /* ayırıcı isteğe bağlı */ }
    if (!p.done()) { at = p.peek().at; step = p.statement(); }
    finish(p);
    return { cond, step, condText: flat.slice(0, at).replace(/[;,]?\s*$/, "").trim(), stepText: flat.slice(at).trim() };
  }

  /* ---------- hesaplama ---------- */

  const show = v => {
    if (typeof v === "boolean") return v ? "doğru" : "yanlış";
    if (Array.isArray(v)) return "[" + v.map(show).join(", ") + "]";
    if (typeof v === "number") return String(Math.round(v * 1e10) / 1e10);
    return String(v);
  };

  const needNumber = (v, what) => {
    if (typeof v !== "number") throw new LangError(`${what} için sayı gerekiyor, "${show(v)}" sayı değil.`);
    return v;
  };
  const needBool = v => {
    if (typeof v !== "boolean") throw new LangError(`Burada doğru/yanlış sonucu veren bir koşul gerekiyor, "${show(v)}" koşul değil.`);
    return v;
  };

  const FUNCTIONS = {
    "karekök": [1, a => { if (needNumber(a, "karekök") < 0) throw new LangError("Negatif sayının karekökü alınamaz."); return Math.sqrt(a); }],
    "mutlak": [1, a => Math.abs(needNumber(a, "mutlak"))],
    "yuvarla": [1, a => Math.round(needNumber(a, "yuvarla"))],
    "tam": [1, a => Math.trunc(needNumber(a, "tam"))],
    "rastgele": [2, (a, b, rnd) => {
      const lo = Math.ceil(needNumber(a, "rastgele")), hi = Math.floor(needNumber(b, "rastgele"));
      return lo + Math.floor(rnd() * (hi - lo + 1));
    }],
    "uzunluk": [1, a => {
      if (Array.isArray(a) || typeof a === "string") return a.length;
      throw new LangError("uzunluk() bir dizi ya da metin ister.");
    }],
    "dizi": [1, a => {
      if (!Number.isInteger(a) || a < 0 || a > 10000) throw new LangError("dizi() içine 0 ile 10000 arasında bir tam sayı yaz.");
      return new Array(a).fill(0);
    }]
  };

  const arity = name => (FUNCTIONS[lower(name)] || [])[0];

  function checkIndex(list, i) {
    if (!Array.isArray(list) && typeof list !== "string") throw new LangError("Köşeli parantez yalnızca dizilerde kullanılır.");
    if (!Number.isInteger(i) || i < 0 || i >= list.length)
      throw new LangError(`Dizide ${show(i)} numaralı eleman yok. ${list.length ? `Numaralar 0 ile ${list.length - 1} arasında.` : "Dizi boş."}`);
  }

  function evaluate(e, vars, rnd = Math.random) {
    const ev = x => evaluate(x, vars, rnd);
    switch (e.op) {
      case "lit": return e.v;
      case "var":
        if (!vars.has(e.name)) throw new LangError(`"${e.name}" adında bir değişken henüz yok. Metin yazmak istiyorsan tırnak içine al: "${e.name}"`);
        return vars.get(e.name);
      case "array": {
        const list = e.items.map(ev);
        if (list.some(Array.isArray)) throw new LangError("Bir dizinin elemanı başka bir dizi olamaz.");
        return list;
      }
      case "index": { const list = ev(e.a), i = ev(e.b); checkIndex(list, i); return list[i]; }
      case "call": {
        const f = FUNCTIONS[lower(e.name)];
        if (!f) throw new LangError(`"${e.name}" diye bir fonksiyon yok. Kullanabileceklerin: ${Object.keys(FUNCTIONS).join(", ")}.`);
        if (e.args.length !== f[0]) throw new LangError(`${e.name}() ${f[0]} değer ister.`);
        return f[1](...e.args.map(ev), rnd);
      }
      case "neg": return -needNumber(ev(e.a), "Eksi işareti");
      case "değil": return !needBool(ev(e.a));
      case "ve": return needBool(ev(e.a)) && needBool(ev(e.b));
      case "veya": return needBool(ev(e.a)) || needBool(ev(e.b));
    }
    const a = ev(e.a), b = ev(e.b);
    switch (e.op) {
      case "==": return a === b;
      case "!=": return a !== b;
      case "<": case ">": case "<=": case ">=":
        if (typeof a !== typeof b || (typeof a !== "number" && typeof a !== "string"))
          throw new LangError(`"${show(a)}" ile "${show(b)}" büyüklük olarak karşılaştırılamaz.`);
        return e.op === "<" ? a < b : e.op === ">" ? a > b : e.op === "<=" ? a <= b : a >= b;
      case "+":
        if (typeof a === "string" || typeof b === "string") {
          const s = show(a) + show(b);
          if (s.length > 10000) throw new LangError("Metin çok uzadı.");
          return s;
        }
        return needNumber(a, "Toplama") + needNumber(b, "Toplama");
    }
    needNumber(a, "Bu işlem"); needNumber(b, "Bu işlem");
    if ((e.op === "/" || e.op === "%") && b === 0) throw new LangError("Bir sayı sıfıra bölünemez.");
    const r = e.op === "-" ? a - b : e.op === "*" ? a * b : e.op === "/" ? a / b : e.op === "%" ? a % b : a ** b;
    if (!Number.isFinite(r)) throw new LangError("Sonuç hesaplanamayacak kadar büyük ya da tanımsız.");
    return r;
  }

  function assign(target, value, vars, rnd) {
    const copy = Array.isArray(value) ? value.slice() : value;
    if (target.op === "var") { vars.set(target.name, copy); return target.name; }
    const name = target.a.name;
    if (!vars.has(name)) throw new LangError(`"${name}" dizisi henüz yok. Önce oluştur: ${name} = dizi(5)`);
    const list = vars.get(name), i = evaluate(target.b, vars, rnd);
    if (!Array.isArray(list)) throw new LangError(`"${name}" bir dizi değil.`);
    checkIndex(list, i);
    if (Array.isArray(copy)) throw new LangError("Bir dizinin elemanı başka bir dizi olamaz.");
    list[i] = copy;
    return `${name}[${i}]`;
  }

  /* kullanıcının girdiği metni sayıya çevirir; "3,5" de sayıdır */
  function readValue(text) {
    const s = String(text).trim();
    return /^[-+]?\d+([.,]\d+)?$/.test(s) ? Number(s.replace(",", ".")) : s;
  }

  const api = { LangError, tokenize, parseProcess, parseInput, nameInput, parseOutput, parseCondition, parseLoop, evaluate, assign, readValue, show, lower };
  if (typeof module !== "undefined") module.exports = api;
  else (root.Chartie = root.Chartie || {}).lang = api;
})(this);
