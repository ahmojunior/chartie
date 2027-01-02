/* Diyagramı şekil şekil çalıştırır. Her next() çağrısı bir şekli yürütür. */
(function (root) {
  "use strict";

  const L = typeof module !== "undefined" ? require("./lang.js") : root.Chartie.lang;
  const M = typeof module !== "undefined" ? require("./model.js") : root.Chartie.model;

  const PARSERS = { process: L.parseProcess, input: L.parseInput, output: L.parseOutput, "if": L.parseCondition, loop: L.parseLoop };

  /* kutuları akış sırasıyla okur. nodes: değişkeni yazılmamış veri girişleri, used / given: kullanılan / değer alan değişkenler */
  function scan(graph) {
    const nodes = [], used = new Set(), given = new Set(), seen = new Set();
    const read = e => {
      if (e.op === "var") used.add(e.name);
      [e.a, e.b, ...(e.items || []), ...(e.args || [])].forEach(x => x && read(x));
    };
    const write = target => target.op === "var" ? given.add(target.name) : read(target);
    const stack = graph.nodes.filter(n => n.type === "start").map(n => n.id);
    while (stack.length) {
      const id = stack.pop(), node = graph.nodes.find(n => n.id === id);
      if (!node || seen.has(id)) continue;
      seen.add(id);
      for (const port of M.portsOf(node.type).slice().reverse())
        graph.edges.filter(e => e.from === id && e.port === port).forEach(e => stack.push(e.to));
      if (!PARSERS[node.type]) continue;
      let p;
      try { p = PARSERS[node.type](node.text); }
      catch (e) { if (e instanceof L.LangError) continue; throw e; } // yazım hatasını çalıştırınca Runner söyler
      if (node.type === "input" && !p.items.length) nodes.push(node);
      (p.items || []).forEach(x => write(x.target));
      (p.parts || [p.cond]).forEach(x => x && read(x));
      (p.list || [p.step]).forEach(x => { if (x) { read(x.value); write(x.target); } });
    }
    return { nodes, used, given };
  }

  /* nodes: değişkeni yazılmamış veri girişleri (Puanını giriniz.)
     names: diyagramda kullanılan ama hiçbir kutuda değer almayan değişkenler */
  function unnamedInputs(graph) {
    const { nodes, used, given } = scan(graph);
    return { nodes, names: [...used].filter(x => !given.has(x)) };
  }
  const variables = graph => [...scan(graph).given];

  class Runner {
    constructor(graph, opts = {}) {
      this.graph = graph;
      this.maxSteps = opts.maxSteps || 5000;
      this.random = opts.random || Math.random;
      this.byId = new Map(graph.nodes.map(n => [n.id, n]));
      this.out = new Map(graph.edges.map(e => [e.from + "/" + e.port, e.to]));
      this.vars = new Map();
      this.written = [];      // son adımda değer alan değişkenler
      this.outputs = [];
      this.steps = 0;
      this.state = "ready";   // ready | input | done | error
      this.prev = null;
      this.pending = null;
      this.bodies = new Map();
      this.parsed = new Map();
      const problem = M.check(graph);
      if (problem) { this.state = "error"; this.error = problem; return; }
      this.current = graph.nodes.find(n => n.type === "start").id;
    }

    parse(node) {
      if (!this.parsed.has(node.id)) this.parsed.set(node.id, PARSERS[node.type](node.text));
      return this.parsed.get(node.id);
    }

    /* döngünün gövdesindeki şekiller: buradan döngü şekline dönülürse artırma yapılır */
    bodyOf(id) {
      if (!this.bodies.has(id)) {
        const seen = new Set([id]), stack = [this.out.get(id + "/yes")];
        while (stack.length) {
          const x = stack.pop();
          if (!x || seen.has(x)) continue;
          seen.add(x);
          for (const port of M.portsOf(this.byId.get(x).type)) stack.push(this.out.get(x + "/" + port));
        }
        this.bodies.set(id, seen);
      }
      return this.bodies.get(id);
    }

    assign(target, value) {
      const name = L.assign(target, value, this.vars, this.random);
      this.written.push((target.op === "var" ? target : target.a).name);
      return name;
    }

    /* sonuç: { type, nodeId, note, ... }  type: step | output | input | done | error
       karar ve döngüde port: seçilen yol, döngüde did: o geçişte yapılan iş */
    next() {
      if (this.state === "error") return { type: "error", ...this.error };
      if (this.state === "done") return { type: "done" };
      if (this.state === "input") return this.pending.event;
      this.written = [];
      if (++this.steps > this.maxSteps)
        return this.fail(this.current, `${this.maxSteps} adımı geçtik ve program bitmedi. Sonsuz döngü olabilir: döngü koşulunun bir gün yanlış olacağından emin ol.`);
      const node = this.byId.get(this.current);
      try { return this.execute(node); }
      catch (e) {
        if (!(e instanceof L.LangError)) throw e;
        return this.fail(node.id, e.message);
      }
    }

    fail(nodeId, message) {
      this.state = "error";
      this.error = { nodeId, message };
      return { type: "error", ...this.error };
    }

    goto(node, port = "next") {
      this.prev = node.id;
      this.current = this.out.get(node.id + "/" + port);
    }

    execute(node) {
      const ev = e => L.evaluate(e, this.vars, this.random);
      const result = { type: "step", nodeId: node.id, note: "" };
      switch (node.type) {
        case "start":
          result.note = "Program başladı.";
          break;
        case "end":
          this.state = "done";
          return { type: "done", nodeId: node.id, note: "Program bitti." };
        case "connector":
          break;
        case "sub":
          result.note = node.text.trim();
          break;
        case "process": {
          const p = this.parse(node);
          if (p.kind === "verbal") result.note = p.text;
          else result.note = p.list.map(s => {
            const value = ev(s.value);
            return `${this.assign(s.target, value)} = ${L.show(value)}`;
          }).join(", ");
          break;
        }
        case "output": {
          const p = this.parse(node);
          let text = "", prevLiteral = true;
          p.parts.forEach((part, i) => {
            const literal = part.op === "lit" && typeof part.v === "string";
            if (i > 0 && !literal && !prevLiteral) text += " ";
            text += L.show(ev(part));
            prevLiteral = literal;
          });
          this.outputs.push(text);
          result.type = "output";
          result.text = text;
          result.note = `Ekrana yazdırıldı: ${text}`;
          break;
        }
        case "input":
          if (!this.parse(node).items.length)
            throw new L.LangError('Girilen değerin hangi değişkene yazılacağı belli değil. Değişkenin adını ekle. Örnek: "Puanını giriniz", puan');
          return this.ask(node, 0);
        case "if": {
          const value = ev(this.parse(node).cond);
          if (typeof value !== "boolean") throw new L.LangError("Karar kutusuna doğru ya da yanlış olabilen bir koşul yaz. Örnek: puan < 70");
          result.note = `${node.text.trim()} → ${value ? "Evet" : "Hayır"}`;
          result.port = value ? "yes" : "no";
          break;
        }
        case "loop": {
          const p = this.parse(node);
          const returning = this.prev !== null && this.bodyOf(node.id).has(this.prev);
          let note = "";
          result.did = p.condText;
          if (returning && p.step) {
            const value = ev(p.step.value);
            note = `${this.assign(p.step.target, value)} = ${L.show(value)}; `;
            result.did = `${p.stepText}; ${p.condText}`;
          }
          const value = ev(p.cond);
          if (typeof value !== "boolean") throw new L.LangError("Döngü kutusuna bir koşul yaz. Örnek: i < 11 i++");
          result.note = note + (value ? "koşul doğru, döngüye devam." : "koşul yanlış, döngü bitti.");
          result.port = value ? "yes" : "no";
          break;
        }
      }
      this.goto(node, result.port);
      return result;
    }

    ask(node, index) {
      const item = this.parse(node).items[index];
      const name = item.target.op === "var" ? item.target.name : `${item.target.a.name}[${L.show(L.evaluate(item.target.b, this.vars, this.random))}]`;
      const event = { type: "input", nodeId: node.id, name, prompt: item.prompt, note: `${name} için değer bekleniyor.` };
      this.state = "input";
      this.pending = { node, index, event };
      return event;
    }

    provide(text) {
      if (this.state !== "input") return null;
      const { node, index, event } = this.pending;
      this.written = [];
      if (String(text).length > 1000) return this.fail(node.id, "Girilen değer çok uzun.");
      try {
        this.assign(this.parse(node).items[index].target, L.readValue(text));
        this.state = "ready";
        if (index + 1 < this.parse(node).items.length) return this.ask(node, index + 1);
      } catch (e) {
        if (!(e instanceof L.LangError)) throw e;
        return this.fail(node.id, e.message);
      }
      this.goto(node);
      return { type: "step", nodeId: node.id, note: `${event.name} = ${String(text).trim()}` };
    }
  }

  /* alıştırma denetimi için: girdileri sırayla verip sonuna kadar çalıştırır */
  function runAll(graph, inputs = [], opts) {
    const r = new Runner(graph, opts), queue = inputs.slice();
    let asked = 0;
    for (;;) {
      const ev = r.next();
      if (ev.type === "done") return { outputs: r.outputs, asked, vars: r.vars };
      if (ev.type === "error") return { outputs: r.outputs, asked, error: ev.message, nodeId: ev.nodeId };
      if (ev.type === "input") {
        if (!queue.length) return { outputs: r.outputs, asked, error: "Program beklenenden fazla veri istedi.", nodeId: ev.nodeId };
        asked++;
        const res = r.provide(queue.shift());
        if (res.type === "error") return { outputs: r.outputs, asked, error: res.message, nodeId: res.nodeId };
      }
    }
  }

  const api = { Runner, runAll, unnamedInputs, variables };
  if (typeof module !== "undefined") module.exports = api;
  else (root.Chartie = root.Chartie || {}).interpreter = api;
})(this);
