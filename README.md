# Rádio Tatuapé FM — site

Site oficial da **Rádio Tatuapé FM** (São Paulo/SP) — rock ao vivo, 24 horas.
"O rock não morreu, ele mora aqui!"

- **Stream oficial (servidor próprio):** https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/tatuape.mp3
- **Status ao vivo:** https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/status-json.xsl
- **Site atual (Bolt, oficial até a troca ser aprovada):** https://radiotatuapefm.bolt.host

## Como funciona

- React + Vite + Tailwind. Build automático no GitHub Actions a cada push em `main`,
  publicado no GitHub Pages.
- O player toca o stream do servidor próprio (Icecast + Funnel) e lê o "Tocando Agora"
  do `status-json.xsl` — sem depender de funções serverless.
- PWA: instalável como app (manifest + service worker; o service worker nunca cacheia
  o stream nem o status).
- Menu lateral de ícones no desktop (≥1024px); no celular, a navegação atual.

## Desenvolvimento

```bash
npm install
npm run dev     # desenvolvimento
npm run build   # gera dist/ (o Actions faz o deploy)
```

---

Site criado por Julio Cesar Campos Machado · Like Look Solutions — Soluções e Consultoria de TI, desde 1994 ·
juliocamposmachado@gmail.com · [LinkedIn](https://www.linkedin.com/in/juliocamposmachado) · WhatsApp +55 11 97060-3441
