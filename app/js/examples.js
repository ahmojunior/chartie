/* Örnek diyagramlar. Kısa yazım: ["tür", "metin", [evet/gövde], [hayır]] */
(function (root) {
  "use strict";

  const EXAMPLES = [
    {
      id: "cay", group: "Doğrusal (sıralı)", title: "Çay demleme",
      about: "Adımlar sırayla yapılır. Kutulara günlük dille de yazabilirsin.",
      spec: [["process", "Çaydanlığa su koy."], ["process", "Suyu kaynat."], ["process", "Demliğe çay koy."],
        ["process", "Kaynar suyu demliğe ekle."], ["process", "15 dakika demle."], ["output", "Çay hazır!"]]
    },
    {
      id: "toplam", group: "Doğrusal (sıralı)", title: "İki sayının toplamı",
      about: "Veri girişi, işlem ve yazdırma şekilleri bir arada.",
      spec: [["input", "\"Birinci sayı\", a"], ["input", "\"İkinci sayı\", b"], ["process", "toplam = a + b"], ["output", "\"Toplam: \", toplam"]]
    },
    {
      id: "dikdortgen", group: "Doğrusal (sıralı)", title: "Dikdörtgenin alanı ve çevresi",
      about: "Bir işlem kutusunda birden fazla atama yapılabilir.",
      spec: [["input", "\"Kısa kenar\", a"], ["input", "\"Uzun kenar\", b"], ["process", "alan = a * b\ncevre = 2 * (a + b)"],
        ["output", "\"Alan: \", alan"], ["output", "\"Çevre: \", cevre"]]
    },
    {
      id: "ehliyet", group: "Karar", title: "Ehliyet yazılı sınavı",
      about: "Koşul doğruysa Evet, değilse Hayır yolundan gidilir.",
      spec: [["input", "\"Sınav puanını giriniz\", puan"], ["if", "puan < 70",
        [["output", "\"Yazılı sınava tekrar girmelisin.\""]],
        [["output", "\"Geçtin! Direksiyon sınavına girebilirsin.\""]]]]
    },
    {
      id: "tekcift", group: "Karar", title: "Tek mi, çift mi?",
      about: "mod işlemi bölümden kalanı verir.",
      spec: [["input", "\"Bir sayı giriniz\", sayi"], ["if", "sayi mod 2 = 0",
        [["output", "sayi, \" çift sayıdır.\""]], [["output", "sayi, \" tek sayıdır.\""]]]]
    },
    {
      id: "harfnotu", group: "Karar", title: "Harf notu (iç içe karar)",
      about: "Birinci koşul sağlanmazsa ikinci koşul sınanır.",
      spec: [["input", "\"Notun\", puan"], ["if", "puan >= 85",
        [["output", "\"Pekiyi\""]],
        [["if", "puan >= 70", [["output", "\"İyi\""]],
          [["if", "puan >= 50", [["output", "\"Geçer\""]], [["output", "\"Kaldı\""]]]]]]]]
    },
    {
      id: "onakadar", group: "Döngü", title: "1'den 10'a kadar sayılar",
      about: "Döngü şekli koşul doğru oldukça gövdeyi tekrarlar, her turun sonunda i artar.",
      spec: [["process", "i = 1"], ["loop", "i < 11 i++", [["output", "i"]]]]
    },
    {
      id: "nyekadar", group: "Döngü", title: "1'den N'ye kadar toplam",
      about: "Toplamı biriktiren değişken döngüden önce sıfırlanır.",
      spec: [["input", "\"N kaç olsun?\", n"], ["process", "toplam = 0\ni = 1"],
        ["loop", "i <= n i++", [["process", "toplam = toplam + i"]]], ["output", "\"Toplam: \", toplam"]]
    },
    {
      id: "faktoriyel", group: "Döngü", title: "Faktöriyel",
      about: "Döngü ile art arda çarpma.",
      spec: [["input", "\"Sayı giriniz\", n"], ["process", "sonuc = 1\ni = 2"],
        ["loop", "i <= n i++", [["process", "sonuc = sonuc * i"]]], ["output", "n, \"! = \", sonuc"]]
    },
    {
      id: "ciftler", group: "Döngü", title: "1-20 arasındaki çift sayılar",
      about: "Döngünün içinde karar kullanımı.",
      spec: [["process", "i = 1"], ["loop", "i <= 20 i++", [["if", "i mod 2 = 0", [["output", "i"]], []]]]]
    },
    {
      id: "tahmin", group: "Döngü", title: "Sayı tahmin oyunu",
      about: "rastgele() ile bilgisayar bir sayı tutar; bilene kadar döngü sürer.",
      spec: [["process", "gizli = rastgele(1, 100)\ntahmin = 0\ndeneme = 0"],
        ["loop", "tahmin != gizli", [["input", "\"1-100 arası tahminin\", tahmin"], ["process", "deneme++"],
          ["if", "tahmin < gizli", [["output", "\"Daha büyük bir sayı söyle.\""]],
            [["if", "tahmin > gizli", [["output", "\"Daha küçük bir sayı söyle.\""]], []]]]]],
        ["output", "\"Bildin! Deneme sayısı: \", deneme"]]
    },
    {
      id: "enbuyuk", group: "Diziler", title: "Dizideki en büyük not",
      about: "Dizi elemanları 0 numaradan başlar; döngü hepsine sırayla bakar.",
      spec: [["process", "notlar = [65, 90, 45, 80, 72]"], ["process", "enbuyuk = notlar[0]\ni = 1"],
        ["loop", "i < uzunluk(notlar) i++", [["if", "notlar[i] > enbuyuk", [["process", "enbuyuk = notlar[i]"]], []]]],
        ["output", "\"En büyük not: \", enbuyuk"]]
    }
  ];

  if (typeof module !== "undefined") module.exports = EXAMPLES;
  else (root.Chartie = root.Chartie || {}).EXAMPLES = EXAMPLES;
})(this);
