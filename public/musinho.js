/* Musinho — DJ da Radio Tatuape FM, criada por Julio Cesar Campos Machado */
/* Modo icone (2026-12-18): avatar em correcao, sem animacao por enquanto */
(function () {
  var API = "https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/musinho/";
  var BASE = (document.currentScript && document.currentScript.src || "").replace(/musinho\.js.*$/, "");
  var ICON = BASE + "musinho-sprites/parado.png";
  var css = [
    "#musinho-wrap{position:fixed;right:14px;bottom:86px;z-index:9998;text-align:center;font-family:inherit}",
    "#musinho-icone{width:84px;height:84px;border-radius:50%;background:#111;border:3px solid #ffd400;cursor:pointer;overflow:hidden;box-shadow:0 6px 18px rgba(0,0,0,.45);margin:0 auto}",
    "#musinho-icone img{width:100%;height:100%;object-fit:cover;object-position:top center;display:block}",
    "#musinho-tip{background:#111;color:#fff;border:2px solid #ffd400;border-radius:12px;padding:6px 10px;font-size:13px;max-width:210px;margin:0 auto 6px;box-shadow:0 4px 14px rgba(0,0,0,.35)}",
    "#musinho-panel{display:none;width:300px;max-width:88vw;background:#141414;color:#f5f5f5;border:2px solid #ffd400;border-radius:16px;padding:12px;text-align:left;box-shadow:0 10px 30px rgba(0,0,0,.5);margin-top:8px}",
    "#musinho-panel h4{margin:0 0 6px;font-size:15px;color:#ffd400}",
    "#musinho-panel p{margin:0 0 8px;font-size:13px;color:#ddd}",
    "#musinho-log{height:170px;overflow-y:auto;background:#1e1e1e;border-radius:10px;padding:8px;font-size:13px;margin-bottom:8px}",
    "#musinho-row{display:flex;gap:6px}",
    "#musinho-input{flex:1;border-radius:8px;border:1px solid #444;background:#222;color:#fff;padding:8px}",
    "#musinho-send{background:#ffd400;color:#111;border:0;border-radius:8px;padding:8px 12px;font-weight:700;cursor:pointer}",
    ".mus-msg{margin:4px 0}.mus-msg b{color:#ffd400}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  var old = document.getElementById("musinho-wrap"); if (old) old.remove();
  var wrap = document.createElement("div"); wrap.id = "musinho-wrap";
  wrap.innerHTML =
    '<div id="musinho-tip">Oi! Eu sou o Musinho, DJ da Rádio Tatuapé FM 🎧</div>' +
    '<div id="musinho-icone" title="Falar com o Musinho"><img alt="Musinho, DJ da Rádio Tatuapé FM" src="' + ICON + '"></div>' +
    '<div id="musinho-panel"><h4>🎧 Musinho — DJ da Rádio Tatuapé FM</h4>' +
    '<p>Posso te contar a programação, ajudar com pedidos e tirar dúvidas da rádio.</p>' +
    '<div id="musinho-log"></div>' +
    '<div id="musinho-row"><input id="musinho-input" placeholder="Pergunta pro Musinho..."><button id="musinho-send">Enviar</button></div></div>';
  document.body.appendChild(wrap);
  var icone = wrap.querySelector("#musinho-icone"), panel = wrap.querySelector("#musinho-panel"),
      log = wrap.querySelector("#musinho-log"), input = wrap.querySelector("#musinho-input"),
      send = wrap.querySelector("#musinho-send"), tip = wrap.querySelector("#musinho-tip");
  var tips = ["Oi! Eu sou o Musinho, DJ da Rádio Tatuapé FM 🎧", "Clica em mim pra conversar!", "Quer pedir uma música? Fala comigo!", "O rock não morreu, ele mora aqui! 🤘", "Rádio Tatuapé FM, criada por Julio Cesar Campos Machado"];
  var ti = 0;
  tip.style.transition = "opacity .25s ease";
  setInterval(function () { ti = (ti + 1) % tips.length; tip.style.opacity = "0"; setTimeout(function () { tip.textContent = tips[ti]; tip.style.opacity = "1"; }, 260); }, 6000);
  icone.addEventListener("click", function () {
    panel.style.display = panel.style.display === "block" ? "none" : "block";
    if (panel.style.display === "block") input.focus();
  });
  function addMsg(quem, texto) {
    var d = document.createElement("div"); d.className = "mus-msg";
    var b = document.createElement("b"); b.textContent = quem + ": ";
    d.appendChild(b); d.appendChild(document.createTextNode(texto));
    log.appendChild(d); log.scrollTop = log.scrollHeight;
  }
  function enviar() {
    var m = input.value.trim(); if (!m) return;
    addMsg("Você", m); input.value = "";
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mensagem: m }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { addMsg("Musinho", j.resposta || "Tô aqui! 🎧"); })
      .catch(function () { addMsg("Musinho", "Deu uma falhadinha aqui, tenta de novo? 🎧"); });
  }
  send.addEventListener("click", enviar);
  input.addEventListener("keydown", function (e) { if (e.key === "Enter") enviar(); });
})();
