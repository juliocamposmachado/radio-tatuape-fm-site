/* Musinho — DJ mascote animado da Radio Tatuape FM, criada por Julio Cesar Campos Machado */
(function () {
  var API = "https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/musinho/";
  var css = document.createElement("style");
  css.textContent = [
    "#musinho-wrap{position:fixed;right:14px;bottom:96px;z-index:9999;font-family:system-ui,sans-serif;text-align:center}",
    "#musinho{width:104px;height:116px;cursor:pointer;animation:mus-bounce 1.8s ease-in-out infinite;transform-origin:50% 92%}",
    "@keyframes mus-bounce{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-10px) rotate(2deg)}}",
    "#musinho .eye{animation:mus-blink 4s infinite;transform-origin:center}",
    "@keyframes mus-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}",
    "#musinho .arm-wave{animation:mus-wave 1.6s ease-in-out infinite;transform-origin:88px 62px}",
    "@keyframes mus-wave{0%,100%{transform:rotate(0deg)}50%{transform:rotate(-24deg)}}",
    "#musinho.spin{animation:mus-spin .7s ease-in-out}",
    "@keyframes mus-spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}",
    "#musinho-tip{background:#111;color:#fff;border:2px solid #ffd400;border-radius:12px;padding:6px 10px;font-size:13px;max-width:190px;margin:0 auto 6px;box-shadow:0 4px 14px rgba(0,0,0,.35)}",
    "#musinho-panel{display:none;width:300px;max-width:88vw;background:#141414;color:#f5f5f5;border:2px solid #ffd400;border-radius:16px;padding:12px;text-align:left;box-shadow:0 10px 30px rgba(0,0,0,.5)}",
    "#musinho-panel h4{margin:0 0 4px;font-size:15px;color:#ffd400}",
    "#musinho-panel p{margin:0 0 8px;font-size:12px;color:#bbb}",
    "#musinho-log{height:170px;overflow-y:auto;background:#1e1e1e;border-radius:10px;padding:8px;font-size:13px;margin-bottom:8px}",
    "#musinho-log .m{margin:4px 0}#musinho-log .u{text-align:right;color:#ffd400}",
    "#musinho-row{display:flex;gap:6px}#musinho-input{flex:1;border-radius:8px;border:1px solid #444;background:#222;color:#fff;padding:8px}",
    "#musinho-send{background:#ffd400;border:0;border-radius:8px;padding:8px 12px;font-weight:700;cursor:pointer}"
  ].join("");
  document.head.appendChild(css);
  var tips = [
    "Oi! Eu sou o Musinho, DJ da Rádio Tatuapé FM! 🎧",
    "Clica em mim pra conversar!",
    "Quer pedir uma música? Fala comigo!",
    "O rock não morreu, ele mora aqui! 🤘",
    "Rádio Tatuapé FM, criada por Julio Cesar Campos Machado"
  ];
  var wrap = document.createElement("div"); wrap.id = "musinho-wrap";
  wrap.innerHTML =
    '<div id="musinho-tip">' + tips[0] + '</div>' +
    '<div id="musinho" title="Falar com o Musinho">' +
    '<svg viewBox="0 0 120 132" width="104" height="116">' +
    '<ellipse cx="60" cy="124" rx="26" ry="5" fill="rgba(0,0,0,.3)"/>' +
    '<path d="M38 78 q-16 6 -14 22" stroke="#3a6ea5" stroke-width="9" fill="none" stroke-linecap="round"/>' +
    '<g class="arm-wave"><path d="M82 78 q16 -4 18 -20" stroke="#3a6ea5" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="101" cy="55" r="6" fill="#ffd9a0"/></g>' +
    '<rect x="36" y="66" width="48" height="46" rx="18" fill="#3a6ea5"/>' +
    '<rect x="48" y="86" width="24" height="16" rx="4" fill="#ffd400"/><text x="60" y="98" text-anchor="middle" font-size="9" font-weight="bold" fill="#111">DJ</text>' +
    '<circle cx="60" cy="44" r="26" fill="#ffd9a0"/>' +
    '<path d="M34 44 a26 26 0 0 1 52 0" fill="none" stroke="#ffd400" stroke-width="7"/>' +
    '<rect x="28" y="40" width="11" height="20" rx="5" fill="#ffd400"/><rect x="81" y="40" width="11" height="20" rx="5" fill="#ffd400"/>' +
    '<path d="M86 58 q-2 10 -12 12" stroke="#333" stroke-width="3" fill="none"/><circle cx="72" cy="71" r="3.4" fill="#111"/>' +
    '<g class="eye"><circle cx="51" cy="44" r="3.2" fill="#111"/><circle cx="69" cy="44" r="3.2" fill="#111"/></g>' +
    '<path d="M52 55 q8 6 16 0" stroke="#111" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
    '<circle cx="44" cy="52" r="4" fill="#ffb3a0" opacity=".7"/><circle cx="76" cy="52" r="4" fill="#ffb3a0" opacity=".7"/>' +
    '</svg></div>' +
    '<div id="musinho-panel"><h4>🎧 Musinho — DJ da Rádio Tatuapé FM</h4>' +
    '<p>Posso te contar a programação, ajudar com pedidos e tirar dúvidas da rádio.</p>' +
    '<div id="musinho-log"></div>' +
    '<div id="musinho-row"><input id="musinho-input" placeholder="Pergunta pro Musinho..."><button id="musinho-send">Enviar</button></div></div>';
  document.body.appendChild(wrap);
  var tip = wrap.querySelector("#musinho-tip"), ti = 0;
  setInterval(function () { ti = (ti + 1) % tips.length; tip.textContent = tips[ti]; }, 6000);
  var mus = wrap.querySelector("#musinho"), panel = wrap.querySelector("#musinho-panel");
  mus.addEventListener("click", function () {
    mus.classList.remove("spin"); void mus.offsetWidth; mus.classList.add("spin");
    panel.style.display = panel.style.display === "block" ? "none" : "block";
    if (panel.style.display === "block") wrap.querySelector("#musinho-input").focus();
  });
  var log = wrap.querySelector("#musinho-log"), input = wrap.querySelector("#musinho-input");
  function add(cls, txt) { var d = document.createElement("div"); d.className = "m " + cls; d.textContent = txt; log.appendChild(d); log.scrollTop = log.scrollHeight; }
  add("", "Oi! Eu sou o Musinho 🎧 Pergunta aí: programação, pedidos, o que quiser saber da rádio!");
  function send() {
    var v = input.value.trim(); if (!v) return; input.value = ""; add("u", v); add("", "…");
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mensagem: v }) })
      .then(function (r) { return r.json(); })
      .then(function (d) { log.lastChild.textContent = d.resposta || "Hmm, não entendi. Tenta de novo?"; })
      .catch(function () { log.lastChild.textContent = "Tô sem sinal agora 😅 Tenta daqui a pouquinho!"; });
  }
  wrap.querySelector("#musinho-send").addEventListener("click", send);
  input.addEventListener("keydown", function (e) { if (e.key === "Enter") send(); });
})();
