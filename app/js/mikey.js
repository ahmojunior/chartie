/* Mikey: capi'deki maskotun aynısı (github.com/ahmojunior/capi, AGPL-3.0). */
(function (root) {
"use strict";

// dört ruh hâli tek çizimde: idle (bekler), think (cevap seçildi), happy (doğru), sad (yanlış)
function sparkle(x, y, r) {
  const k = r / 4;
  return `<path class="spark" d="M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z"/>`;
}
// kafadaki gözenek dokusu: çember içinde kalan seyrek noktalar
function mikeyDots() {
  let d = "";
  for (let y = 14; y <= 80; y += 7) {
    for (let x = 24 + ((y / 7) % 2) * 3.5; x <= 96; x += 7) {
      if ((x - 60) ** 2 + (y - 46) ** 2 < 34 ** 2) d += `<circle cx="${x}" cy="${y}" r="1.25"/>`;
    }
  }
  return d;
}
const MIKEY_SVG = `<svg class="mikey" viewBox="0 0 120 152" aria-hidden="true" focusable="false">
  <ellipse class="shadow" cx="60" cy="146" rx="24" ry="4" fill="#000" opacity=".16"/>
  <g class="rig">
    <path class="stick arm l" d="M51 104L37 96L25 90"/>
    <path class="stick arm r" d="M69 104L83 96L95 90"/>
    <path fill="#403E4A" d="M48.5 86L71.5 86L72.5 120L70.5 144L49.5 144L48 118Z"/>
    <path fill="none" stroke="#5A5866" stroke-width="1.4" stroke-linecap="round" d="M54 90L53.5 140M60 89L60.5 141M66 90L66.5 140"/>
    <g class="head">
      <circle cx="58" cy="44" r="40" fill="#F4DFA6"/>
      <circle cx="60" cy="46" r="40" fill="#E2AB38"/>
      <g fill="#C48E22" opacity=".55">${mikeyDots()}</g>
      <ellipse class="blush" cx="41" cy="58" rx="6" ry="3.8"/>
      <ellipse class="blush" cx="79" cy="58" rx="6" ry="3.8"/>
      <g class="v-idle">
        <g class="eye"><circle class="face" cx="48" cy="49" r="4.6"/><circle cx="49.6" cy="47.4" r="1.5" fill="#fff"/></g>
        <g class="eye"><circle class="face" cx="72" cy="49" r="4.6"/><circle cx="73.6" cy="47.4" r="1.5" fill="#fff"/></g>
        <path class="st" d="M54 60Q60 65 66 60"/>
      </g>
      <g class="v-think">
        <g class="eye"><circle class="face" cx="49" cy="47" r="4.6"/><circle cx="50.6" cy="45.4" r="1.5" fill="#fff"/></g>
        <g class="eye"><circle class="face" cx="73" cy="47" r="4.6"/><circle cx="74.6" cy="45.4" r="1.5" fill="#fff"/></g>
        <path class="face" d="M60.5 56.5C63.5 56.5 64 61 62.5 64C61.5 66 59 66 58.5 63.5C58 60.5 58.5 56.5 60.5 56.5Z"/>
      </g>
      <g class="v-happy">
        <path class="st" d="M42 51Q47.5 43.5 53 51"/>
        <path class="st" d="M67 51Q72.5 43.5 78 51"/>
        <path class="face" d="M52 57Q60 57.5 68 57Q67.5 68 60 68.5Q52.5 68 52 57Z"/>
        <path fill="#F0718A" d="M55.5 64.5Q60 61.5 64.5 64.5Q62.5 67.6 60 67.6Q57.5 67.6 55.5 64.5Z"/>
      </g>
      <g class="v-sad">
        <circle class="face" cx="48" cy="51" r="4.2"/><circle cx="49.4" cy="49.6" r="1.3" fill="#fff"/>
        <circle class="face" cx="72" cy="51" r="4.2"/><circle cx="73.4" cy="49.6" r="1.3" fill="#fff"/>
        <path class="st" d="M41 44L52 40"/>
        <path class="st" d="M68 40L79 44"/>
        <path class="st" d="M54 65Q60 59.5 66 65"/>
        <path class="tear" d="M44.5 56Q40.5 62 44.5 64Q48.5 62 44.5 56Z"/>
      </g>
    </g>
  </g>
  <g class="v-happy">${sparkle(12, 26, 7)}${sparkle(108, 18, 6)}${sparkle(106, 66, 5)}</g>
</svg>`;

function mikey(mood) {
  const t = document.createElement("template");
  t.innerHTML = MIKEY_SVG;
  const svg = t.content.firstElementChild;
  svg.dataset.mood = mood || "idle";
  return svg;
}

(root.Chartie = root.Chartie || {}).mikey = mikey;
})(this);
