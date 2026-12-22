# Contrato relógio ⇄ casca ⇄ página

```
Relógio (Wear OS) ──Data Layer──► Casca (Android, WebView) ──ponte JS──► index.html
                  ◄──Data Layer──                          ◄──ponte JS──
```

## 1. Data Layer (relógio ⇄ casca)
Os dois apps precisam do **mesmo applicationId** (`appId` em `gradle.properties`) e da **mesma assinatura** (`keystore/treino.jks`).

### Relógio → casca: série feita
- Path: `/treino/serie/<uuid>`
- DataMap: `uuid` (String), `exercicioId` (String = `exId` do site), `exercicio` (String), `cargaKg` (Double), `reps` (Int), `timestamp` (Long, epoch ms)
- A casca grava na fila persistente (SharedPreferences) e **apaga o DataItem** em seguida.

### Relógio → casca: cardio terminado
- Path: `/treino/cardio/<uuid>`
- DataMap: `uuid`, `tipo` (String, nome da modalidade do site: "Esteira", "Elíptico"...), `min` (Int, ≥ 1), `timestamp` (Long, **início** da sessão, epoch ms), `fcMedia`, `fcMax`, `fcMin` (Int, bpm; 0 = sem leitura)
- Sessões com menos de 30 s não são enviadas. A casca guarda numa fila própria (vale 14 dias) e apaga o DataItem.

### Casca → relógio: treino em andamento
- Path: `/treino/exercicios`
- DataMap: `ativo` (Boolean), `treino` (String, nome do treino), `lista` (ArrayList\<DataMap\>)
- Cada item: `id` (String), `nome` (String), `descansoSeg` (Int, 0 = padrão do relógio), `feitas` (Int), `total` (Int, séries de trabalho), `sugCarga` (Double) e `sugReps` (Int): a sugestão do site para a **próxima série em aberto** (`sugReps` 0 = sem sugestão). O relógio parte desses valores.
- Reenviado pela página a cada mudança (a página só envia se o conteúdo mudou).

## 2. Ponte JS (casca ⇄ página)
`window.TreinoPonte` (WebMessageListener, **só** para `https://rubemcezar.github.io`, só frame principal; iframes como o do YouTube não a enxergam). Mensagens são JSON em string.

| Sentido | Mensagem | Quando |
|---|---|---|
| página → casca | `{t:"pronto"}` | ao carregar e ao voltar a ficar visível; casca responde com `series` |
| página → casca | `{t:"confirmar", uuids:[...]}` | séries aplicadas (ou já vistas) |
| página → casca | `{t:"exercicios", ativo, treino, lista}` | a cada `flush()` que mude o treino |
| página → casca | `{t:"tema", cor:"#rrggbb"}` | ao iniciar e quando o tema muda; a casca pinta as faixas das barras do sistema |
| casca → página | `{t:"series", itens:[{uuid,exId,exercicio,cargaKg,reps,timestamp}]}` | em `pronto`, ao chegar série nova, ao retomar o app |
| casca → página | `{t:"cardios", itens:[{uuid,tipo,min,timestamp,fcMedia,fcMax,fcMin}]}` | idem (só se houver cardio na fila) |
| página → casca | `{t:"aguaHoje", dia:"AAAA-MM-DD", ml, meta, garrafas:[{nome,ml}]}` | quando muda e quando a página volta para a frente; alimenta o widget de água |
| casca → página | `{t:"agua", itens:[{uuid,ml,timestamp}]}` | em `pronto` e a cada toque no widget (só se houver água na fila) |
| casca → página | `{t:"fc", itens:[{timestamp,bpm}]}` | leituras de frequência cardíaca do relógio, **só com a página aberta** (sem fila, sem uuid, sem confirmação) |

`confirmar` vale para séries, cardios e água (uuids únicos entre as filas).

**Frequência cardíaca (`/treino/fc`, relógio → casca, MessageClient).** Corpo = JSON `[{"timestamp":ms,"bpm":n}]`. O relógio manda em lote a cada ~15 s, a no máx. 1 leitura/s, só com treino em andamento e o app na tela, e não durante uma sessão de cardio. A casca descarta o que estiver fora de 30–230 bpm e repassa à página; com a página fechada, descarta.

**Água (widget).** Cada toque num botão gera um item `{uuid, ml (1–5000), timestamp}` na fila persistente (7 dias) e é entregue à página (que soma no dia do `timestamp` e confirma). O total mostrado = `aguaHoje.ml` (se `dia` for hoje; senão 0) + itens ainda na fila de hoje. Botões = `aguaHoje.garrafas` (padrão antes da primeira mensagem: 200, 300, 500, 750 e 1000 ml). O toque nos botões chega ao receiver do widget com uma senha por instalação.

Regras da página (`ponteAplicar`):
- Preenche a **próxima série de trabalho em aberto** do exercício (cria uma se todas estiverem feitas, máx. 20), com `w`/`r` no formato do site (`"62,5"`), marca ✓ com `ts` = hora da série no relógio.
- **Não** inicia o descanso do site (quem conta e vibra é o relógio).
- Sem treino em andamento, exercício fora do treino ou série anterior ao início do treino (folga de 2 min): **não confirma** → continua na fila da casca (descartada após 24 h).
- Deduplicação por `uuid` em `S.meta.serieRelogio` (últimos 300).

Cardio do relógio (`ponteAplicarCardio`): vira um registro em `S.cardio` (`{id,tipo,min,km:0,intensidade:"",nota:"",t:<início>, fcMedia, fcMax}`), com ou sem treino aberto. Dedupe por `uuid` em `S.meta.cardioRelogio` (últimos 100). `fcMedia`/`fcMax` aparecem na lista de cardio ("♥ 131 (máx 158) bpm") e sobrevivem à edição do registro.

Download de backup: o WebView não baixa `blob:`; a casca injeta JS que lê o blob e o devolve por `{t:"arquivo"}`; salva em Downloads.
