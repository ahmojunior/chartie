/* Mikey'li konu anlatımı. Her sayfa: say (Mikey'in sözü), title, text, ve isteğe bağlı
   list, shapes, diagram (kısa yazım), table, quiz { q, choices, answer, why } */
(function (root) {
  "use strict";

  const LESSONS = [
    {
      id: "algoritma", title: "Algoritma ve akış diyagramı", sub: "Önce plan, sonra program",
      pages: [
        {
          say: "Hoş geldin! Birlikte düşünmeyi öğreneceğiz.", title: "Algoritma nedir?",
          text: "Algoritma, bir problemi çözmek için sırayla yapılacak adımların listesidir. Çay demlemek de iki sayıyı toplamak da adım adım anlatılabilir.",
          list: ["Bir başlangıcı ve bir bitişi vardır.", "Her adım açık ve anlaşılır olmalıdır.", "Adımların sırası önemlidir."]
        },
        {
          say: "Bir resim bin kelimeye bedel!", title: "Akış diyagramı nedir?",
          text: "Akış diyagramı, algoritmanın şekillerle çizilmiş hâlidir. Her şeklin bir anlamı vardır ve şekiller oklarla bağlanır. Oklar hangi adımın sırada olduğunu gösterir.",
          diagram: [["process", "Ellerini ıslat."], ["process", "Sabunla 20 saniye ovala."], ["process", "Durula ve kurula."]]
        },
        {
          say: "Sıra sende!", title: "Kendini dene", text: "",
          quiz: { q: "Akış diyagramındaki oklar neyi gösterir?", choices: ["İşlemlerin akış yönünü", "Sayıların büyüklüğünü", "Ekranın rengini"], answer: 0, why: "Oklar, bir adımdan sonra hangi adıma geçileceğini gösterir." }
        }
      ]
    },
    {
      id: "sekiller", title: "Temel şekiller", sub: "Her şeklin bir görevi var",
      pages: [
        {
          say: "Şekilleri tanırsan yarısı tamam.", title: "Başla ve Bitir",
          text: "Elips, diyagramın başlangıcını ve bitişini gösterir. Her diyagramda bir Başla ve bir Bitir bulunur.",
          shapes: [["start", "Başla-Bitir"]]
        },
        {
          say: "İçeri veri, dışarı sonuç.", title: "Veri girişi ve yazdırma",
          text: "Paralelkenar kullanıcıdan bilgi alır (sayı, ad, yaş…). Alt kenarı dalgalı şekil ise ekrana bir şey yazdırır.",
          shapes: [["input", "Veri Girişi"], ["output", "Yazdırma-Çıktı"]]
        },
        {
          say: "Hesaplar burada yapılır.", title: "İşlem",
          text: "Dikdörtgen; toplama, çıkarma, ortalama hesaplama gibi işlemleri ve bir değişkene değer atamayı gösterir.",
          shapes: [["process", "İşlem"]]
        },
        {
          say: "Evet mi, hayır mı?", title: "Karar ve Döngü",
          text: "Eşkenar dörtgen bir koşulu sınar ve yolu ikiye ayırır. Altıgen ise tekrar eden adımları yönetir.",
          shapes: [["if", "Karar-Karşılaştırma"], ["loop", "Döngü"]]
        },
        {
          say: "Az kullanılır ama bilmekte fayda var.", title: "Diğer şekiller",
          text: "Önceden tanımlı işlem, başka yerde anlatılmış bir bloğu gösterir. Bağlantı dairesi, uzun diyagramlarda parçaları birbirine bağlar (serbest çizimde kullanabilirsin).",
          shapes: [["sub", "Önceden Tanımlı İşlem"], ["connector", "Bağlantı"]]
        },
        {
          say: "Bakalım aklında kalmış mı?", title: "Kendini dene", text: "",
          quiz: [
            { q: "“Adınızı giriniz” adımı hangi şekle yazılır?", choices: ["Dikdörtgen", "Paralelkenar", "Eşkenar dörtgen"], answer: 1, why: "Kullanıcıdan veri alınan adımlar paralelkenarla gösterilir." },
            { q: "“Ortalama 70'ten büyük mü?” sorusu hangi şekle yazılır?", choices: ["Eşkenar dörtgen", "Elips", "Altıgen"], answer: 0, why: "Karar verme ve karşılaştırma eşkenar dörtgenle gösterilir." },
            { q: "Tekrar eden işlemler hangi şekille yönetilir?", choices: ["Daire", "Dikdörtgen", "Altıgen"], answer: 2, why: "Döngü şekli altıgendir." }
          ]
        }
      ]
    },
    {
      id: "yazim", title: "Kutulara nasıl yazılır?", sub: "Programın çalışsın diye",
      pages: [
        {
          say: "Değişken, içinde değer saklayan bir kutudur.", title: "Değişken ve atama",
          text: "İşlem kutusunda = işareti “sağdakini hesapla, soldaki değişkene koy” demektir.",
          table: [["toplam = a + b", "a ile b'yi topla, toplam'a koy"], ["i = i + 1  ya da  i++", "i'yi bir artır"], ["alan = kenar * kenar", "çarpma işareti *"], ["kalan = sayi mod 2", "bölümden kalan"], ["notlar = [70, 85]", "dizi; ilk eleman notlar[0]"],
            ["kdv = fiyat * 0,2", "ondalık sayı; dizi içinde nokta kullan: [2.5, 3]"]]
        },
        {
          say: "Tırnak içindeki, olduğu gibi yazılır.", title: "Veri girişi ve yazdırma",
          text: "Veri girişine değerin saklanacağı değişkenin adını yaz. İstersen önüne tırnak içinde bir soru ekle. Yazdırmada metinler tırnak içinde, değişkenler tırnaksız olur; virgülle yan yana getirilir.",
          table: [["puan", "puan değişkenine değer al"], ["\"Yaşın kaç?\", yas", "soruyu göster, yas'a al"], ["Yaşını giriniz.", "düz cümle de olur; değişkeni çalıştırınca sorulur"], ["\"Toplam: \", toplam", "Toplam: 8 yazar"], ["\"toplam\"", "toplam kelimesini yazar"]]
        },
        {
          say: "Koşul ya doğrudur ya yanlış.", title: "Koşullar",
          text: "Karar ve döngü şekillerine sonucu doğru ya da yanlış olan bir koşul yazılır.",
          table: [["a = b", "eşit mi?"], ["a != b  ya da  a <> b", "farklı mı?"], ["a >= 50", "50 ve üzeri mi?"], ["x > 0 ve x < 10", "ikisi de doğru mu?"], ["x = 1 veya x = 2", "en az biri doğru mu?"]]
        },
        {
          say: "Bir tahmin yap!", title: "Kendini dene", text: "",
          quiz: [
            { q: "a = 4 iken  a = a * 2  çalışınca a kaç olur?", choices: ["4", "8", "Hata verir"], answer: 1, why: "Önce sağ taraf hesaplanır (4 * 2 = 8), sonra a'ya konur." },
            { q: "yas = 15 iken  \"yas\", yas  ne yazdırır?", choices: ["yas15", "15yas", "1515"], answer: 0, why: "Tırnaklı \"yas\" metin olarak, tırnaksız yas ise değeriyle yazılır." }
          ]
        }
      ]
    },
    {
      id: "dogrusal", title: "Doğrusal akış", sub: "Adımlar art arda",
      pages: [
        {
          say: "En sade yapıyla başlayalım.", title: "Sırayla, atlamadan",
          text: "Doğrusal (sıralı) akışta adımlar belirli bir sırayla art arda yapılır. Geri dönüş ya da atlama yoktur.",
          diagram: [["input", "a"], ["input", "b"], ["process", "toplam = a + b"], ["output", "toplam"]]
        },
        {
          say: "Sıra değişirse sonuç da değişir.", title: "Kendini dene", text: "",
          quiz: { q: "toplam = a + b adımı, a ve b alınmadan önce yapılırsa ne olur?", choices: ["Sonuç yine doğru olur", "a ve b henüz bilinmediği için hata olur", "Program kendi sayı seçer"], answer: 1, why: "Değişkene değer verilmeden kullanılamaz." }
        }
      ]
    },
    {
      id: "karar", title: "Karar yapıları", sub: "Koşula göre yol seç",
      pages: [
        {
          say: "Yol ikiye ayrılıyor!", title: "Evet / Hayır",
          text: "Koşul eşkenar dörtgenin içine yazılır. Doğruysa “Evet” okundan, yanlışsa “Hayır” okundan gidilir. Sonra iki yol yeniden birleşir.",
          diagram: [["input", "\"Notun\", puan"], ["if", "puan >= 50", [["output", "\"Geçti\""]], [["output", "\"Kaldı\""]]]]
        },
        {
          say: "Kararın içinde karar olabilir.", title: "İç içe karar",
          text: "Birinci koşul sağlanmazsa ikinci koşul sınanabilir. Böylece ikiden fazla seçenek ayırt edilir.",
          diagram: [["input", "sayi"], ["if", "sayi > 0", [["output", "\"Pozitif\""]], [["if", "sayi < 0", [["output", "\"Negatif\""]], [["output", "\"Sıfır\""]]]]]]
        },
        {
          say: "Sınır değerlere dikkat!", title: "Kendini dene", text: "",
          quiz: { q: "Koşul puan < 70 ise, 70 alan öğrenci hangi yoldan gider?", choices: ["Evet", "Hayır"], answer: 1, why: "70, 70'ten küçük değildir; koşul yanlıştır." }
        }
      ]
    },
    {
      id: "dongu", title: "Döngüler", sub: "Tekrar etmekten yorulma",
      pages: [
        {
          say: "Aynı şeyi 100 kere çizmeyelim.", title: "Döngü nedir?",
          text: "Bir koşul sağlandığı sürece tekrar edilen adımlar döngü ile gösterilir. Koşul altıgenin içine yazılır. Koşul yanlış olunca döngü biter ve sonraki adıma geçilir."
        },
        {
          say: "Kontrol et, yap, artır!", title: "Sayaçlı döngü",
          text: "i < 11 i++ şöyle okunur: i, 11'den küçükken gövdeyi yap; her turun sonunda i'yi bir artır, koşula yeniden bak. Sayacın ilk değeri döngüden önce verilir.",
          diagram: [["process", "i = 1"], ["loop", "i < 11 i++", [["output", "i"]]]]
        },
        {
          say: "Koşul hiç yanlış olmazsa… sonsuza dek!", title: "Sonsuz döngü",
          text: "Koşulu etkileyen değişken döngü içinde hiç değişmezse program bitmez. chartie çok uzun süren programı durdurup seni uyarır."
        },
        {
          say: "İz peşindeyiz!", title: "İzleme tablosu",
          text: "Döngü yanlış sonuç veriyorsa değişkenleri adım adım izle. Değişkenler'in yanındaki “İzleme tablosu” düğmesine bas, sonra programı çalıştır: her adım bir satır olur, o adımda değer alan değişken renkli görünür. Değerin ilk bozulduğu satırı bul ve üzerine tıkla; diyagramda o şekil parlar.",
          diagram: [["process", "toplam = 0\ni = 1"], ["loop", "i <= 3 i++", [["process", "toplam = toplam + i"]]]]
        },
        {
          say: "Son soru, hadi!", title: "Kendini dene", text: "",
          quiz: [
            { q: "i = 1 iken  i < 4 i++  döngüsünde i yazdırılırsa ekranda ne görürsün?", choices: ["1 2 3", "1 2 3 4", "2 3 4"], answer: 0, why: "i 4 olunca koşul yanlıştır; artırma yazdırmadan sonra yapılır." },
            { q: "i = 5 iken döngü koşulu i < 3 ise gövde kaç kez çalışır?", choices: ["1", "Hiç", "Sonsuz"], answer: 1, why: "Koşul daha ilk kontrolde yanlıştır." }
          ]
        }
      ]
    }
  ];

  if (typeof module !== "undefined") module.exports = LESSONS;
  else (root.Chartie = root.Chartie || {}).LESSONS = LESSONS;
})(this);
