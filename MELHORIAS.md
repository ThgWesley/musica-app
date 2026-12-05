# Música — o que foi melhorado

Versão melhorada a partir do `Musica-App_0_p04u.zip` original. Mesma estrutura
(sem build, sem framework), então é só substituir os arquivos e testar.

## Bugs corrigidos (os que quebravam de verdade)

1. **Biblioteca travava / `Store.get()` devolvia `null`** — `js/storage.js`
   `isSaved()`, `addHistory()` e a Biblioteca chamavam `.some()` / `.filter()`
   num valor nulo quando a chave não existia. Agora `get()` sempre devolve
   o fallback (array vazio) e `set()` não quebra se a quota estourar.
   Também passei a comparar `id + type` ao salvar, pra uma música e um álbum
   com o mesmo id não se confundirem.

2. **Vazamento de memória em `UI.L`** — `js/ui.js`
   Cada render empurrava um array novo em `L` e nunca limpava. Depois de
   navegar bastante eram centenas de listas guardadas. Agora cada tela chama
   `resetLists()` antes de renderizar. Clique também verifica se o item existe.

3. **Busca só funcionava ao sair do campo** — `js/ui.js`
   Era `onchange`. Agora é busca ao digitar, com debounce de 400 ms, mínimo
   de 2 letras, e proteção contra resposta antiga: se você digita "ana" e
   depois "anavitória", a resposta de "ana" que chegar atrasada é descartada.

4. **API travava até 36 s** — `js/api.js`
   Timeout de 9 s × 4 instâncias. Baixei pra 6 s por instância.
   `browse()` de álbum/artista também foi arrumado: id de canal pode vir
   como `/@nome`, e álbuns sem `relatedStreams` agora tentam `items`.

5. **Player parava no fim da fila sem avisar / erro silencioso** — `js/player.js`
   `A.play().catch(() => {})` engolia o erro. Agora mostra um aviso (toast),
   tenta a próxima faixa quando o áudio falha, e o fim da fila pausa
   de verdade em vez de ficar travado.

6. **`esc()` não escapava aspas simples** — `js/storage.js`

## Novidades

- **Aleatório (🔀) e Repetir (🔁 / 🔂)** no mini-player, com estado visual.
- **Tempo atual / total (0:00 / 3:24)** no mini-player.
- **Voltar: se já tocou mais de 3 s, volta pro início** (padrão Spotify/YouTube Music).
- **Fila volta ao reabrir o app** — a última música aparece no mini-player,
  pausada, sem tocar sozinha. Salva em `localStorage` (`queue`).
- **Pré-carregamento da próxima faixa** — troca de música sem espera.
- **Cache da URL de áudio** em memória — não busca 2x a mesma música.
- **Toast de aviso** (`#toast`) pra erros e pra ligar/desligar o aleatório.
- **Service Worker v2** — capas do YouTube (`ytimg`) agora ficam em cache
  (stale-while-revalidate); áudio e API continuam direto na rede.
  Subi o `CACHE_NAME` pra `musica-v2` pra quem já instalou a v1 atualizar.
- **Acessibilidade** — `aria-label` nos botões do player, foco visível,
  Enter/Espaço funciona em tile e linha, `maximum-scale=1.0, user-scalable=no`
  removido do viewport (bloqueava zoom de quem precisa).

## O que NÃO mudei de propósito

- Continua usando a API Piped, sem servidor próprio. Se uma instância cair,
  o fallback continua tentando as outras.
- Não coloquei download offline de música nem letras — isso exigiria outra
  API e mudaria o escopo. Se quiser, é o próximo passo.

## Como testar

1. Suba a pasta num servidor local, ex.: `python3 -m http.server` dentro dela
   (PWA/service worker não funciona abrindo o arquivo direto com `file://`).
2. Abra no celular, instale como app.
3. Teste: buscar digitando, abrir um álbum, tocar, apertar ⏮ com 5 s tocando,
   ligar o aleatório, fechar e reabrir o app.

## Próximos passos sugeridos (se quiser, eu faço)

- Tela de fila ("a seguir") tocando no mini-player.
- Volume / equalizador simples.
- Página do artista com "top músicas" em vez de só `relatedStreams`.
- Letras via API de letras (precisa escolher a fonte).

## v3 — Funções estilo Spotify + offline

- **Início com saudação** (Bom dia / Boa tarde / Boa noite), atalhos grandes
  com curtidas e tocadas recentemente, e prateleira "Tocadas recentemente".
- **Buscar por categorias**: Sertanejo, Funk, Pagode, Pop, Rock, MPB, Gospel,
  Eletrônica, Forró e Rap — tocar numa categoria busca por ela.
- **Biblioteca**: Músicas curtidas (♥), Downloads, suas playlists, e as abas
  de antes (Músicas / Álbuns / Artistas / Playlists / Histórico).
- **Criar playlists**: botão "＋ Criar playlist" na Biblioteca, ou o botão ＋
  em qualquer música. Dá pra tocar a playlist inteira, baixar tudo e excluir.
  Playlists ficam salvas no aparelho (LocalStorage, chave `playlists`).
- **Fila ("A seguir")**: toque no mini-player (na capa/título, não nos
  botões) pra ver a fila, tocar outra música dela e ajustar o **volume**.
- **Artista**: foto redonda, botão Seguir/Seguindo.
- **Salvar música offline**: botão ⬇ em cada faixa, ou "⬇ Baixar tudo" no
  álbum/playlist. O áudio vai pro IndexedDB (`musica-offline`) e toca sem
  internet — o player checa o download antes de pedir a URL online, e avisa
  se você estiver offline sem o download.
- **Limites honestos do offline**: o áudio vem da URL do Piped, que é
  assinada e pode expirar, e alguns servidores bloqueiam o download por
  CORS. Se uma música não baixar, o app avisa em vez de travar. No iOS o
  espaço pra download é bem menor que no Android.

O que o Spotify tem e aqui NÃO dá pra fazer sem servidor/conta própria:
letras sincronizadas, recomendações por algoritmo, modo colaborativo,
e podcasts — tudo isso precisaria de backend e catálogo próprio.

## v4 — Áudio consertado + player em tela cheia (04/12/2026)

**Causa do "Sem áudio disponível" (testada, não chutada):**
- Busca do Piped funciona, mas `/streams/` de TODAS as instâncias Piped
  testadas falha: kavin.rocks vazio, adminforge.de 410 Gone, leptons.xyz 502,
  e api.piped.private.coffee devolve
  `SignInConfirmNotBotException / LOGIN_REQUIRED: Sign in to confirm that
  you're not a bot` — o YouTube bloqueou o acesso anônimo dessas instâncias.
- Por isso NENHUMA faixa tocava, não era bug do player.
- Correção em `js/api.js`: o Piped tenta primeiro; se voltar vazio, o app
  busca o áudio no Invidious (`yt.chocolatemoo53.com/api/v1/videos/:id`,
  `adaptiveFormats` áudio/mp4). Testado: devolve áudio 131 kbps e o arquivo
  baixa de verdade (HTTP 206, audio/mp4).
- Instâncias mortas removidas da lista. Se o Invidious também cair um dia,
  é só trocar a URL em `Api.invidious` em `js/api.js`.
- Se uma URL expirar no meio da música, o player limpa o cache daquela
  faixa e pula pra próxima em vez de travar.

**Player refeito:**
- Mini-player limpo, estilo Spotify: só capa, título/artista, curtir e play
  (botão branco redondo). Sem mais 6 botões apertados e sem laranja.
  A barra de progresso é uma barrinha verde fina embaixo.
- **Tocar no mini-player abre o player em tela cheia**: capa grande,
  título, artista, curtir, baixar, barra de progresso com tempos,
  aleatório / anterior / play grande / próximo / repetir, volume e a
  fila ("A seguir") logo abaixo, com a música atual destacada em verde.
- Ícones em SVG, sem emoji laranja. Aleatório/repetir ligado fica verde.

## v5 — Áudio ainda falhava no celular + volume removido (05/12/2026)

- **Volume removido** do player em tela cheia, como pedido. O volume agora
  é o do próprio celular.
- **Por que ainda não tocava, mesmo com o Invidious:** no meu teste (curl)
  o áudio do Invidious baixa (206, audio/mp4). No WebView do Spck, o
  `<audio>` deu erro de mídia ao carregar o googlevideo — o toast da foto
  era o do `onerror`, não o de "sem URL". Ou seja: a URL existia, o
  navegador do preview não conseguiu tocar.
- **Correção:** o player agora tenta várias URLs em sequência antes de
  pular a música: offline > Piped mp4 > Invidious mp4 > Invidious opus.
  Se todas falharem no `<audio>`, usa o **player oficial do YouTube
  (embed, `js/player.js` `playViaYouTube`)** — esse é o caminho que o
  próprio YouTube libera, e deve tocar no WebView.
- **Diagnóstico:** embaixo do nome do artista, no player grande, aparece
  uma linha pequena com a fonte tentada e o código do erro
  (ex.: `Erro 2 na fonte Invidious audio/mp4`). Se ainda falhar, manda
  print dessa linha que eu sei exatamente onde travou.
- **Importante ao testar:** o service worker agora é `musica-v5`. Substitui
  TODOS os arquivos no Spck, fecha a prévia e abre de novo — se abrir a
  versão em cache, continua com o código antigo.

## v6 — Servidor yt-dlp (05/12/2026)
- Novo projeto `musica-servidor.zip`: `server.py` (FastAPI), `Dockerfile`,
  `render.yaml`, `README.md`. Testado localmente: busca "Resenha 011"
  voltou resultados e `/stream?id=wK_FNUF65Ns` devolveu WebM 206 com Range.
- O servidor proxya o áudio em vez de redirecionar: a URL do googlevideo
  é amarrada ao IP de quem resolveu, e era por isso que a URL direta
  falhava no celular.
- No app, `js/api.js` ganhou `server: ''` — colar a URL do servidor ali
  faz busca e áudio passarem por ele, com Piped/Invidious de reserva.

## v7 — App aponta pro servidor live + servidor tenta vários clientes (05/12/2026)
- `js/api.js`: `server: 'https://musica-servidor.onrender.com'`.
- Servidor: se o cliente padrão do yt-dlp levar 403 (IP do Render
  bloqueado), tenta android_vr, tv, ios, mweb, web_creator e android, e
  usa `python -m yt_dlp` em vez do binário `yt-dlp`.

## v8 — Não trava mais no servidor + não pula pra 2ª música (05/12/2026)
- Teste no site (05/12, 01h49): busca e capas funcionam, mas tocar a 1ª
  música travava em "Tentando: Servidor yt-dlp", 0:00/0:00, sem erro.
- Causa do travamento: o /stream do servidor demora/falha e o player
  esperava pra sempre, sem avançar pra outra fonte. Agora, se o áudio
  não carregar em 12s, ele desiste e tenta Piped/Invidious/YouTube.
  O servidor também falha mais rápido (20s por cliente, 3 clientes).
- Causa do pulo pra 2ª música: o áudio silencioso usado pra desbloquear
  o som terminava e disparava `onended`, avançando a faixa. Corrigido:
  `onended` ignora o áudio silencioso.
- Busca no servidor desiste em 8s e cai pro Piped, pra tela inicial não
  ficar em "Carregando…" quando o Render está dormindo.

## v9 — Começa a tocar na hora, não espera a lista de fontes (05/12/2026, madrugada)
- Reteste da v8 (02:01-02:08): faixa certa tocando (bug da 2ª música
  corrigido), mas ainda demorava ~2 min: uma música tocou via YouTube
  (0:21/2:38) só depois de esperar o servidor e 2 anúncios pré-roll.
- Causa: `play()` esperava `Api.audioUrls()` montar a lista completa
  (Piped 4 instâncias + Invidious, até ~40s) ANTES de pôr o áudio pra
  tocar; e o evento `onplay` cancelava o timer de 12s assim que o
  navegador começava a carregar (buffering), mesmo sem som nenhum.
- Correção: o servidor é tentado imediatamente (sem esperar a lista);
  Piped/Invidious chegam em segundo plano como reserva; o timer de 12s
  só é cancelado quando há `loadedmetadata` ou `currentTime > 0`
  (som de verdade). Troca de faixa zera o cronômetro (não herda 0:41).
- Limite que continua: o YouTube embed toca anúncios pré-roll antes
  da música; não há como tirar isso sem uma fonte de áudio direta.

## v10 — Timer de 6s + servidor falha rápido (05/12/2026, madrugada)
- Reteste da v9 (02:09-02:17): v9 no ar, faixa certa, mas "Sozinha no
  Quarto Escuro" não tocou e foi pulada; outra música tocou via YouTube
  depois de ~53s; a faixa seguinte tocou via Invidious mp4 (2:29).
- Teste direto: o áudio Invidious dessa música EXISTE e baixa (206,
  audio/mp4 131kbps) — o problema é o tempo: cada fonte travada custava
  12s, e o /stream do servidor nem responde (timeout sem bytes).
- Correção: timer de troca de fonte 12s -> 6s (fonte boa carrega em
  <2s); servidor tenta 1 cliente só, 12s, e falha rápido em vez de
  travar o player por 60s. O Piped continua morto pra áudio
  (LOGIN_REQUIRED), fica só como reserva.

## v11 — Não pula mais a música quando a fonte vem vazia + barra de progresso (05/12/2026, madrugada)
- Reteste da v10 (02:18-02:33): v10 no ar nos dois lados, músicas
  tocam via YouTube (uma com 2:45, outra 2:37), mas depois de anúncio
  pré-roll de ~2 min; e a 1ª tentativa de "Sozinha no Quarto Escuro"
  pulou pra faixa seguinte.
- Causa do pulo: um stream vazio/bloqueado pode disparar `ended` com
  0s tocados, e o player avançava a faixa. Agora `onended` só avança
  se a música tocou até o fim; se acabou com 0s, tenta outra fonte.
- Causa da barra congelada: `ontimeupdate` estava atribuído 2 vezes
  e o 2º apagava o 1º (que atualiza barra e tempo). Juntados num só.
- Nota: o teste no navegador da nuvem usa IP de datacenter (mesmo
  problema do Render). No celular do Thiago, com IP residencial, o
  Invidious direto tem chance bem maior de funcionar sem anúncio.

## v12 — YouTube falhar não pula mais a música (05/12/2026, madrugada)
- Reteste da v11 (02:33-02:39): v11 no ar, 2ª música tocou com
  progresso avançando (0:12 -> 0:37, total 2:38), mas "Sozinha no
  Quarto Escuro" ainda pulou pra faixa seguinte, travada no YouTube.
- Causa: o `onError` do player do YouTube chamava `step(1)` e
  abandonava a faixa (alguns vídeos o YouTube não deixa embutir).
  Agora, se o YouTube falhar, o player FICA na música, mostra
  "O YouTube não deixou tocar essa música aqui" e deixa o usuário
  escolher a próxima — não pula sozinho.
- Teste direto: o vídeo é normal e embutível pelo oEmbed; o bloqueio
  acontece só no player embutido, em alguns vídeos/IPs.
