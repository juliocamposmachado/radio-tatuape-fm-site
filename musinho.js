/* Musinho — DJ mascote animado da Radio Tatuape FM, criada por Julio Cesar Campos Machado */
/* Avatar oficial aprovado: sprites do bebe (referencia travada) em musinho-sprites/ */
(function () {
  var API = "https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/musinho/";
  var BASE = (document.currentScript && document.currentScript.src || "").replace(/musinho\.js.*$/, "");
  var S = BASE + "musinho-sprites/";
  var FRAMES = {
    parado: S + "parado.png",
    piscar: S + "piscar.png",
    acenarBaixo: S + "acenar-baixo.png",
    acenarAlto: S + "acenar-alto.png",
    dancarEsq: S + "dancar-esq.png",
    dancarDir: S + "dancar-dir.png",
    pular: S + "pular.png",
    sentado: S + "sentado.png",
    andar: [S+"andar-1.png",S+"andar-2.png",S+"andar-3.png",S+"andar-4.png",S+"andar-5.png",S+"andar-6.png",S+"andar-7.png",S+"andar-8.png"]
  };
  Object.keys(FRAMES).forEach(function (k) { var v = FRAMES[k]; (Array.isArray(v) ? v : [v]).forEach(function (u) { var i = new Image(); i.src = u; }); });

  var css = document.createElement("style");
  css.textContent = [
    "#musinho-wrap{position:fixed;right:14px;bottom:96px;z-index:9999;font-family:system-ui,sans-serif;text-align:center;transition:right 4s linear}",
    "#musinho{width:148px;cursor:pointer;animation:mus-bounce 1.8s ease-in-out infinite;transform-origin:50% 92%}",
    "#musinho img{height:172px;width:auto;display:block;margin:0 auto;filter:drop-shadow(0 6px 8px rgba(0,0,0,.45))}",
    "@keyframes mus-bounce{0%,100%{transform:translateY(0) rotate(-1.5deg)}50%{transform:translateY(-6px) rotate(1.5deg)}}",
    "#musinho.walking{animation:mus-lean .5s ease-in-out infinite}",
    "@keyframes mus-lean{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}",
    "#musinho.dancing{animation:mus-dance .45s ease-in-out infinite}",
    "@keyframes mus-dance{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-12px) rotate(4deg)}}",
    "#musinho-tip{background:#111;color:#fff;border:2px solid #ffd400;border-radius:12px;padding:6px 10px;font-size:13px;max-width:240px;margin:0 auto 6px;box-shadow:0 4px 14px rgba(0,0,0,.35)}",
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
  var oldWrap = document.getElementById("musinho-wrap");
  if (oldWrap) oldWrap.remove();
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
  tip.style.transition = "opacity .25s ease";
  setInterval(function () {
    ti = (ti + 1) % tips.length;
    tip.style.opacity = "0";
    setTimeout(function () { tip.textContent = tips[ti]; tip.style.opacity = "1"; }, 260);
  }, 6000);

  var mus = wrap.querySelector("#musinho"), img = wrap.querySelector("#musinho-img"), panel = wrap.querySelector("#musinho-panel");
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var mode = "idle"; // idle | walk | wave | dance | sit
  var seqTimer = null, stateTimer = null, blinkTimer = null;
  function setFrame(src) { if (img.getAttribute("src") !== src) img.src = src; }
  function playSeq(frames, ms, done) {
    var i = 0; setFrame(frames[0]);
    seqTimer = setInterval(function () {
      i++;
      if (i >= frames.length) { clearInterval(seqTimer); seqTimer = null; if (done) done(); return; }
      setFrame(frames[i]);
    }, ms);
  }
  function stopSeq() { if (seqTimer) { clearInterval(seqTimer); seqTimer = null; } mus.classList.remove("walking"); mus.classList.remove("dancing"); }
  function startBlink() {
    stopBlink();
    blinkTimer = setInterval(function () {
      if (mode !== "idle" || document.hidden) return;
      setFrame(FRAMES.piscar);
      setTimeout(function () { if (mode === "idle") setFrame(FRAMES.parado); }, 180);
    }, 3400);
  }
  function stopBlink() { if (blinkTimer) { clearInterval(blinkTimer); blinkTimer = null; } }
  function idle() {
    mode = "idle"; stopSeq(); setFrame(FRAMES.parado);
    wrap.style.right = "14px";
    startBlink();
    schedule(8000 + Math.random() * 7000);
  }
  function wave() {
    mode = "wave"; stopSeq();
    playSeq([FRAMES.acenarBaixo, FRAMES.acenarAlto, FRAMES.acenarBaixo, FRAMES.acenarAlto, FRAMES.acenarBaixo, FRAMES.parado], 260, idle);
  }
  function dance() {
    mode = "dance"; stopSeq(); mus.classList.add("dancing");
    playSeq([FRAMES.dancarEsq, FRAMES.pular, FRAMES.dancarDir, FRAMES.pular, FRAMES.dancarEsq, FRAMES.pular, FRAMES.dancarDir, FRAMES.parado], 240, function () { mus.classList.remove("dancing"); idle(); });
  }
  function sit() {
    mode = "sit"; stopSeq(); setFrame(FRAMES.sentado);
    stateTimer = setTimeout(idle, 5000);
  }
  function stroll() {
    mode = "walk"; stopSeq(); mus.classList.add("walking");
    var i = 0;
    seqTimer = setInterval(function () { i = (i + 1) % FRAMES.andar.length; setFrame(FRAMES.andar[i]); }, 140);
    var maxRight = Math.max(14, window.innerWidth - 230);
    var atual = parseFloat(wrap.style.right) || 14;
    var destino = 14 + Math.random() * maxRight;
    img.style.transform = destino > atual ? "scaleX(-1)" : "scaleX(1)";
    wrap.style.right = destino + "px";
    stateTimer = setTimeout(function () { stopSeq(); img.style.transform = "scaleX(1)"; wave(); }, 4200);
  }
  function schedule(ms) {
    if (stateTimer) clearTimeout(stateTimer);
    if (reduced) return;
    stateTimer = setTimeout(function () {
      if (document.hidden || panel.style.display === "block") { schedule(6000); return; }
      var r = Math.random();
      if (r < 0.55) stroll(); else if (r < 0.75) wave(); else if (r < 0.9) dance(); else sit();
    }, ms);
  }
  // Entrada: chega andando da direita e acena.
  if (!reduced) {
    wrap.style.transition = "none"; wrap.style.right = "-220px";
    requestAnimationFrame(function () {
      wrap.style.transition = "right 3.2s linear";
      mode = "walk"; mus.classList.add("walking");
      var ei = 0;
      seqTimer = setInterval(function () { ei = (ei + 1) % FRAMES.andar.length; setFrame(FRAMES.andar[ei]); }, 140);
      wrap.style.right = "14px";
      setTimeout(function () { stopSeq(); wrap.style.transition = "right 4s linear"; wave(); }, 3300);
    });
  } else { schedule(5000); }

  mus.addEventListener("click", function () {
    if (stateTimer) clearTimeout(stateTimer);
    stopSeq(); setFrame(FRAMES.acenarAlto);
    panel.style.display = panel.style.display === "block" ? "none" : "block";
    if (panel.style.display === "block") wrap.querySelector("#musinho-input").focus();
    else idle();
  });
  mus.addEventListener("mouseenter", function () {
    if (mode === "idle" && panel.style.display !== "block") setFrame(FRAMES.acenarAlto);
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
