# Casca Android do Treino (app novo)

App Android que abre o site (`index.html`, na raiz do repositorio) numa WebView, recebe do relogio Wear OS as
series, os cardios e a frequencia cardiaca, entrega tudo a pagina pela ponte `window.TreinoPonte` e traz os
widgets de agua.

- `app/src/main/java/br/com/treino/casca/` codigo Kotlin (ponte em `PonteWeb.kt`, filas em `FilaSeries.kt`,
  agua em `Agua.kt`/`AguaWidget.kt`, tema das barras em `MainActivity.kt`, atualizacao em `Atualizador.kt`).
- `app/src/main/res/` layouts e recursos dos widgets de agua.
- `CASCA.md` e `docs/contrato.md` mensagens da ponte pagina <-> casca <-> relogio.
- `gradle/libs.versions.toml`, `app/build.gradle.kts` dependencias e versoes.

## Como o app novo chega ao celular
1. Uma mudanca em `casca/**` na branch principal dispara `.github/workflows/casca.yml`.
2. O GitHub Actions roda os testes, monta o APK assinado e cria a Release `casca-v<N>` com o arquivo `casca.apk`
   (N = 100 + numero da execucao = `versionCode`).
3. Ao abrir, o app confere as Releases (no maximo a cada 30 min) e, havendo uma mais nova, mostra a faixa
   **Atualizar versao**. Tocando, ele baixa o APK e o Android pede a confirmacao da instalacao.

## Chave de assinatura (importante)
O APK so atualiza o app instalado se for assinado com a **mesma chave**. A chave (`treino.jks`) e as senhas
**nunca** ficam no repositorio: entram so como segredos do Actions (`KEYSTORE_B64`, `KEYSTORE_PASSWORD`,
`KEY_ALIAS`, `KEY_PASSWORD`). O fluxo recusa publicar se a assinatura nao tiver a impressao digital esperada.

## Build local
Nao e necessario. O projeto completo (casca + relogio) continua no PC do dono, que tambem compila o app do relogio.