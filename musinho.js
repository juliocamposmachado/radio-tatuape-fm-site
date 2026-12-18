/* Musinho — DJ mascote animado da Radio Tatuape FM, criada por Julio Cesar Campos Machado */
/* Avatar oficial aprovado: sprites do bebe (referencia travada) em musinho-sprites/ */
(function () {
  var API = "https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/musinho/";
  var BASE = (document.currentScript && document.currentScript.src || "").replace(/musinho\.js.*$/, "");
  var FRAMES = {
    parado: BASE + "musinho-sprites/bebe-parado.png",
    andarEsq: BASE + "musinho-sprites/bebe-andar-esq.png",
    andar: BASE + "musinho-sprites/bebe-andar.png",
    andarDir: BASE + "musinho-sprites/bebe-andar-dir.png",
    acenar: BASE + "musinho-sprites/bebe-acenar.png",
    dancar: BASE + "musinho-sprites/bebe-dancar.png"
  };
  Object.keys(FRAMES).forEach(function (k) { var i = new Image(); i.src = FRAMES[k]; });

  var css = document.createElement("style");
  css.textContent = [
    "#musinho-wrap{position:fixed;right:14px;bottom:96px;z-index:9999;font-family:system-ui,sans-serif;text-align:center;transition:right 4s linear}",
    "#musinho{width:96px;cursor:pointer;animation:mus-bounce 1.8s ease-in-out infinite;transform-origin:50% 92%}",
    "#musinho img{width:96px;height:auto;display:block;filter:drop-shadow(0 6px 8px rgba(0,0,0,.45))}",
    "@keyframes mus-bounce{0%,100%{transform:translateY(0) rotate(-1.5deg)}50%{transform:translateY(-6px) rotate(1.5deg)}}",
    "#musinho.walking{animation:mus-lean .5s ease-in-out infinite}",
    "@keyframes mus-lean{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}",
    "#musinho.dancing{animation:mus-dance .45s ease-in-out infinite}",
    "@keyframes mus-dance{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-12px) rotate(4deg)}}",
    "#musinho-tip{background:#111;color:#fff;border:2px solid #ffd400;border-radius:12px;padding:6px 10px;font-size:13px;max-width:190px;margin:0 auto 6px;box-shadow:0 4px 14px rgba(0,0,0,.35)}",
    "#musinho-panel{display:none;width:300px;max-width:88vw;background:#141414;color:#f5f5f5;border:2px solid #ffd400;border-radius:16px;padding:12px;text-align:left;box-shadow:0 10px 30px rgba(0,0,0,.5)}",
    "#musinho-panel h4{margin:0 0 4px;font-size:15px;color:#ffd400}",
    "#musinho-panel p{margin:0 0 8px;font-size:12px;color:#bbb}",
    "#musinho-log{height:170px;overflow-y:auto;background:#1e1e1e;border-radius:10px;padding:8px;font-size:13px;margin-bottom:8px}",
    "#musinho-log .m{margin:4px 0}#musinho-log .u{text-align:right;color:#ffd400}",
    "#musinho-row{display:flex;gap:6px}#musinho-input{flex:1;border-radius:8px;border:1px solid #444;background:#222;color:#fff;padding:8px}",
    "#musinho-send{background:#ffd400;border:0;border-radius:8px;padding:8px 12px;font-weight:700;cursor:pointer}",
    "@media (prefers-reduced-motion: reduce){#musinho{animation:none}#musinho-wrap{transition:none}}"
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
    '<div id="musinho" title="Falar com o Musinho"><img id="musinho-img" alt="Musinho, DJ bebê da Rádio Tatuapé FM" src="' + FRAMES.parado + '"></div>' +
    '<div id="musinho-panel"><h4>🎧 Musinho — DJ da Rádio Tatuapé FM</h4>' +
    '<p>Posso te contar a programação, ajudar com pedidos e tirar dúvidas da rádio.</p>' +
    '<div id="musinho-log"></div>' +
    '<div id="musinho-row"><input id="musinho-input" placeholder="Pergunta pro Musinho..."><button id="musinho-send">Enviar</button></div></div>';
  document.body.appendChild(wrap);

  var tip = wrap.querySelector("#musinho-tip"), ti = 0;
  setInterval(function () { ti = (ti + 1) % tips.length; tip.textContent = tips[ti]; }, 6000);

  var mus = wrap.querySelector("#musinho"), img = wrap.querySelector("#musinho-img"), panel = wrap.querySelector("#musinho-panel");
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var mode = "idle"; // idle | walk | wave | dance
  var walkSeq = [FRAMES.andarEsq, FRAMES.andar, FRAMES.andarDir, FRAMES.andar];
  var wi = 0, walkTimer = null, stateTimer = null;

  function setFrame(src) { if (img.getAttribute("src") !== src) img.src = src; }
  function stopWalk() { if (walkTimer) { clearInterval(walkTimer); walkTimer = null; } mus.classList.remove("walking"); }
  function idle() {
    mode = "idle"; stopWalk(); mus.classList.remove("dancing");
    setFrame(FRAMES.parado);
    wrap.style.right = "14px";
    schedule(9000 + Math.random() * 8000);
  }
  function wave() {
    mode = "wave"; stopWalk(); setFrame(FRAMES.acenar);
    stateTimer = setTimeout(idle, 2600);
  }
  function dance() {
    mode = "dance"; stopWalk(); setFrame(FRAMES.dancar); mus.classList.add("dancing");
    stateTimer = setTimeout(function () { mus.classList.remove("dancing"); idle(); }, 3400);
  }
  function stroll() {
    mode = "walk"; mus.classList.add("walking");
    walkTimer = setInterval(function () { wi = (wi + 1) % walkSeq.length; setFrame(walkSeq[wi]); }, 220);
    var maxRight = Math.max(14, window.innerWidth - 320);
    wrap.style.right = (14 + Math.random() * maxRight) + "px";
    stateTimer = setTimeout(function () { stopWalk(); wave(); }, 4200);
  }
  function schedule(ms) {
    if (stateTimer) clearTimeout(stateTimer);
    if (reduced) return;
    stateTimer = setTimeout(function () {
      if (document.hidden || panel.style.display === "block") { schedule(6000); return; }
      var r = Math.random();
      if (r < 0.45) stroll(); else if (r < 0.75) wave(); else dance();
    }, ms);
  }
  schedule(5000);

  mus.addEventListener("click", function () {
    if (stateTimer) clearTimeout(stateTimer);
    stopWalk(); mus.classList.remove("dancing"); setFrame(FRAMES.acenar);
    panel.style.display = panel.style.display === "block" ? "none" : "block";
    if (panel.style.display === "block") wrap.querySelector("#musinho-input").focus();
    else idle();
  });
  mus.addEventListener("mouseenter", function () {
    if (mode === "idle" && panel.style.display !== "block") setFrame(FRAMES.acenar);
  });
  mus.addEventListener("mouseleave", function () {
    if (mode === "idle") setFrame(FRAMES.parado);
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
