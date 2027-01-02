/* Telefon mu? Tarayıcının kendini tanıtmasına bakılır, boyuta değil: küçültülmüş pencere ve yakınlaştırılmış sayfa da dardır.
   Dokunmatik bilgisayar, etkileşimli tahta, tablet ve "masaüstü sitesi" isteyen telefon uygulamayı açabilir. */
(function (root) {
  "use strict";

  const isPhone = ua => /Mobi/.test(ua) && !/iPad/.test(ua);

  if (typeof module !== "undefined") module.exports = isPhone;
  else if (isPhone(root.navigator.userAgent)) document.documentElement.classList.add("phone"); // ilk çizimden önce, CSS buna bakar
})(this);
