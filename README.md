# Nex-Frame

Aplicação local para revisar vídeos gerados por IA: você pausa no ponto que te incomoda, captura o frame, desenha em cima, escreve (ou dita) o que mudar, sobe uma imagem de referência e salva. No fim, exporta **uma única imagem PNG** com frame, anotações, texto, referência, timecode e o prompt dentro — para o Opus, o Gemini ou qualquer modelo de vídeo entender sem confusão de arquivos.

O vídeo não sai do seu computador. O Nex-Frame roda no navegador, com um servidor local mínimo, e também abre no celular e no tablet pela mesma rede Wi-Fi.

O logotipo é o mesmo do Nexflow.

![Interface do Nex-Frame](preview.png)

---

## Instalar no PC

### Instalador (recomendado)

1. Baixe `Nex-Frame-Setup.zip` na página de **Releases** deste repositório (ou use a pasta `dist\Nex-Frame-Setup`).
2. Extraia e execute `Setup.exe`.
3. Ele instala para o seu usuário, cria o atalho **Nex-Frame**, importa as exportações antigas e pode ser desinstalado pelo Windows.
4. O app abre em `http://127.0.0.1:4317`.

A janela do instalador tem a opção de abrir o app ao concluir. Depois, use o atalho **Nex-Frame**; o atalho usa o **Node.js** (assinado) e o `start.mjs`, sem depender do `Nex-Frame.exe` antigo.

### Se o Windows Defender barrar

O launcher antigo (`Nex-Frame.exe`) foi **removido do pacote e da pasta do app**; o Windows não tem mais esse executável para barrar. O atalho **Nex-Frame** usa `node.exe` + `start.mjs` (Node assinado):

- o servidor sobe em segundo plano e abre o navegador;
- para encerrar, use **Parar Nex-Frame** no menu Iniciar (ou `stop.mjs`).

O `Setup.exe` e o `Desinstalar.exe` são assinados com o certificado local **Nexbrand**, confiado neste PC (Root/Trusted Publisher do usuário). A assinatura é **self-signed**: neste PC é válida, mas em outro PC o SmartScreen pode avisar. Para distribuir sem aviso, é necessário um certificado de **CA de assinatura de código** (OV/EV) ou Azure Trusted Signing.

O certificado local e a senha do PFX ficam em `Nex-Frame-App\_certificado`.

---

### Portátil

Extraia o mesmo pacote e rode `node start.mjs` na pasta extraída (ou `payload\start.mjs` com o Node). O `Nex-Frame.exe` portátil também existe, mas é o executável sem assinatura; prefira o atalho/Node para não ser barrado. A instalação atual desta máquina está em `Nex-Frame-App`.

### Direto do código

1. Tenha o **Node.js** instalado (versão 20 ou mais nova).
2. Clone o repositório e rode `node server.mjs`.
3. O navegador abre em `http://127.0.0.1:4317`.

> Se você abrir o `public/index.html` direto no navegador, a interface funciona, mas a imagem é baixada pelo navegador (sem gravar em `exports` nem abrir a pasta).

---

## Atualizações

Cada versão é publicada na página de **Releases** do GitHub. Baixe o novo `Nex-Frame-Setup.zip` e instale por cima: as exportações na pasta `exports` e o projeto salvo no navegador são preservados.

---

## No celular e no tablet

O app é servido pelo PC. Os aparelhos precisam estar na **mesma rede Wi-Fi**:

1. No PC, clique em **No celular** (no topo do app) ou leia o endereço na janela preta.
2. No celular/tablet, abra esse endereço no navegador, por exemplo `http://192.168.1.170:4317`.
3. Se o Windows perguntar, **permita o Node.js no firewall**. Sem isso o celular não conecta.
4. Para virar atalho, use “Adicionar à tela de início” no navegador do aparelho.

Cada aparelho abre o seu próprio vídeo; o projeto (feedbacks) fica salvo no navegador daquele aparelho. A imagem exportada é gerada no aparelho e salva na pasta `exports` do PC, além de ser baixada no aparelho.

**Microfone no celular/tablet:** o ditado do app só abre o microfone em HTTPS ou em `localhost`. Pela rede local em HTTP, use o **microfone do teclado** (Gboard no Android, ditado do iOS) dentro da caixa de texto — o app mostra esse aviso. No PC, o botão do microfone do app funciona normalmente.

> A rede local é aberta para quem estiver nela. Use em uma rede confiável (casa, escritório). O Nex-Frame não tem senha.

**Android e Play Store:** hoje o celular/tablet usa o app pela rede, no navegador, e pode ser adicionado à tela de início. Não existe APK nem publicação na Play Store: isso exige um app Android separado (Android Studio/SDK), assinatura e conta de desenvolvedor no Google Play. O app nativo fica para uma próxima fase.

---

## O fluxo

1. **Abrir vídeo** — arraste o arquivo ou clique em *Abrir vídeo*. MP4 (H.264), MOV e WebM funcionam no Chrome/Edge. MKV pode funcionar, depende do codec.
2. **Assistir e pausar** no segundo que te incomoda.
3. **Capturar frame** (`C`) — o frame exato vai para o painel da direita.
4. **Desenhar** o que está errado: caneta, seta, retângulo ou elipse. Escolha a cor na bolinha no canto do frame. `Ctrl+Z` desfaz.
5. **Escrever** o que mudar. O botão do microfone dita em português (veja abaixo).
6. **Marcar a intenção** — *Ajustar* (o padrão) ou *Manter* (aquele take que você gostou e a IA deve preservar).
7. **Subir uma imagem de referência** (opcional) — o resultado que você quer. Arraste, cole (`Ctrl+V`) ou escolha o arquivo. Até 6 por ponto.
8. **Salvar feedback** (`S` ou `Ctrl+Enter`). O vídeo volta a tocar sozinho.
9. Repita no próximo ponto. Cada feedback vira um cartão embaixo, na ordem do vídeo, e um marcador na barra de progresso.
10. **Exportar para IA** — monta uma única imagem e mostra a prévia, com **Baixar PNG** e **Copiar prompt**.

![Editor de frame com desenho, texto e referência](preview-editor.png)

Clicar em um cartão abre o frame ampliado. Os botões do cartão levam ao tempo exato, editam ou excluem o ponto.

---

## IA, Brief e trilha

### Publicar para IA

1. Abra o vídeo, marque os pontos e, se quiser, adicione a trilha.
2. Clique em **IA** → **Publicar para IA**.
3. O Nex-Frame grava um **Brief** único em `bridge/<projeto>/brief.json`: vídeo (com SHA-256), timecodes, observações, frames anotados, referências, trilha e prompt.
4. O SHA-256 identifica o vídeo exato. A IA nunca precisa adivinhar qual arquivo é.

O Brief é a folha da IA; o PNG continua sendo a folha para humano.

### Referência em vídeo (trecho A–B)

No painel do feedback, além da imagem de referência, existe **Vídeo de referência**:

1. Capture o frame, dite/escreva a observação e clique em **Escolher** no vídeo de referência.
2. Escolha um vídeo curto (até 200 MB). O app abre o preview.
3. Marque **A** e **B** pelos segundos (ou use **Usar atual** no ponto do player), com trecho de **0,5 a 30 s**.
4. Escreva **O que copiar deste trecho** (ex.: zoom lento, corte seco no beat, transição de luz, cor quente).
5. Clique em **Gerar trecho**. O servidor corta o trecho com ffmpeg e devolve **somente o clipe**; o vídeo original não fica armazenado.
6. Salve o feedback. O clipe entra no Brief, no MCP, no pacote exportado e no prompt.

O app guarda só o trecho (poucos segundos), não o vídeo inteiro. Cada ponto pode ter **uma imagem de referência** (até 6) e **um trecho de vídeo**.

O MCP expõe `nexframe_get_reference_video` com `path`, `url`, `sha256`, `start`, `end`, `duration` e `note`. A IA deve copiar **os efeitos** (movimento de câmera, corte, transição, ritmo, cor, textura), nunca o conteúdo do vídeo de referência. O pacote exportado inclui o clipe em `referencias/videos/` e o prompt com o trecho.

### Pacote final do projeto

Ao clicar em **Exportar para IA → Baixar pacote completo**, o app reúne tudo em uma pasta:

```
exports/<projeto>-briefing-<data>/
├── BRIEFING.md                 ← visão geral, caminhos e como a IA deve usar
├── PROMPT-PARA-IA.md           ← prompt principal
├── QUADRO.html                 ← quadro visual editável (abre no navegador)
├── QUADRO.md / quadro.json     ← o mesmo quadro em texto e em dados
├── feedback.json               ← pontos, referências e caminhos
├── feedback.md                 ← pontos em texto
├── FOLHA-FEEDBACK.png          ← folha única com o prompt impresso
├── frames/                     ← frame anotado de cada ponto
└── referencias/
    ├── INDICE.md / INDICE.json ← índice de todas as referências
    ├── imagens/                ← cópias das imagens, com o nome original
    └── videos/                 ← clipes A–B e vídeo de referência do projeto
```

### Quadro editável

`QUADRO.html` é um quadro visual do projeto que abre no navegador, **sem Figma ou Word**. Ele mostra todos os pontos, frames, comentários, imagens, vídeos A–B, vídeo de referência do projeto, prompt e folha.

- Os textos (título, resumo, comentários, observações dos vídeos e prompt) são **editáveis** na própria página.
- **Baixar quadro editado** salva um HTML com as alterações.
- **Baixar edições (JSON)** salva as alterações em `EDICOES-QUADRO.json`.
- **Imprimir / PDF** gera uma versão para revisão.
- `QUADRO.md` e `quadro.json` dão à IA a mesma informação em texto e dados.
- No app, o botão **Abrir quadro editável** abre o HTML direto no navegador.

Cada referência é copiada com o **nome original** (as imagens são convertidas para PNG; os vídeos A–B viram MP4; o vídeo de referência do projeto mantém a extensão). O botão **Abrir pasta do projeto** abre a pasta no Explorador.

O navegador não expõe o caminho original dos arquivos (Downloads, Documentos, Área de Trabalho). O app copia **o conteúdo que você selecionou** para essa pasta; os arquivos originais continuam onde estão. O vídeo principal do projeto não é copiado (pode ser grande); o `BRIEFING.md` traz nome, caminho no projeto e SHA-256.

### Conectar Claude / Antigravity (MCP)

1. Clique em **IA** → **Publicar para IA**.
2. Clique em **Copiar conexão MCP**.
3. Cole nas configurações de MCP do **Claude Desktop**, **Claude Code** ou **Antigravity** e reinicie o cliente.

O Nex-Frame copia a configuração pronta, com o caminho do Node e do `mcp-server.mjs`. O servidor MCP é local (stdio): não abre porta, não passa pela internet e só lê os projetos publicados em `bridge/`.

Ferramentas expostas:

- `nexframe_list_projects` — lista os projetos publicados.
- `nexframe_get_brief` — lê o Brief completo; cada ponto tem `frame`, `framePath`, `frameSha256` e `frameUrl`.
- `nexframe_get_frame` — devolve a imagem anotada de um ponto **junto com o caminho e o SHA-256 do frame**.
- `nexframe_get_video` — caminho, URL e SHA-256 do vídeo.
- `nexframe_get_reference_video` — caminho, URL, SHA-256 e trecho A–B do vídeo de referência de um ponto.
- `nexframe_save_edit_plan` — salva o plano de edição (EDL/JSON) da IA.
- `nexframe_render_audio` — renderiza a trilha sobre o vídeo e devolve o MP4.

**Sem adivinhar:** o agente chama `nexframe_get_frame` com o `pointId`; recebe a imagem e o hash. O Brief traz o `framePath` absoluto, o SHA-256 do frame e o SHA-256 do vídeo. O agente não precisa procurar arquivos pelo nome.

**O que a IA consegue fazer sozinha:** ler o Brief, ver os frames, propor o plano e salvar. O Nex-Frame renderiza a trilha (e o plano fica pronto para o editor/modelo). Edições visuais generativas precisam de um modelo de vídeo (Veo, Runway, Kling) ou de um editor; o Brief é o handoff.

### ChatGPT / nuvem

O ChatGPT só aceita conector remoto por HTTPS com OAuth. Isso exige um gateway na nuvem, contas e túnel; é a **fase 2** (Nex-Frame Cloud). Nesta primeira fase, a conexão é local, para Claude e Antigravity.

### Trilha (som)

1. Clique em **Som**.
2. Escolha a música.
3. No frame desejado, **Usar o tempo atual** no início; depois marque o fim.
4. Ajuste volume, fade in e fade out e clique em **Adicionar trecho**.
5. A faixa aparece na timeline e toca junto com o vídeo no trecho marcado.
6. O trecho entra no Brief e no prompt do PNG; a IA vê o tempo exato.

É possível marcar vários trechos. A música fica no navegador/projeto; o arquivo é enviado ao servidor quando você publica.

---

## Storyboard

A aba **Storyboard**, ao lado de **Frame**, monta a prévia social do vídeo antes da edição:

1. Escolha o vídeo. O app amostra **1 frame real a cada ~5 s**, cobrindo o vídeo inteiro (12 s → 3 quadros; 75 s → 15; máximo 30).
2. O agente analisa o contexto com o modelo multimodal e escreve o **roteiro**: gancho, fala/narração de cada 5 s, texto na tela, prompt visual, legenda e CTA.
3. Suba **1–3 imagens de estilo**.
4. Gere os **sketches** e o **estilo** — pelo modo automático (chave OpenAI) ou pelo chat/MCP.
5. Edite/regere cada quadro e baixe a **folha do storyboard** com o roteiro.

Formato padrão: **9:16**, para Reels, TikTok e Instagram.

### Automático (chave OpenAI)

O modo automático roda no app e usa a **sua chave OpenAI**, guardada só neste PC em `settings.json` (fora do Git):

1. Ao subir um vídeo novo, o app **chama o plano sozinho**: `gpt-4o-mini` lê os frames reais (~5 s) + a sua direção e escreve o roteiro social.
2. **Sketches**: `gpt-image-2` desenha cada quadro a lápis/P&B.
3. **Aplicar estilo**: o modelo refaz cada sketch com as suas imagens de estilo.

O plano custa centavos. As imagens custam por unidade: 3 quadros ≈ US$ 0,10; 12 ≈ US$ 0,38; 15 ≈ US$ 0,48 (sketch + estilo, low). O app mostra a estimativa, usa 4/8/15 conforme a duração e não regera o que você já aprovou. A chave pode ser trocada/removida em **Storyboard → Configurações**.

O pipeline foi validado com um mock da OpenAI (12 s → 3 quadros, roteiro, gancho, CTA, sketches e estilo); a chamada real depende da sua chave e dos modelos da sua conta.

### Chat/MCP (sem chave)

Sem chave, o app não gera imagem: quem gera é o chat.

- **Claude Code / Antigravity**: leem o Brief pelo MCP local, veem os frames reais, escrevem o roteiro de 5 em 5 s e adicionam as imagens nos quadros.
- **ChatGPT / Gemini**: copie o pedido de cada quadro, anexe o frame real + as referências de estilo, gere no chat e suba a imagem no app. O conector remoto automático do ChatGPT/Gemini fica para a fase de nuvem/túnel.

### Estilo e folha

- As imagens de estilo valem para todos os quadros; cada quadro guarda **real**, **sketch** e **styled**.
- A **folha** baixa um PNG com a grade dos quadros, o tempo e o roteiro/texto na tela, como um storyboard de produção social.

### MCP do Storyboard

No mesmo servidor MCP do editor:

- `storyboard_list_projects`, `storyboard_get_brief` (inclui hook/caption/cta e roteiro por quadro)
- `storyboard_set_plan` (script, onScreenText, visual, tempos e social), `storyboard_add_frame`, `storyboard_update_frame`
- `storyboard_get_frame` (imagem + caminho + SHA-256), `storyboard_get_style`
- `storyboard_auto_plan`, `storyboard_auto_sketches`, `storyboard_auto_style` (usam a chave configurada)
- `storyboard_cost`

### Limites

O app não gera imagem de graça: ou usa a sua chave OpenAI, ou o chat gera no modo MCP/manual. ChatGPT/Gemini locais não conectam no MCP local; Claude/Antigravity sim. A regra é **~1 quadro a cada 5 s** (o último take pode ser mais curto). Imagens geradas precisam de revisão e direitos de uso; o storyboard é pré-visualização, não o vídeo final.

---

## Atalhos

| Tecla | Ação |
| --- | --- |
| `Espaço` | Play / pause |
| `←` `→` | Um quadro (com `Shift`, um segundo) |
| `C` | Capturar frame |
| `S` | Salvar feedback |
| `Ctrl+Enter` | Salvar feedback (funciona digitando) |
| `M` | Ligar / desligar o ditado |
| `Ctrl+Z` | Desfazer o último traço |
| `P` `A` `R` `E` | Caneta, seta, retângulo, elipse |
| `Esc` | Fechar janela / ampliação |

---

## Microfone

O botão do microfone usa o **ditado do navegador** (Web Speech API), em português do Brasil. No PC:

- use Chrome ou Edge, em `http://127.0.0.1:4317`;
- permita o microfone quando o navegador perguntar;
- o reconhecimento de fala do Chrome usa a internet.

O texto é escrito na caixa conforme você fala. Se o ditado do navegador não estiver disponível, use o ditado do Windows: clique na caixa e aperte `Win + H`.

No celular/tablet em rede local (HTTP), use o microfone do teclado; o app mostra o aviso no painel.

> O vídeo e os frames ficam no seu computador/aparelho. Só o áudio do ditado é enviado ao serviço de fala do navegador.

---

## A imagem para a IA

Cada exportação gera **um PNG** em `exports/`, com o nome do vídeo e a data/hora:

```
exports/meu-video-feedback-20261126-1329.png
```

A imagem contém, em uma folha única:

- o nome do vídeo, a duração e a data;
- cada ponto com **timecode**, **intenção** (Ajustar/Manter), o **frame com as suas marcações** e a **imagem de referência**;
- o texto que você escreveu ou ditou;
- um rodapé com as regras para a IA;
- o **prompt completo impresso no rodapé da própria imagem** e também no metadado `Prompt` do PNG.

No app, a janela de exportação mostra a prévia e permite **Baixar PNG**, **Copiar prompt**, **Copiar prompt + caminho** e **Abrir pasta** (no PC).

![Janela de exportação com a imagem única](preview-export.png)

![Exemplo de imagem única gerada pelo Nex-Frame](preview-sheet.png)

### Chat ou agente: quem lê o quê

**Chat (ChatGPT, Claude, Gemini, etc.):** anexe o vídeo original e o PNG na conversa. O modelo vê a imagem e o prompt impresso nela. Se quiser reforçar, clique em **Copiar prompt** e cole junto. Não é preciso passar caminho: o chat não abre arquivos locais.

**Agente (Claude Code, Antigravity, etc.):** o agente lê arquivos. Use **Copiar prompt + caminho** ou, melhor, **IA → Publicar para IA** e conecte o MCP. O Brief traz o `framePath`, o `frameSha256` e o `video.sha256`; a ferramenta `nexframe_get_frame` devolve a imagem. Nada de procurar ou adivinhar.

**O vídeo:** o chat/modelo de vídeo recebe o arquivo anexado; o agente recebe o caminho e o hash pelo Brief. O prompt impresso pede explicitamente para não procurar arquivos no disco.

Se o modelo não ler os metadados, o conteúdo continua visível na folha: timecode, texto, referência, regras e o prompt completo.

### Pacote completo (opcional)

No rodapé da janela existe **Baixar pacote completo (.zip)**. Ele cria uma pasta em `exports/` com `feedback.json`, `feedback.md`, `PROMPT-PARA-IA.md`, os frames individuais e as referências. Serve para quem quiser os arquivos separados ou for integrar com outra ferramenta. Para o dia a dia, basta o PNG.

---

## Onde ficam as coisas

- **Vídeos**: você escolhe o arquivo; o Nex-Frame usa uma cópia temporária na memória do navegador. Nada é enviado a um servidor externo.
- **Projeto e feedbacks salvos**: ficam no armazenamento local do navegador (IndexedDB), vinculados ao nome e ao tamanho do vídeo. Ao abrir o mesmo vídeo de novo, o Nex-Frame retoma os feedbacks.
- **Exportações**: `framefix/exports/`. Os PNGs e, se você pedir, as pastas do pacote completo. Você pode apagar arquivos antigos sem afetar o projeto salvo.
- **Backup**: copie a pasta `exports` ou os PNGs. O armazenamento do navegador pode ser limpo ao apagar dados do site.

---

## Limites e cuidados

- O Nex-Frame **não edita o vídeo**. Ele organiza o feedback; a correção é feita pela IA que receber o vídeo e a imagem.
- O PC precisa estar ligado e com o servidor aberto para o celular/tablet acessar.
- A rede local fica acessível a quem estiver nela. Use em rede confiável. Em rede pública, feche o servidor ou use `HOST=127.0.0.1`.
- Vídeos muito longos (> 1 h) funcionam, mas o navegador carrega o arquivo inteiro na memória.
- Codecs fora do padrão (HEVC/H.265 em alguns casos, ProRes) podem não abrir no Chrome. Converta para MP4/H.264.
- No celular em HTTP, o microfone do app não abre; use o microfone do teclado.
- A pasta `exports` fica dentro da pasta `framefix`. Não mova o `Nex-Frame.cmd` para longe dela sem mover a pasta toda.
- O **Storyboard automático** usa a sua chave OpenAI e cobra por imagem gerada; a estimativa aparece no app. Sem chave, use o chat/MCP.
- **ChatGPT/Gemini locais** não conectam no MCP local; use **Claude/Antigravity** ou copie o pedido e suba a imagem. O conector remoto automático é a fase de nuvem.
- As imagens do storyboard são **pré-visualização**; revise e confirme os direitos antes de usar no vídeo final.
- A **referência em vídeo** é um trecho curto (até 30 s): o app armazena só o clipe, não o vídeo original. O modelo de vídeo precisa saber copiar os efeitos; o Nex-Frame entrega o caminho, o trecho e a observação.

---

## Estrutura do projeto

```
framefix/
├── Nex-Frame.cmd          ← abra este
├── server.mjs            ← servidor local (sem dependências)
├── start.mjs             ← atalho amigável ao Defender (Node)
├── stop.mjs              ← para o servidor
├── bridge-core.mjs       ← Brief, MCP e render
├── storyboard-core.mjs   ← Storyboard, MCP e OpenAI
├── mcp-server.mjs        ← MCP stdio (Claude/Antigravity)
├── bridge/               ← projetos publicados (fora do git)
├── bridge/storyboards/   ← storyboards publicados (fora do git)
├── settings.json         ← chave OpenAI local (fora do git)
├── public/
│   ├── index.html
│   ├── styles.css
│   ├── app.js
│   ├── storyboard.js
│   ├── storyboard.css
│   ├── manifest.webmanifest
│   ├── logo.png
│   ├── icon-64.png
│   ├── icon-192.png
│   └── icon-512.png
├── exports/              ← PNGs e pacotes gerados
├── installer/            ← fontes do launcher e do setup (C#)
├── dist/                 ← instalador e zip gerados (fora do git)
├── preview.png
├── preview-editor.png
├── preview-export.png
├── preview-sheet.png
└── README.md
```

Para testar sem abrir o navegador:

```
node server.mjs --no-open
```

Para usar outra porta:

```
set PORT=5000
node server.mjs
```

Para esconder o app da rede e deixar só neste PC:

```
set HOST=127.0.0.1
node server.mjs
```

---

## Problemas comuns

**A janela abre e fecha / “Node.js nao encontrado”.**
Instale o Node em https://nodejs.org e rode o `Nex-Frame.cmd` de novo.

**O navegador não abre sozinho.**
Use o endereço impresso na janela (`http://127.0.0.1:4317`). Se a porta estiver ocupada, o app escolhe a próxima.

**O celular não abre o endereço.**
Confirme que está na mesma Wi-Fi, que o servidor está aberto e que o Node.js foi permitido no firewall do Windows. O endereço pode mudar quando o PC troca de rede; veja na janela preta ou no botão **No celular**.

**O microfone não dita no PC.**
Verifique a permissão no cadeado da barra de endereço, use Chrome/Edge e confira a internet. O `Win + H` resolve no Windows.

**O microfone não dita no celular.**
Pela rede local em HTTP, use o microfone do teclado dentro da caixa de texto. O aviso aparece no painel.

**O download não começa.**
Use o link **Abrir a imagem em outra aba**, logo abaixo dos botões, ou abra o app em uma aba normal (não dentro de outra página).

**O “Abrir pasta” não abre.**
No PC, o servidor precisa estar rodando pela janela do `Nex-Frame.cmd`. Se falhar, use o botão de copiar o caminho e cole no Explorador.

**O vídeo não abre.**
Converta para MP4 com H.264 e AAC:
`ffmpeg -i entrada.mov -c:v libx264 -pix_fmt yuv420p -c:a aac saida.mp4`

**O frame capturado saiu preto.**
O vídeo ainda estava carregando aquele ponto. Pause, espere o frame aparecer e capture de novo.

**Perdi os feedbacks.**
Eles ficam no armazenamento do navegador daquele aparelho. Limpar os dados do site ou usar outra janela anônima apaga o projeto. Exporte a imagem antes de limpar.
