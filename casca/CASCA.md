# Contrato da ponte: página ↔ casca Android

A página (`index.html`) roda dentro da casca (WebView do app Treino). As duas conversam pelo objeto
`window.TreinoPonte`, que a casca injeta. A página só usa a ponte quando esse objeto existe e tem
`postMessage`. No Chrome/PWA ele não existe e nada disto acontece.

- **Página → casca:** `TreinoPonte.postMessage(json)`.
- **Casca → página:** a casca entrega `{data: json}` ao `TreinoPonte.onmessage` que a página registra.

Toda mensagem é um objeto JSON com o campo `t` (tipo).

## Página → casca

| `t` | Campos | Quando |
|---|---|---|
| `pronto` | — | A página carregou ou voltou para a frente. A casca pode reenviar a fila pendente. |
| `confirmar` | `uuids: string[]` | Itens recebidos e tratados. A casca **remove da fila** só esses uuids. Vale para `series`, `cardios` e `agua`. |
| `exercicios` | `ativo, treino, lista:[{id,nome,descansoSeg,feitas,total,sugCarga,sugReps}]` | Lista do treino em andamento, para o relógio. `sugCarga`/`sugReps` = 0 significa sem sugestão. Só é reenviada quando muda. |
| `tema` | `cor` (ex. `"#181C22"`) | Cor de fundo atual. A casca pinta a status bar e a barra de navegação com ela e escolhe ícones claros ou escuros pelo contraste. |
| `aguaHoje` | `dia:"AAAA-MM-DD", ml, meta, garrafas:[{nome,ml}]` | Total de água de **hoje** e os botões configurados, para o widget. Enviada quando muda e quando a página volta para a frente. |
| `livresSemana` | `semana:"AAAA-MM-DD", n, limite` | Refeições livres da semana (`semana` = a segunda-feira), para o widget. `limite` 0 = sem limite. Enviada quando muda e quando a página volta para a frente. |

## Casca → página

| `t` | Itens | A página faz |
|---|---|---|
| `series` | `{uuid, exId, exercicio, cargaKg, reps, timestamp}` | Preenche a próxima série de trabalho do exercício e marca ✓. Sem treino em andamento, ou exercício fora do treino: **não confirma** (o item fica na fila). |
| `cardios` | `{uuid, tipo, min, timestamp, fcMedia, fcMax, fcMin}` | Registra o cardio. FC fora de 30–230 é descartada. |
| `fc` | `{timestamp, bpm}` (sem uuid) | Guarda a leitura no treino em andamento. **Não há confirmação.** |
| `agua` | `{uuid, ml, timestamp}` | Soma a água no dia do `timestamp`. Item inválido também é confirmado, para sair da fila. |
| `abrir` | `tela:"refeicaoLivre"` (sem `itens`) | Abre a aba Dieta com o formulário de nova refeição já marcado como livre. |

`timestamp` é sempre em **milissegundos** desde 1970 (`System.currentTimeMillis()`).

## Regras para a casca

**Fila com confirmação (`series`, `cardios`, `agua`)**
- Guarde cada item com um `uuid` único e reenvie até chegar o `confirmar` com ele. Reenviar é seguro: a página ignora uuid repetido, mesmo depois de fechar e abrir o app.
- Reenvie a fila quando a página mandar `pronto`.
- Os uuids de série, cardio e água vêm todos no mesmo `confirmar`, então use uuids únicos entre as filas.

**Frequência cardíaca (`fc`)**
- Mande apenas enquanto há treino em andamento. A página ignora leituras sem treino, de mais de 2 min antes do início, no futuro ou fora de 30–230 bpm.
- Mande em lotes, a cada ~10–20 s. Pode mandar a 1 leitura por segundo: a página guarda a primeira de cada 5 s.
- Não precisa de fila: uma leitura perdida não faz falta.

**Widget de água**
- Cada toque em um botão gera um item `agua` com `uuid` novo, entra na fila e é enviado quando a página estiver aberta.
- Mostre o total de `aguaHoje`. Se o `dia` for diferente de hoje, mostre 0. Some localmente os itens ainda na fila, para o número mudar na hora do toque.
- Os botões do widget vêm de `aguaHoje.garrafas`. Antes da primeira mensagem, use os padrões da página (200, 300, 500, 750 e 1000 ml), ou só os que couberem no widget.
- Limite: 1 a 5000 ml por item.

**Widget de refeição livre**
- Mostre "Livres: n de limite" (só `n` se `limite` for 0). Se `semana` não for a semana atual, mostre 0.
- O botão "+ Livre" abre o app e manda `abrir`. Se o app estava fechado, mande só depois de receber `pronto`. Não precisa de fila.

**Foto da refeição**
- A página usa `<input type="file" accept="image/*">`. No WebView isso só funciona se a casca implementar `WebChromeClient.onShowFileChooser`, oferecendo câmera e galeria, e devolver o resultado ao callback (inclusive `null` se o usuário cancelar).
- A página chama `https://generativelanguage.googleapis.com` direto, então a WebView precisa de acesso à internet para esse endereço.

**Tema**
- Pinte as barras do sistema com a `cor` recebida. Antes da primeira mensagem, use a cor do tema do sistema.

## Valor de botão trocado no widget

casca → página: `{t:"garrafas",itens:[{i,ml}]}` (i = posição na lista). A página grava e responde com `aguaHoje`; a casca descarta a troca quando o valor volta igual.
