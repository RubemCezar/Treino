# O que a casca ainda precisa fazer

Complementa `casca/CASCA.md`.

## Widget de refeição livre

| Mensagem | Campos / o que fazer |
|---|---|
| `livresSemana` | `semana:"AAAA-MM-DD", n, limite` Refeições livres da semana (`semana` = a segunda-feira). `limite` 0 = sem limite. Enviada quando muda e quando a página volta para a frente. |
| `abrir` | `tela:"refeicaoLivre"` (sem `itens`) Abre a aba Dieta com o formulário de nova refeição já marcado como livre. |

- Mostre "Livres: n de limite" (só `n` se `limite` for 0). Se `semana` não for a semana atual, mostre 0.
- O widget não tem campo de texto: o botão "+ Livre" abre o app e manda `{t:"abrir",tela:"refeicaoLivre"}`. Se o app estava fechado, mande só depois de receber `pronto`. Não precisa de fila.
