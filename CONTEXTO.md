# Treino — contexto do projeto

Leia isto antes de mexer no app. Escrito para continuar o trabalho numa conversa nova sem perder decisões.

## O que é

App pessoal de musculação e cardio, em português, num único `index.html` (HTML + CSS + JS puro, sem biblioteca). Publicado no GitHub Pages em `https://rubemcezar.github.io/Treino/` (T maiúsculo) e instalado como app no Android.

Arquivos do repositório: `index.html` (o app), `sw.js` (offline), `manifest.webmanifest`, três ícones, `LEIAME.md`, este arquivo e a pasta `testes/`. Só o `index.html` costuma mudar.

## Como trabalhamos

- **Rubem manda vários feedbacks seguidos.** Implementar e acumular; **só entregar versão nova quando ele pedir** ("pode gerar", "faça a versão", "pode subir").
- Perguntar gosto pessoal **antes** de construir quando houver decisão de produto real. Decisões já tomadas: executar direto, sem reabrir debate.
- "Gauntlet loop" = três rodadas de revisão: bugs → uso real → acabamento, sempre com testes. Ele pede isso com frequência.
- Respostas objetivas, em Markdown, em português.
- Palavras reservadas: **"Concluir"** é só do treino. Nunca "rotina" na interface. **Nomes (dez/2026, escolha do Rubem):** o programa (`S.programas`, ex.: PPL UP) aparece como **"treino"**; cada item dele (`S.routines`, ex.: Push A) aparece como **"dia"** ("Dias do treino", "Novo dia", "Editar dia"); o treino feito (`S.sessions`) continua "treino" (Histórico, Concluir, Descartar treino, treinos na semana). No código os nomes internos não mudaram.

## Modelo de dados

Tudo num objeto `S`, salvo como JSON na chave `treino:v1` (localStorage, com cópia espelho).

- `programas[]` — `{id, nome}`; `progAtivo` = id do programa mostrado (fica na raiz de `S`, não em `meta`, porque `marcarBackup` recria `meta`). Sempre existe ao menos um (`migrar` cria "Meus treinos").
- `routines[]` — treinos salvos: `{id, name, programa, items:[{exId, sets, reps, rest, padraoTipos:{A,P}}]}`. A ordem do array é a sequência (a etiqueta "Próximo" segue ela).
- `sessions[]` — treinos feitos, em ordem cronológica: `{id, routineId, programa, name, start, end, entries:[{exId, note, maquina, sets:[{w, r, done, tipo?}]}]}`. Aquecimento e preparatória são salvos com `tipo:"A"`/`"P"` (válidas não têm `tipo`) e servem só para sugerir carga — todo cálculo filtra por `valida()`.
- `cardio[]` — `{id, tipo, min, km, intensidade, nota, t}`.
- `medidas[]` — registros corporais `{id, t, valores:{peso, gordura, cintura, braco | braco_d, braco_e, ...}}`. Quais medidas aparecem e se braço/coxa/panturrilha são medidos dos dois lados fica em `meta.medidasCfg`.
- `active` — treino em andamento (mesma forma de sessão, com `sets[].tipo`, `sug`, `skipped`).
- `custom[]` — exercícios criados pelo usuário, `{id, name, muscle}`.
- `meta` — preferências: `tema`, `modo` (foco/lista), `aba`, `semResumo`, controle de backup.

A função `migrar()` roda em toda abertura e em toda restauração de backup; qualquer formato novo de dado precisa passar por ela.

## Regras de negócio que já custaram bug

- **Tipos de série:** `T` válida, `A` aquecimento, `P` preparatória. Só `T` conta em volume, recordes, índice, séries por grupo, histórico e sugestão. A/P são numeradas por letra; as válidas por 1, 2, 3 ignorando A/P.
- **Sugestão por tipo:** cada linha sugere a partir da última série do **mesmo tipo** (aquecimento do aquecimento, válida da válida), via `recalcularSugestoes()`. Trocar tipo ou máquina recalcula.
- **Memória de tipos** (`padraoTipos`): o treino lembra só quantos **A e P** fazer. A quantidade de **válidas vem do editor** — nunca aprender isso do que foi feito, senão o planejado encolhe. Só aprende **ao salvar** o treino (não num "Concluir" recusado) e **ignora exercício sem série marcada** (pulado ou não feito), senão um dia pulado apaga a memória.
- **Botões − e + são pedido explícito:** no treino em andamento, tirar uma série **válida** com o − baixa `items[].sets` do treino salvo e adicionar com o **+** sobe (`ajustarPlanoSeries`), com aviso "Próximos treinos: N séries válidas"; mínimo 1, máximo 20. Linha criada com + e depois trocada para A/P devolve o plano ao valor de antes (`planoBase`, `reajustarPlanoAposTipo`), porque é assim que se cria aquecimento. Tirar linha A/P não mexe; trocar tipo sem ter usado + não mexe; treino livre e exercício que não está no treino não mudam nada. Não confundir com a regra acima: série **não marcada** continua sem encolher o plano — só o toque no − faz isso.
- **Programas (dez/2026, pedido do Rubem):** ex.: "PPL Upper Lower" e "PPL 2x". Cada programa tem seus treinos e **sua própria sequência** (`proximoTreino`, ↑/↓ e arrastar valem dentro do programa; `reordenarPrograma` mantém os "lugares" em `S.routines`). Histórico e "Feitos recentemente" **filtram** pelo programa ativo (treino livre, sem `programa`, aparece em todos); **Progresso, contadores e calendário juntam tudo**. Treino antigo/sem programa entra no programa ativo (nunca num arquivado). **Treinos irmãos (mesmo programa) não emprestam carga um ao outro** (`ehIrmao` em `ultimaExecucao`/`ultimosDoTipo`: o Push B não olha o Push A); na 1ª vez, treino de programa novo pode usar o histórico de outro programa. Só apaga programa sem treinos salvos **e sem histórico** e nunca o último ativo (com histórico, o caminho é arquivar). **Arquivar** (`programas[].arquivado`): some dos chips do Treino e do "Próximo", mas o Histórico ainda mostra o chip "nome · arquivado" (visão local `histProg`, não troca o programa do Treino), o Progresso segue contando tudo e o histórico do arquivado serve de referência de carga; **arquivado é só consulta** (sem "Repetir" no Histórico/calendário — decisão do Rubem; volta ao restaurar); restaurar em `⋯` → Arquivados; sempre sobra um programa ativo (`migrar` reativa se vier tudo arquivado). **Mover treino** entre programas ativos (botão no card aberto) leva as sessões dele junto (`se.programa`) e entra no fim da sequência do destino. Ao concluir, o Histórico abre no programa onde o treino entrou; Repetir de um treino salvo já apagado mantém o programa de origem (`S.active.programa`). O Rubem monta os treinos do PPL 2x pelo próprio app.
- **Comparação e sugestão:** mesmo treino primeiro; com **máquina** preenchida, só a mesma máquina. Sem máquina, comportamento antigo.
- **Máquina:** texto livre, lembrada por treino, comparação sem diferenciar maiúscula. **Trocar exercício** (`trocarExercicio`) recalcula máquina e sugestões para o exercício novo. No Progresso, só aparecem como filtro máquinas com série válida.
- **Descanso 0 = desligado**, e precisa sobreviver ao `migrar()` (não usar `||90` em número que pode ser 0).
- **Repetir treino** do histórico usa descanso e reps do treino salvo quando o exercício está nele.
- **Resumo do exercício** só oferece "Concluir treino" quando nada está pendente (exercício pulado não conta como pendente).
- **Índice de força** = Epley (`carga × (1 + reps/30)`), apresentado como número sem unidade, nunca como "1RM".
- **Medidas:** variação sem cor de bom/ruim (subir ou descer depende do objetivo); gordura varia em pontos percentuais ("p.p."). Um lado e dois lados são séries separadas.
- **Visual (nov/2026, escolhido pelo Rubem):** manter o azul atual, só refinado. Barra de baixo com ícone + nome. No início, **só o treino "Próximo" tem botão cheio** (ou o único treino); com treino em andamento, o card dele mostra **Continuar** (cheio) e nenhum Treinar fica cheio. **Histórico recolhido:** fechado mostra data, duração, séries, grupos e **Repetir**; exercícios e **Apagar treino** só ao abrir. Direções descartadas: lima esportivo e laranja.
- **Fim do treino esquecido aberto:** cada série marcada guarda `ts` (só no treino ativo, não vai para a sessão salva). Ao concluir, se passaram mais de 30 min da última série, `end` = hora dela (com aviso); senão `end` = agora. Treinos antigos já salvos não têm essa hora e não são corrigidos.
- **Ênfase** (Equilibrado / Superior / Inferior) muda a **divisão da semana**, não só exercícios. É escolhida na hora de criar, não salva em Configurações.

## Testes

Pasta `testes/`. Para rodar: `npm install jsdom` e depois `sh testes/rodar.sh`.

- 28 arquivos `test_*.js` (461 verificações) + `fuzz.js` (cliques aleatórios checando erro e integridade dos dados) + `escala.js` (desempenho com ~1,5 ano de histórico) + `telas.py` (screenshots reais via Playwright/Chromium, se disponível).
- Todo teste falha se o app escrever erro no console.
- Armadilhas conhecidas do harness: o app **recria o DOM** a cada `render()`, então nunca guarde referência de elemento entre ações; o `✓` **alterna**, então não marque de novo séries já feitas; `build()` zera o armazenamento, use `build(true)` para simular reabrir o app; o app grava com **350 ms de atraso**, então para ler `mem` force a gravação (`w.dispatchEvent(new w.Event("pagehide"))`) e, com vários cenários no mesmo arquivo, feche a janela (`w.close()`) ao fim de cada um — senão ela grava por cima do cenário seguinte.

## Lições de código

- Um bloco de 46 linhas ficou duplicado numa edição antiga (funções declaradas duas vezes; a segunda vence em silêncio). Checar duplicatas depois de edições grandes.
- `renderFloat()` apaga e redesenha todas as folhas abertas. Campos sem evento próprio (cardio, medidas, colar backup, nome do exercício) são guardados antes por `guardarRascunhos()`, e o cursor volta via `lembrarFoco()/restaurarFoco()`. O aviso (`toast`) mexe só nele mesmo (`desenharToast`). Campo novo numa folha sem evento `input` próprio precisa entrar em `guardarRascunhos()`.
- `migrar()` também higieniza backup malformado (sessão sem `entries`, série sem `sets`, medida sem `valores`): registro sem estrutura mínima sai, lista faltando vira vazia.
- CSS dos pontos do modo foco: os estados mudam `background-color`, nunca o atalho `background`, que reinicia o `background-clip` e pinta a faixa de toque inteira.
- Contadores na interface usam `pl(n, "singular", "plural")`. Seta de abrir/fechar é `chev(aberto)` (CSS), não ▲▼ — esses ficam só para variação de medida/carga.
- Cores: botão cheio usa `--btn` (no escuro é um azul mais fechado que `--blue`, senão o texto branco fica ilegível). Texto amarelo (letra A) usa `--amber-txt`. Barras fixas (descanso, em andamento, aviso) ficam em `calc(var(--nav-h) + var(--safe-b) + …)`, nunca em px fixo — a área de gestos do Android empurra a navegação.
- Existem **dois** lugares parecidos para cada exercício: o card da sessão (`cardExercicio`) e a folha do menu ⋯ (dentro de `renderFloat`). Campos do menu ⋯ vão na folha.
- O ambiente de execução do Claude pode reiniciar e apagar arquivos de trabalho; o que importa fica no repositório.

## Ideias em aberto

- Cronômetro em segundos para prancha/isometria (hoje só reps).
- Backup em formato de tabela para colar no Notion.
- Exercícios pulados poderiam aparecer marcados no histórico.

- Grupos musculares (dez/2026, escolha do Rubem): **Abdômen** = abdominais (supra, infra, oblíquos, elevações de perna/joelho, rodinha); **Core** = só prancha e isométricos (Prancha, Prancha lateral, Prancha com elevação, Hollow hold). Nomes duplicados que existiram por um dia (Abdominal infra no solo, Abdominal invertido → Abdominal infra; Elevação de pernas deitado → Elevação de pernas) são convertidos em `migrar()` via `ALIAS_EX`. O grupo é derivado da biblioteca (`exById().muscle`), então o histórico se reclassifica sozinho; exercícios criados pelo usuário mantêm o grupo que ele escolheu.

- Cardio: a aba tem **Semana | Mês**. Mês = total de minutos, sempre em minutos, nunca em horas (só minutos, sem km/meta, escolha do Rubem), nº de sessões, comparação com o mês anterior, gráfico dos últimos 6 meses (toque na barra abre o mês), barras por modalidade e a lista de registros do mês. Estado de tela `cardioVisao`/`cardioMes` não é salvo; nenhum campo novo nos dados. Cardio não aceita data no futuro (`max` no campo + aviso); `migrar()` normaliza cardio antigo (sem modalidade → "Outro", minutos → número). Rótulo de janeiro no gráfico leva o ano ("jan 26"). No mês em andamento, a comparação usa o mês anterior só até o mesmo dia ("… que em novembro até dia 14"); meses passados comparam o mês inteiro.
- Puxadas (dez/2026): "Puxada pegada neutra" virou **Puxada fechada** (`ALIAS_EX` converte `puxada_pegada_neutra` → `puxada_fechada` no histórico e nos treinos salvos). Novas: Puxada aberta na polia, atrás da nuca, unilateral na polia, articulada na máquina.

- Vídeos de execução (dez/2026, pedido do Rubem): **um vídeo por exercício**: o 1º da página de vídeos que ele mandou que toca fora do YouTube (16/12/2026: 12 dos 43 tinham a incorporação desativada pelo dono do canal e foram trocados pelo 2º ou 3º da lista; `test_video.js` lista os bloqueados e confere que nenhum está no app). Os dados ficam no código em `VIDEOS` (id do YouTube → título, canal, duração) e `VIDEOS_EX` (exercício → id), **nunca em `S`**; `videoDoExercicio()` aceita só chaves próprias dos objetos e acha também exercício criado pelo usuário pelo nome. Botão **▶ Vídeo** no cabeçalho do card (foco e lista) só quando há vídeo. Fora do treino há um **▶** curto (`botaoVideoCurto()`, 34×32, à direita e longe do nome) na busca de exercício (resultados e recentes), no dia aberto da aba Treino e no editor do dia: tocar no ▶ só abre a folha do vídeo, sem adicionar nem fechar a busca (que continua com o texto digitado); tocar no nome adiciona como antes. Em listas, exercício sem vídeo ganha um espaço do mesmo tamanho para a coluna não pular. A folha do vídeo fica em `#video`, desenhada por `desenharVideo()` **fora do `renderFloat()`**, para o player não recarregar a cada `render()`. Player `youtube-nocookie` embutido, link "Abrir no YouTube" e aviso quando estiver sem internet (eventos `online`/`offline`). Com o vídeo aberto, setas e deslizar não trocam de exercício e Esc fecha; o tempo de descanso aparece no topo da folha (`#restV`), atualizado no lugar. O `sw.js` não precisa mudar: o iframe é de outra origem. 17/12/2026: mais 53 exercícios ganharam vídeo (eram 55; Leg press 45° e Flexão diamante saíram na revisão porque o vídeo mostrava outro exercício) (quase todos da playlist “Execução correta” do Leandro Twin, todos com incorporação conferida pelo oEmbed); Ainda em 17/12/2026, a pedido do Rubem, mais 68 ganharam vídeo **em inglês** (curtos, exercício exato, incorporação conferida pelo oEmbed); ficaram sem vídeo só 15: os 9 de cardio, de propósito, e 6 de nome ambíguo. Tudo em `mapa-videos.md`. A folha do vídeo é alta (`.video-sheet`: até 96% da tela, player com até 64% da altura), porque a maioria dos vídeos é em pé; vídeo deitado fica com a largura toda e faixas pretas. Botão **Tela cheia** (`telaCheiaVideo()`) põe o player em tela cheia e libera o giro do celular (`screen.orientation.lock("any")`; o manifest trava em pé), e ao sair volta a travar. **Anúncios**: quem decide é o YouTube pelo canal do vídeo; o player embutido (nem o youtube-nocookie) não tem opção legítima para tirar, e o app não bloqueia. O vídeo **começa sozinho**: o iframe nasce no toque do ▶ com `autoplay=1&enablejsapi=1&origin=…`; `iniciarSozinho()` pede o estado ao player (postMessage para `https://www.youtube-nocookie.com`) e checa aos 3, 6 e 10 s: se o player respondeu, nunca chegou a tocar (estado 1) e não está carregando (3), manda `mute` + `playVideo` uma vez e mostra o aviso `#videoSom` (celular barrou o som). Só o estado 1 conta como "já tocou": carregando e depois barrado (3 → 2/-1) também ganha o plano sem som. O aviso some quando o player informa `muted:false` depois de ter confirmado `muted:true`. O ouvinte de `message` só aceita a origem do youtube-nocookie e a janela do iframe aberto. Testes: `testes/test_video.js`, `testes/test_video_fora.js` e `testes/test_video_auto.js`.
