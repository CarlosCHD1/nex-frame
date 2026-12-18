# Nex-Frame

Aplicação local para revisar vídeos gerados por IA: você pausa no ponto que te incomoda **ou marca um trecho A–B** (por exemplo, do segundo 7 ao 11), captura o frame, desenha em cima, escreve (ou dita) o que mudar, sobe referências — imagens, vídeo e **áudio de background** — e salva. No fim, exporta **uma única imagem PNG** com frame, anotações, texto, referências, timecode/trecho e o prompt dentro — para o Opus, o Gemini ou qualquer modelo de vídeo entender sem confusão de arquivos.

A mesma instalação tem o **Curador**: um quadro visual interativo que representa uma **pasta real** do computador. Você cura imagens, vídeos, músicas e documentos em nós ligados por fios, descreve o papel de cada um para a IA e exporta um prompt que manda o agente abrir a pasta e executar — com os arquivos, o mapa, o contexto e as instruções já lá dentro. Veja [Curador](#curador--o-quadro-que-é-uma-pasta).

O vídeo não sai do seu computador. O Nex-Frame roda no navegador, com um servidor local mínimo, e também abre no celular e no tablet pela mesma rede Wi-Fi.

O logotipo é o mesmo do Nexflow.

![Interface do Nex-Frame](preview.png)

---

## Instalar no PC

### Instalador (recomendado, Windows)

1. Baixe `Nex-Frame-Setup.zip` na página de **Releases** deste repositório.
2. Extraia e execute `Setup.exe`.
3. Ele instala para o seu usuário, cria o atalho **Nex-Frame**, importa as exportações antigas e pode ser desinstalado pelo Windows.
4. O app abre em `http://127.0.0.1:4317`.

A janela do instalador tem a opção de abrir o app ao concluir. Depois, use o atalho **Nex-Frame**: o servidor sobe em segundo plano e abre o navegador. Para encerrar, use **Parar Nex-Frame** no menu Iniciar (ou `stop.mjs`). O pacote leva uma cópia do Node.js; se o computador já tiver o Node em `C:\Program Files\nodejs`, ele é usado.

### Se o Windows avisar que o aplicativo não é reconhecido

O instalador é assinado com um certificado próprio (self-signed). Em outro computador o Windows SmartScreen pode avisar que o editor é desconhecido: clique em **Mais informações → Executar assim mesmo**. Para distribuir sem esse aviso seria necessário um certificado de CA de assinatura de código (OV/EV) ou Azure Trusted Signing.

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
3. **Escolher o modo** — *Frame* (um instante) ou *Trecho A–B* (um intervalo do vídeo).
4. **Capturar** (`C`) — no modo frame, o instante atual; no modo trecho, o **primeiro clique marca o A** e o **segundo fecha o B** (o app também guarda os quadros do início, meio e fim).
5. **Desenhar** o que está errado: caneta, seta, retângulo ou elipse. Escolha a cor na bolinha no canto do frame. `Ctrl+Z` desfaz.
6. **Escrever** o que mudar. O botão do microfone dita em português (veja abaixo).
7. **Marcar a intenção** — *Ajustar* (o padrão) ou *Manter* (aquele take que você gostou e a IA deve preservar).
8. **Subir referências** (opcional) — imagens do resultado desejado (até 6), um trecho de vídeo A–B e **áudios de background** (até 4 por ponto). Arraste, cole (`Ctrl+V`, imagens) ou escolha os arquivos.
9. **Salvar feedback** (`S` ou `Ctrl+Enter`). O vídeo volta a tocar sozinho.
10. Repita no próximo ponto. Cada feedback vira um cartão embaixo, na ordem do vídeo, e um marcador na barra de progresso.
11. **Exportar para IA** — monta uma única imagem e mostra a prévia, com **Baixar PNG** e **Copiar prompt**.

![Editor de frame com desenho, texto e referência](preview-editor.png)

Clicar em um cartão abre o frame ampliado. Os botões do cartão levam ao tempo exato, editam ou excluem o ponto.

### Trecho A–B (alterar um intervalo)

O modo **Trecho A–B** serve quando a correção não é um frame só, mas tudo o que acontece entre dois instantes (ex.: “do segundo 7 ao 11, troque o movimento de câmera e a trilha”). O fluxo é de **dois cliques**, como marcar o começo e o fim de um trecho:

1. No player, clique em **Trecho A–B**. A barra de A/B aparece vazia.
2. Clique em **Marcar início A** no ponto onde o trecho começa. O app marca o A e **continua tocando o vídeo**.
3. Deixe rodar até o fim do trecho e clique em **Fechar trecho em B**. O app marca o B, pausa e captura o trecho inteiro.
4. O app captura o frame atual e mais três quadros — início, meio e fim — para a IA entender o movimento.
5. Escreva ou dite o que mudar. O feedback vale para o intervalo inteiro; o frame anotado continua sendo um retrato do ponto.
6. Salve. O cartão mostra **TRECHO 00:07–00:11**, uma faixa laranja no tempo e a tira com os três quadros. O botão de play toca só o trecho.

Se você já sabe os tempos, digite **A** e **B** nos campos e clique em **Capturar trecho A–B** — nesse caso é um clique só. **Usar atual** marca o tempo do player em A ou B, e **Limpar seleção** recomeça. Se o vídeo chegar ao fim com o A marcado, o B fecha sozinho no fim.

Tudo o que já existia continua igual: desenho, intenção, referências, vídeo A–B, trilha, atalhos e exportação. Um ponto por frame e um ponto por trecho convivem no mesmo projeto.

---

## IA, Brief e trilha

### Publicar para IA

1. Abra o vídeo, marque os pontos e, se quiser, adicione a trilha.
2. Clique em **IA** → **Publicar para IA**.
3. O Nex-Frame grava um **Brief** único em `bridge/<projeto>/brief.json`: vídeo (com SHA-256), timecodes **ou trechos A–B**, observações, frames anotados, quadros dos trechos, referências (imagens, vídeos e áudios de background), trilha e prompt.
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

O app guarda só o trecho (poucos segundos), não o vídeo inteiro. Cada ponto pode ter **imagens de referência** (até 6), **um trecho de vídeo** e **áudios de background** (até 4).

O MCP expõe `nexframe_get_reference_video` com `path`, `url`, `sha256`, `start`, `end`, `duration` e `note`. A IA deve copiar **os efeitos** (movimento de câmera, corte, transição, ritmo, cor, textura), nunca o conteúdo do vídeo de referência. O pacote exportado inclui o clipe em `referencias/videos/` e o prompt com o trecho.

### Áudio de referência (background)

Além das imagens e do vídeo A–B, cada ponto (frame **ou** trecho) aceita **áudio de referência**:

1. No painel do feedback, encontre **Áudio de referência · background**.
2. Clique em **Enviar** (ou arraste um MP3, WAV, M4A, OGG; até 4 por ponto e 30 MB por arquivo).
3. O cartão mostra nome, duração e um player. Escreva uma observação quando precisar (ex.: “só a batida, volume baixo, entra no corte”).
4. **Usar no trecho** / **Usar como trilha** coloca o áudio como trilha do ponto: no trecho A–B ele cobre o intervalo inteiro; no frame, começa no ponto. A trilha toca no player, entra no Brief e no render.
5. A referência em si (mesmo sem usar como trilha) vai para o pacote em `referencias/audios/` e para o Brief, para a IA usar como referência de clima/energia.

O app guarda o áudio no projeto do navegador e o copia no pacote ao publicar/exportar. Nada sai do computador.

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
│   └── trechos/                ← quadros A, M e B de cada trecho
└── referencias/
    ├── INDICE.md / INDICE.json ← índice de todas as referências
    ├── imagens/                ← cópias das imagens, com o nome original
    ├── audios/                 ← áudios de referência/background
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
- `nexframe_get_brief` — lê o Brief completo; cada ponto tem `kind` (`frame`/`range`), `start`/`end` quando é trecho, `frame`, `framePath`, `frameSha256` e `frameUrl`.
- `nexframe_get_frame` — devolve a imagem anotada de um ponto **junto com o caminho e o SHA-256 do frame**.
- `nexframe_get_range_frames` — devolve os quadros A, M e B de um ponto de trecho, com caminho, URL e SHA-256.
- `nexframe_get_audio_reference` — devolve os áudios de background do ponto: nome, caminho, URL, SHA-256, duração e observação.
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

A aba **Storyboard**, ao lado de **Frame**, transforma o vídeo em uma folha de cenas com roteiro, tempo e imagens. Funciona para **YouTube Shorts, vídeos longos, tutoriais, reviews, podcasts e vlogs**.

1. Escolha o vídeo. O app separa as **cenas reais**; a quantidade sugerida depende do tipo de vídeo e da duração, e pode ser mudada no campo **Cenas**.
2. Escolha o **tipo de vídeo**. Cada modelo define o formato e o contexto do roteiro. Ajuste **Formato** (9:16, 16:9 ou 1:1), **Direção** e **Estilo visual** (1–3 imagens opcionais) se quiser.
3. Clique em **Gerar roteiro** (com chave OpenAI) para receber abertura, descrição, CTA e o roteiro de cada cena: fala/narração, texto na tela e prompt visual. Sem chave, escreva cada cena à mão ou use o chat em **Mais opções**.
4. Revise ou edite as cenas. Clique em uma cena para trocar real, sketch e estilo, escrever o roteiro ou subir uma imagem.
5. Clique em **Gerar imagens**. A IA desenha os sketches e aplica o estilo quando houver referências. Em **Mais opções** ficam os sketches avulsos, a publicação para IA/MCP e o custo estimado.
6. **Baixar folha** exporta um PNG com as cenas, tempos, roteiro e texto na tela.

### Tipos de vídeo

| Tipo | Formato | Foco do roteiro |
|---|---|---|
| Shorts | 9:16 | Gancho nos primeiros segundos, uma ideia por cena e chamada final. |
| Vídeo longo | 16:9 | Abertura forte, seções claras e chamada no fim. |
| Tutorial | 16:9 | Passo a passo numerado, do problema ao resultado. |
| Review | 16:9 | Produto, pontos fortes, ressalvas e recomendação. |
| Podcast | 16:9 | Pergunta central, blocos de conversa e melhores falas. |
| Vlog | 16:9 | Linha do tempo do dia, momentos espontâneos e chamada. |

### Automático (chave OpenAI)

O modo automático roda no app e usa a **sua chave OpenAI**, guardada só neste PC em `settings.json` (fora do Git):

1. **Gerar roteiro** usa `gpt-4o-mini` para ler as cenas reais, a direção e o tipo de vídeo, e escrever o roteiro. Custa centavos.
2. **Gerar imagens** usa `gpt-image-2` para desenhar cada cena a lápis/P&B e, se houver imagens de estilo, reaplicar o estilo em cada sketch.

O app mostra a estimativa de imagens antes de gerar (sketch + estilo por cena). A chave pode ser trocada ou removida em **Storyboard → Configurar IA**.

### Chat/MCP (sem chave)

Sem chave, o app não gera imagem: quem gera é o chat.

- **Claude Code / Antigravity**: leem o Brief pelo MCP local, veem as cenas reais, escrevem o roteiro e adicionam as imagens nas cenas.
- **ChatGPT / Gemini**: dentro de cada cena, copie o pedido, anexe a imagem real + as referências de estilo, gere no chat e suba a imagem no app.

### Estilo e folha

- As imagens de estilo valem para todas as cenas; cada cena guarda **real**, **sketch** e **estilo**.
- A **folha** baixa um PNG com a grade das cenas, o tempo e o roteiro/texto na tela. A grade se adapta ao formato escolhido.

### MCP do Storyboard

No mesmo servidor MCP do editor:

- `storyboard_list_projects`, `storyboard_get_brief` (inclui o modelo, o formato e o roteiro por cena)
- `storyboard_set_plan` (script, onScreenText, visual, tempos, abertura/descrição/CTA), `storyboard_add_frame`, `storyboard_update_frame`
- `storyboard_get_frame` (imagem + caminho + SHA-256), `storyboard_get_style`
- `storyboard_auto_plan`, `storyboard_auto_sketches`, `storyboard_auto_style` (usam a chave configurada)
- `storyboard_cost`

### Limites

O app não gera imagem de graça: ou usa a sua chave OpenAI, ou o chat gera no modo MCP/manual. ChatGPT/Gemini locais não conectam no MCP local; Claude/Antigravity sim. Imagens geradas precisam de revisão e direitos de uso; o storyboard é pré-visualização, não o vídeo final.

---

## Curador — o quadro que é uma pasta

Use o **Curador** para dirigir uma edição, uma composição de vídeo, um criativo, um site ou um projeto livre. O quadro representa uma pasta local. A IA que executa o pedido precisa conseguir ler essa pasta.

### Da ideia à entrega

1. Crie um quadro ou abra uma pasta existente. Pelo ícone de pasta no topo, defina o tipo de projeto, o objetivo, o formato e as regras. Um quadro novo com nome repetido ganha outra pasta.
2. Arraste os arquivos, use o botão de upload ou abra **+** para puxar arquivos do disco ou importar uma pasta. As mídias são copiadas para o projeto. Cole texto, um endereço HTTP/HTTPS ou uma cor como `#BF7148`. Links externos ficam registrados como links.
3. Selecione um vídeo. O botão **Referência** alterna para **Bruto**. Use os controles para reproduzir e buscar. **Frame** extrai um PNG do instante visível. **Trecho** marca o início A. Avance e conclua em B para gerar um MP4 separado, com o áudio quando existir. Cada captura gera um cartão ligado à origem.
4. Dê dois cliques em uma área livre para escrever. Cada cartão tem portas laranja nos quatro lados (direita, esquerda, baixo e cima). Arraste uma porta até outro cartão ou até uma porta específica do destino para criar o fio. Clique na linha para mudar a relação, escolher por qual lado o fio sai e chega, inverter a seta ou detalhar o pedido. Soltar o fio no vazio abre o menu de cartões novos já ligados àquele lado.
5. Com um alvo selecionado, clique em **Skill** ou **Texto** para adicionar uma instrução ligada a ele. A lista de skills sugere nomes locais. A execução cabe à IA que receber o projeto. Use **+ → Entrega** para especificar o que ela deve produzir.
6. Use **Caneta** para desenhar e indicar áreas. Os traços iniciados num cartão acompanham o movimento e o redimensionamento. Para marcar instantes diferentes de um vídeo, capture cada frame e desenhe sobre ele. A borracha apaga traços inteiros.
7. Clique em **Ditar prompt** para gravar e depois em **Parar e transcrever**. O áudio fica no quadro e o texto aparece em um prompt editável. Cada cartão de texto também tem um microfone discreto no cabeçalho: clique para gravar e clique de novo para transcrever e acrescentar o texto direto naquele cartão, inclusive no tema. O botão **Transcrever** também funciona em áudios existentes. Para um vídeo, abra os detalhes. Revise a transcrição antes de exportar.
8. Selecione **Exportar** e confira o plano. **Copiar pedido para a IA** inclui o caminho e o pedido de execução. Há também opções para copiar apenas o caminho ou o prompt completo. Exporte de novo depois de alterar o quadro.

### Pedido para um frame ou trecho

Selecione a captura e clique em **Prompt**. Digite a instrução ou clique em **Ditar** e depois em **Parar**. A transcrição é acrescentada ao texto que você já escreveu. Você pode revisá-la no mesmo cartão.

Use **Imagem** e **Vídeo** para anexar referências e **Áudio** para indicar um som que deve entrar no projeto. Também dá para soltar vários arquivos no prompt ou colar uma imagem enquanto escreve. Cada mídia ganha um cartão ligado ao pedido. Remover a ligação desfaz a associação sem apagar o arquivo.

Para pedir duas alterações com referências diferentes, crie dois prompts na mesma captura. Na exportação, cada pedido tem seu próprio bloco no `PROMPT.md`. Em `mapa.json`, cada destino de `plan.targets` traz a origem e o tempo em `scope`, a captura em `captureFile` e os pedidos em `prompts`. Cada pedido separa mídias (`attachments`) de fontes da transcrição (`dictations`). O tempo de um frame capturado dentro de um trecho é convertido para o tempo do vídeo original quando a cadeia de capturas está no quadro.

### Navegação e edição

| Ação | Como fazer |
|---|---|
| Mover a vista | Arraste o fundo, use o botão do meio ou segure espaço e arraste. `H` ativa a mão e `V` volta à seleção. |
| Zoom | Use a roda sobre o ponto de interesse. A porcentagem volta a 100% e `F` enquadra tudo. |
| Mover e redimensionar | Arraste o cabeçalho ou o conteúdo do cartão. Use os cantos para redimensionar, com `Shift` para manter a proporção. |
| Seleção em lote | `Shift` com clique ou arrasto no fundo. Organize em linha ou coluna. `Ctrl+A` seleciona os cartões e `Ctrl+G` cria um tema. |
| Editar | `T` adiciona texto. Dois cliques no texto editam o conteúdo; dois cliques no título renomeiam o cartão. O ponto colorido no cabeçalho abre a paleta de cores do cartão. O microfone do cabeçalho dita direto naquele cartão. O ícone de informações abre papel, tema e instruções para a IA. |
| Ramificar | Arraste uma porta de qualquer lado do cartão até outro cartão, ou até uma porta do destino, para escolher por onde o fio sai e chega. Solte no vazio para oferecer cartões novos já ligados àquele lado. |
| Referências | Selecione qualquer cartão e clique em **Referência** na barra de opções. Escolha um arquivo do PC (copiado para a pasta do quadro) ou cole um link da web. A referência fica ligada ao cartão com a relação **referência** e é exportada no prompt como material de consulta. |
| Caneta e voz | `P` desenha, `E` apaga, `M` inicia ou termina um ditado. `Esc` volta à seleção. |
| Captura | `C` captura um frame. `A` inicia e `B` conclui o trecho. Com o vídeo selecionado, as setas ajustam cerca de 1/30 s e `Shift` com seta ajusta 1 s. |
| Salvar e corrigir | O salvamento é automático. `Ctrl+S` força a gravação, `Ctrl+Z` desfaz e `Ctrl+Shift+Z` refaz. O histórico é da sessão. |
| Duplicar e remover | `Ctrl+D` duplica um cartão. `Delete` retira a seleção do mapa e mantém os arquivos na pasta. A exclusão definitiva fica nos detalhes e exige confirmação. |

### O que a IA recebe

A pasta padrão é `Documents\Nex-Curador\Quadros\<nome>`. Abrir uma pasta existente preserva a posição dos arquivos que já estavam lá. O painel da pasta lista os arquivos disponíveis e permite acrescentá-los ao quadro.

```text
<nome>/
├── PROMPT.md             Pedido, destinos, instruções, tempos e entregas
├── mapa.json             IDs, arquivos, vínculos e dependências de cada destino
├── mapa.md               Inventário e mapa legível
├── CONTEXTO.md           Objetivo
├── INSTRUCOES.md         Regras do projeto
├── quadro.json           Estado editável, incluindo câmera e traços
├── referencias/
│   ├── videos/  imagens/  audios/  documentos/
│   └── trechos/          Capturas A–B
├── curadoria/
│   ├── quadro.png        Visão geral exportada pelo navegador
│   ├── desenhos/         Traços vetoriais e contornos em SVG
│   └── textos/           Ideias, prompts, skills, temas, entregas e mídias
└── saida/                Destino dos resultados da IA
```

Os arquivos da curadoria são gerados conforme o conteúdo do quadro. Se `curadoria/` já existir como pasta do usuário, a exportação usa `curadoria-nex-frame/`. Guarde seus próprios materiais fora das pastas de documentos gerados. Ao transferir o projeto para outro local, abra a pasta e exporte de novo para atualizar os caminhos.

### Recursos locais

- O Curador só atende em loopback. Arrasto e reprodução usam fluxo de dados para evitar carregar o vídeo inteiro em memória. A reprodução depende dos codecs do navegador. Para vídeo, prefira MP4 H.264 com áudio AAC.
- Os trechos usam `ffmpeg` e `ffprobe` do sistema. O ditado precisa de permissão do navegador para o microfone. A transcrição usa o FFmpeg e o Python do ambiente local `%USERPROFILE%\.venvs\whisper\Scripts\python.exe` ou `NEX_WHISPER_PYTHON`, com `faster-whisper` e um modelo já disponível (small, base ou medium). O app não baixa pesos nem envia áudio para serviços externos.
- O seletor de skills lê os nomes de pastas com `SKILL.md` em `.agents/skills` e `.codex/skills` do usuário. Também aceita nomes digitados. A máquina do agente precisa ter acesso às skills indicadas.
- As referências e os prompts continuam no computador. **Exportar** prepara a pasta. A edição ou a criação final acontece quando você entrega o pedido a uma IA com acesso aos arquivos.

---

## Atalhos

| Tecla | Ação |
| --- | --- |
| `Espaço` | Play / pause |
| `←` `→` | Um quadro (com `Shift`, um segundo) |
| `C` | Capturar frame ou marcar A/B (modo trecho: um toque em A, outro em B) |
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
- cada ponto com **timecode** (ou **trecho A–B**), **intenção** (Ajustar/Manter), o **frame com as suas marcações** e a **imagem de referência**;
- nos trechos, os quadros de **início, meio e fim** abaixo do frame anotado;
- o texto que você escreveu ou ditou e as observações dos áudios de referência;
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
- **Quadros do Curador**: pastas de verdade em `Documents\Nex-Curador\Quadros\` (ou onde você escolher). O projeto fica no `quadro.json` dentro da pasta; os arquivos, em `referencias/`. Backup = copiar a pasta.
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
- O **trecho A–B** não recorta o vídeo: o app guarda o frame anotado, o intervalo A/B e três quadros do trecho (início, meio, fim). O corte e a substituição são feitos pela IA/editor que recebe o Brief.
- O **áudio de referência** é gravado no projeto do navegador (IndexedDB) e copiado no pacote. Limite de 4 áudios por ponto e 30 MB por arquivo, para não estourar o espaço local.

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
├── curador-core.mjs      ← Curador: pasta, quadro.json, importação e prompt
├── curador-media.mjs     ← Trechos, transcrição e catálogo de skills locais
├── mcp-server.mjs        ← MCP stdio (Claude/Antigravity)
├── bridge/               ← projetos publicados (fora do git)
├── bridge/storyboards/   ← storyboards publicados (fora do git)
├── Quadros/              ← quadros do Curador (fora do git)
├── settings.json         ← chave OpenAI local (fora do git)
├── public/
│   ├── index.html
│   ├── styles.css
│   ├── app.js
│   ├── storyboard.js
│   ├── storyboard.css
│   ├── curador.js        ← canvas, nós, fios e inspetor
│   ├── curador.css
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
