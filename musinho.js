/* Musinho — atendente animado da Radio Tatuape FM (homenagem ao clipe do Windows) */
(function () {
  var API = "https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/musinho/";
  var css = document.createElement("style");
  css.textContent = [
    "#musinho-wrap{position:fixed;right:14px;bottom:96px;z-index:9999;font-family:system-ui,sans-serif}",
    "#musinho{width:96px;height:120px;cursor:pointer;animation:mus-bounce 1.6s ease-in-out infinite;transform-origin:50% 90%}",
    "@keyframes mus-bounce{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-12px) rotate(3deg)}}",
    "#musinho.spin{animation:mus-spin .8s ease-in-out}",
    "@keyframes mus-spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}",
    ".mus-eye{animation:mus-blink 3.4s infinite;transform-origin:center}",
    "@keyframes mus-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}",
    ".mus-arm{animation:mus-wave 1.2s ease-in-out infinite;transform-origin:68px 88px}",
    "@keyframes mus-wave{0%,100%{transform:rotate(0)}50%{transform:rotate(-28deg)}}",
    "#mus-bubble{position:absolute;right:86px;bottom:96px;width:230px;background:#fff;color:#111;border:3px solid #111;border-radius:16px;padding:10px 12px;font-size:14px;line-height:1.35;box-shadow:4px 4px 0 #111}",
    "#mus-bubble:after{content:'';position:absolute;right:-14px;bottom:18px;border:7px solid transparent;border-left-color:#111}",
    "#mus-chat{position:absolute;right:0;bottom:132px;width:300px;max-width:86vw;background:#111;color:#fff;border:3px solid #facc15;border-radius:18px;overflow:hidden;display:none;box-shadow:0 10px 30px rgba(0,0,0,.5)}",
    "#mus-head{background:#facc15;color:#111;padding:10px 12px;font-weight:800;font-size:15px}",
    "#mus-msgs{height:230px;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:8px;font-size:14px}",
    ".mus-m{max-width:85%;padding:8px 10px;border-radius:14px;line-height:1.35}",
    ".mus-bot{background:#262626;align-self:flex-start;border-bottom-left-radius:4px}",
    ".mus-user{background:#facc15;color:#111;align-self:flex-end;border-bottom-right-radius:4px}",
    "#mus-row{display:flex;border-top:2px solid #333}",
    "#mus-in{flex:1;background:#000;color:#fff;border:0;padding:11px;font-size:14px;outline:none}",
    "#mus-send{background:#facc15;color:#111;border:0;padding:0 16px;font-weight:800;cursor:pointer}",
    "#mus-ia{position:fixed;left:50%;transform:translateX(-50%);bottom:96px;z-index:9998;background:#111;color:#fff;border:3px solid #facc15;border-radius:999px;padding:8px 18px;font-size:13px;font-weight:700;text-align:center;max-width:92vw;box-shadow:0 6px 20px rgba(0,0,0,.45)}",
    "#mus-ia b{color:#facc15}"
  ].join("");
  document.head.appendChild(css);

  var svg = '<svg id="musinho" viewBox="0 0 100 125" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Musinho, sobrinho do tio Julio, atendente da radio">'
    + '<ellipse cx="50" cy="118" rx="24" ry="5" fill="rgba(0,0,0,.35)"/>'
    + '<path d="M34 84 q16 10 32 0 l4 26 q-20 8 -40 0 z" fill="#111" stroke="#facc15" stroke-width="2.5"/>'
    + '<text x="50" y="102" text-anchor="middle" font-size="10" font-weight="900" fill="#facc15">DJ</text>'
    + '<path class="mus-arm" d="M68 88 q16 -6 18 -20" fill="none" stroke="#facc15" stroke-width="6" stroke-linecap="round"/>'
    + '<path d="M32 88 q-12 2 -14 12" fill="none" stroke="#facc15" stroke-width="6" stroke-linecap="round"/>'
    + '<circle cx="50" cy="52" r="30" fill="#fff7d6" stroke="#111" stroke-width="3"/>'
    + '<path d="M22 46 a28 24 0 0 1 56 0" fill="none" stroke="#111" stroke-width="6" stroke-linecap="round"/>'
    + '<rect x="15" y="42" width="11" height="20" rx="5" fill="#facc15" stroke="#111" stroke-width="2.2"/>'
    + '<rect x="74" y="42" width="11" height="20" rx="5" fill="#facc15" stroke="#111" stroke-width="2.2"/>'
    + '<path d="M78 62 q-2 10 -12 12" fill="none" stroke="#111" stroke-width="2.4" stroke-linecap="round"/><circle cx="64" cy="74" r="3" fill="#111"/>'
    + '<g class="mus-eye"><circle cx="40" cy="52" r="5" fill="#111"/><circle cx="41.6" cy="50.4" r="1.7" fill="#fff"/></g>'
    + '<g class="mus-eye"><circle cx="60" cy="52" r="5" fill="#111"/><circle cx="61.6" cy="50.4" r="1.7" fill="#fff"/></g>'
    + '<circle cx="32" cy="62" r="4" fill="#fda4af" opacity=".8"/><circle cx="68" cy="62" r="4" fill="#fda4af" opacity=".8"/>'
    + '<path d="M42 64 q8 7 16 0" fill="none" stroke="#111" stroke-width="2.6" stroke-linecap="round"/>'
    + '<path d="M44 26 q6 -8 12 0" fill="none" stroke="#111" stroke-width="2.6" stroke-linecap="round"/>'
    + '<text x="50" y="124" text-anchor="middle" font-size="9.5" font-weight="900" fill="#facc15">MUSINHO</text></svg>';

  var wrap = document.createElement("div");
  wrap.id = "musinho-wrap";
  wrap.innerHTML = '<div id="mus-bubble">Oi! Eu sou o <b>Musinho</b> 🎧<br>DJ aprendiz da rádio. Clica em mim pra conversar!</div>'
    + '<div id="mus-chat"><div id="mus-head">🎧 Musinho — atendente da rádio</div><div id="mus-msgs"></div>'
    + '<div id="mus-row"><input id="mus-in" placeholder="Pergunta pra mim..." maxlength="300"><button id="mus-send">Enviar</button></div></div>'
    + svg;
  document.body.appendChild(wrap);

  var ia = document.createElement("div");
  ia.id = "mus-ia";
  ia.innerHTML = "🎧 Para seu melhor <b>prazer auditivo</b>, usamos <b>inteligência artificial</b> na calibração do som — Rádio Tatuapé FM, criada por <b>Julio Cesar Campos Machado</b>";
  document.body.appendChild(ia);
  setTimeout(function () { ia.style.display = "none"; }, 25000);

  var dicas = [
    "Sabia que uso IA pra calibrar o som da rádio? 🎧",
    "Quer pedir uma música? É na Jukebox! 🎸",
    "Rock Clássico às 14h, hein! 🤘",
    "O rock não morreu, ele mora aqui! 📻",
    "Clica em mim que eu te ajudo! 🎧"
  ];
  var bubble = document.getElementById("mus-bubble"), di = 0;
  setInterval(function () {
    if (document.getElementById("mus-chat").style.display === "block") return;
    di = (di + 1) % dicas.length;
    bubble.innerHTML = dicas[di];
  }, 9000);

  var chat = document.getElementById("mus-chat"), msgs = document.getElementById("mus-msgs");
  var mus = document.getElementById("musinho");
  function add(txt, cls) {
    var d = document.createElement("div");
    d.className = "mus-m " + cls;
    d.textContent = txt;
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
    return d;
  }
  mus.addEventListener("click", function () {
    mus.classList.remove("spin"); void mus.offsetWidth; mus.classList.add("spin");
    var open = chat.style.display === "block";
    chat.style.display = open ? "none" : "block";
    bubble.style.display = open ? "block" : "none";
    if (!open && !msgs.children.length) {
      add("Oi! Sou o Musinho 🎧 DJ aprendiz da Rádio Tatuapé FM, criada pelo tio Julio! Pergunta aí: programação, Jukebox, o que quiser!", "mus-bot");
    }
    if (!open) document.getElementById("mus-in").focus();
  });
  function send() {
    var inp = document.getElementById("mus-in");
    var m = inp.value.trim();
    if (!m) return;
    inp.value = "";
    add(m, "mus-user");
    var wait = add("Musinho está pensando... 🎧", "mus-bot");
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mensagem: m }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { wait.textContent = j.resposta || "Travei! Tenta de novo? 🎸"; })
      .catch(function () { wait.textContent = "Ops, perdi a conexão com meu cérebro! Tenta de novo daqui a pouco 🎸"; });
  }
  document.getElementById("mus-send").addEventListener("click", send);
  document.getElementById("mus-in").addEventListener("keydown", function (e) { if (e.key === "Enter") send(); });
})();
