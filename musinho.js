/* Musinho — DJ da Radio Tatuape FM, criada por Julio Cesar Campos Machado */
/* Bolha translucida (2026-12-18): sem chat, so a bolha do Musinho */
(function () {
  var BASE = (document.currentScript && document.currentScript.src || "").replace(/musinho\.js.*$/, "");
  var ICON = BASE + "musinho-sprites/parado.png";
  var css = [
    "#musinho-bolha{position:fixed;right:16px;bottom:92px;z-index:9998;width:78px;height:78px;border-radius:50%;background:rgba(255,255,255,.14);border:2px solid rgba(255,212,0,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 8px 24px rgba(0,0,0,.35),inset 0 1px 6px rgba(255,255,255,.35);overflow:hidden;animation:mus-flutua 3.2s ease-in-out infinite}",
    "#musinho-bolha img{width:100%;height:100%;object-fit:cover;object-position:top center;display:block;opacity:.92}",
    "@keyframes mus-flutua{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}",
    "@media (prefers-reduced-motion: reduce){#musinho-bolha{animation:none}}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  var old = document.getElementById("musinho-wrap"); if (old) old.remove();
  var oldB = document.getElementById("musinho-bolha"); if (oldB) oldB.remove();
  var bolha = document.createElement("div"); bolha.id = "musinho-bolha";
  bolha.title = "Musinho, DJ da Rádio Tatuapé FM";
  var img = document.createElement("img");
  img.alt = "Musinho, DJ da Rádio Tatuapé FM";
  img.src = ICON;
  bolha.appendChild(img);
  document.body.appendChild(bolha);
})();
