/* Musinho — DJ da Radio Tatuape FM, criada por Julio Cesar Campos Machado */
/* Bolha-nave translucida com o avatar oficial (2026-12-18) */
(function () {
  var BASE = (document.currentScript && document.currentScript.src || "").replace(/musinho\.js.*$/, "");
  var ICON = BASE + "musinho-sprites/avatar-oficial.jpg";
  var css = [
    "#musinho-bolha{position:fixed;right:16px;bottom:92px;z-index:9998;width:88px;height:88px;border-radius:50%;background:rgba(255,255,255,.12);border:2px solid rgba(255,212,0,.6);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 10px 26px rgba(0,0,0,.4),0 0 18px rgba(255,212,0,.25),inset 0 1px 8px rgba(255,255,255,.4);overflow:hidden;animation:mus-nave 3.4s ease-in-out infinite}",
    "#musinho-bolha img{width:100%;height:100%;object-fit:cover;display:block;opacity:.95}",
    "#musinho-bolha::after{content:'';position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 32% 26%,rgba(255,255,255,.35),rgba(255,255,255,0) 55%);pointer-events:none}",
    "@keyframes mus-nave{0%,100%{transform:translateY(0) rotate(-1.5deg)}50%{transform:translateY(-8px) rotate(1.5deg)}}",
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
