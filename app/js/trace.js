/* İzleme tablosunun verisi: çalışan programın her adımı bir satırdır.
   names: sütunlar, yani diyagramda değer alan değişkenler
   satır: { nodeId, type, text, answer, note, values, set, out, failed }
     values: adımın sonunda değişkenlerin ekranda görünen değerleri, names ile aynı sırada; henüz değer almayan boştur
     set: bu adımda değer alan sütunlar   out: ekrana yazılan ya da hata iletisi   note: Mikey'nin o adımdaki sözü */
(function (root) {
  "use strict";

  const L = typeof module !== "undefined" ? require("./lang.js") : root.Chartie.lang;
  const I = typeof module !== "undefined" ? require("./interpreter.js") : root.Chartie.interpreter;

  const LIMIT = 200; // bir hücrede saklanan en uzun yazı
  const SILENT = ["start", "end", "connector"]; // iş yapmayan şekiller satır olmaz

  const brief = text => text.length > LIMIT ? text.slice(0, LIMIT) + "…" : text;
  const valueText = v => brief(L.show(Array.isArray(v) ? v.slice(0, LIMIT) : v)); // uzun dizinin yalnızca başı görünür

  /* kutunun metni tek satırda */
  const oneLine = node => node.text.trim().replace(/([.,;:!?])?\s*\n\s*/g, (_, end) => end ? end + " " : node.type === "process" ? "; " : " ");

  class Trace {
    constructor(runner) {
      this.runner = runner;
      this.names = runner ? I.variables(runner.graph) : [];
      this.rows = [];
      this.values = [];
      this.asking = false;
    }

    /* Runner'ın next() ve provide() sonuçları sırayla verilir */
    add(ev) {
      const { runner, rows, names } = this, node = runner.byId.get(ev.nodeId), failed = ev.type === "error";
      if (!node || (SILENT.includes(node.type) && !failed)) return;
      if (!this.asking) rows.push({ nodeId: node.id, type: node.type, set: [], out: "" });
      this.asking = ev.type === "input"; // değerler girildikçe aynı satır dolar
      const row = rows[rows.length - 1];
      if (runner.written.length) this.values = this.values.slice(); // değişmeyen satırlar aynı listeyi paylaşır
      for (const name of new Set(runner.written)) {
        let column = names.indexOf(name);
        if (column < 0) column = names.push(name) - 1;
        if (!row.set.includes(column)) row.set.push(column);
        this.values[column] = valueText(runner.vars.get(name));
      }
      row.values = this.values;
      row.text = brief(ev.did || oneLine(node));
      row.answer = ev.port ? (ev.port === "yes" ? "Evet" : "Hayır") : "";
      row.note = brief(failed ? ev.message : ev.note);
      row.failed = failed;
      if (failed) row.out = ev.message;
      else if (ev.type === "output") row.out = brief(ev.text);
    }
  }

  if (typeof module !== "undefined") module.exports = Trace;
  else root.Chartie.Trace = Trace;
})(this);
