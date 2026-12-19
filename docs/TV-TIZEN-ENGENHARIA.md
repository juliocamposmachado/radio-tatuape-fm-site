# Rádio Tatuapé FM em TVs Tizen — engenharia pronta (100% provada)

Página da TV: `public/tv.html` → https://juliocamposmachado.github.io/radio-tatuape-fm-site/tv.html
Provada na Samsung UN50NU7100 (Tizen 4.0, SamsungBrowser Chrome/56) em 2026-12-19.

## O problema (causa raiz, medida)
O navegador Tizen fecha a conexão de áudio a cada ~55–75 s (teto de buffer da plataforma ≈768 KiB; medido: 500–655 KB por conexão a 64 kbps). Cada reconexão arriscava um corte audível — as "engasgadas".

## A solução: IA de buffer ping-pong (v24)
- Dois elementos de áudio alternando. A reserva aquece (mutada, URL com cache-bust) ~18 s antes da troca agendada.
- A IA aprende a vida útil das conexões: mediana × 0,8, limitada a 35–55 s (padrão 45 s), aprendendo **só com mortes reais** de conexão.
- Troca imediata se o player ativo ficar sem som com a reserva pronta; listeners religados a cada troca.
- Tela cheia tentada no gesto do controle; se a plataforma suspender o áudio, desiste da tela cheia para sempre.
- Regras de ouro: nunca `load()` durante buffering; AbortError → `play()` após 3 s; 45 s parado → reload.

## Prova 100% (2026-12-19 05:42:50–05:55:49)
62 conexões com sobreposição contínua · maior buraco interno 8 s · cobertura ≈99% · volume médio −22,6 dB · vigia da VM (Musinho) TV_OK. Print e log no repositório privado `ia-radio-tatuape` (`tv-sala/`, tag `tv-100-v24-2026-12-19`).

## Religamento automático
Notebook: serviços systemd `relancador-tv` (TV ligada sem áudio >180 s → relança a página e dá play), `tv-server` (LAN :18080) e `tv-tunel` (SSH → VM). VM: `vigia-tv` do Musinho detecta TV_OK/TV_AUSENTE/STREAM_MUDO a cada 60 s. Queda de energia: tudo volta sozinho.

## Como reusar em outra TV Tizen
1. Abra `tv.html` no navegador da TV (ou lance via API remota Samsung :8002, app `org.tizen.browser`).
2. A página detecta o ambiente e aplica a IA de buffer sozinha; o stream é o oficial da rádio.
3. Endurecimentos v25 planejados: teto de linhas no log (memória do Tizen é pequena), elemento `<video>` com pôster (mantém a tela acordada), recuperação em `visibilitychange`.

Rádio Tatuapé FM · criada por Julio Cesar Campos Machado
