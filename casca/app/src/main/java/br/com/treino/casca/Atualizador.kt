package br.com.treino.casca

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import org.json.JSONArray
import java.net.HttpURLConnection
import java.net.URL

/**
 * Atualizacao do proprio app a partir das Releases do GitHub (o GitHub Actions monta o APK a cada mudanca).
 * O app so AVISA e baixa quando o usuario toca em "Atualizar versao"; o Android sempre pede a confirmacao
 * da instalacao e so aceita o APK se vier assinado com a MESMA chave do app instalado.
 *
 * Release = tag "casca-v<N>" com o arquivo "casca.apk"; N e o versionCode do APK.
 */
object Atualizador {
    private const val API = "https://api.github.com/repos/rubemcezar/Treino/releases?per_page=20"
    /** So se baixa de releases deste repositorio. */
    const val PREFIXO_DOWNLOAD = "https://github.com/rubemcezar/Treino/releases/download/"
    const val ACAO_RESULTADO = "br.com.treino.casca.INSTALACAO"
    private const val NOME_APK = "casca.apk"
    private const val LIMITE_BYTES = 80L * 1024 * 1024

    data class Versao(val codigo: Long, val tag: String, val url: String, val tamanho: Long)

    fun codigoInstalado(c: Context): Long =
        c.packageManager.getPackageInfo(c.packageName, 0).longVersionCode

    /**
     * Escolhe, entre as releases ([json] = resposta da API), a de maior numero que seja mais nova que [instalado].
     * Ignora rascunhos, pre-lancamentos, tags de outro tipo e releases sem o APK esperado.
     */
    fun escolher(json: String, instalado: Long): Versao? {
        val lista = try { JSONArray(json) } catch (e: Exception) { return null }
        var melhor: Versao? = null
        for (i in 0 until lista.length()) {
            val r = lista.optJSONObject(i) ?: continue
            if (r.optBoolean("draft") || r.optBoolean("prerelease")) continue
            val tag = r.optString("tag_name")
            val numero = Regex("""casca-v(\d{1,9})""").matchEntire(tag)?.groupValues?.get(1)?.toLongOrNull() ?: continue
            val assets = r.optJSONArray("assets") ?: continue
            for (j in 0 until assets.length()) {
                val a = assets.optJSONObject(j) ?: continue
                if (a.optString("name") != NOME_APK) continue
                val url = a.optString("browser_download_url")
                val tamanho = a.optLong("size")
                if (!url.startsWith(PREFIXO_DOWNLOAD, ignoreCase = true) || tamanho <= 0 || tamanho > LIMITE_BYTES) continue
                if (numero > instalado && (melhor == null || numero > melhor.codigo)) melhor = Versao(numero, tag, url, tamanho)
            }
        }
        return melhor
    }

    /** Bloqueante (chame fora da thread principal). null = sem versao nova ou sem rede. */
    fun buscar(c: Context): Versao? = try {
        val con = (URL(API).openConnection() as HttpURLConnection).apply {
            connectTimeout = 10_000; readTimeout = 10_000
            setRequestProperty("Accept", "application/vnd.github+json")
            setRequestProperty("User-Agent", "TreinoCasca")
        }
        try {
            if (con.responseCode != 200) null
            else escolher(con.inputStream.bufferedReader().use { it.readText() }, codigoInstalado(c))
        } finally { con.disconnect() }
    } catch (e: Exception) { null }

    /**
     * Baixa o APK direto para uma sessao do instalador do Android e pede a confirmacao do usuario
     * (o resultado chega em [InstalacaoReceiver]). Bloqueante. Lanca excecao se algo falhar.
     */
    fun baixarEInstalar(c: Context, v: Versao) {
        require(v.url.startsWith(PREFIXO_DOWNLOAD, ignoreCase = true)) { "URL fora do repositorio" }
        val instalador = c.packageManager.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply { setSize(v.tamanho) }
        val id = instalador.createSession(params)
        try {
            instalador.openSession(id).use { sessao ->
                val con = (URL(v.url).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 15_000; readTimeout = 30_000
                    setRequestProperty("User-Agent", "TreinoCasca")
                }
                try {
                    check(con.responseCode == 200) { "HTTP ${con.responseCode}" }
                    var total = 0L
                    sessao.openWrite(NOME_APK, 0, v.tamanho).use { saida ->
                        con.inputStream.use { entrada ->
                            val buf = ByteArray(64 * 1024)
                            while (true) {
                                val n = entrada.read(buf)
                                if (n < 0) break
                                total += n
                                check(total <= v.tamanho) { "arquivo maior que o anunciado" }
                                saida.write(buf, 0, n)
                            }
                        }
                        check(total == v.tamanho) { "download incompleto" }
                        sessao.fsync(saida)
                    }
                } finally { con.disconnect() }
                val intent = Intent(c, InstalacaoReceiver::class.java).setAction(ACAO_RESULTADO)
                val pendente = PendingIntent.getBroadcast(c, id, intent, PendingIntent.FLAG_MUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
                sessao.commit(pendente.intentSender)
            }
        } catch (e: Exception) {
            runCatching { instalador.abandonSession(id) }
            throw e
        }
    }
}
