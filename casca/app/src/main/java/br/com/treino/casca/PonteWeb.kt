package br.com.treino.casca

import android.content.ContentValues
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.util.Base64
import android.util.Log
import android.webkit.WebView
import android.widget.Toast
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.google.android.gms.wearable.DataMap
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import org.json.JSONObject

/**
 * Ponte pagina <-> casca. Usa WebMessageListener restrito a ORIGEM_SITE (e so ao frame principal),
 * por isso o iframe do YouTube nao enxerga a ponte (addJavascriptInterface exporia a todos os frames).
 *
 * Mensagens (JSON em string):
 *  pagina -> casca  {t:"pronto"}                       pagina carregou; pede as series/cardios pendentes
 *                   {t:"confirmar", uuids:[...]}        series/cardios ja aplicados (ou duplicados) na pagina
 *                   {t:"exercicios", ativo, treino, lista:[{id,nome,descansoSeg,feitas,total,sugCarga,sugReps}]}
 *                   {t:"tema", cor:"#rrggbb"}           cor de fundo do site (faixas das barras do sistema)
 *                   {t:"arquivo", nome, mime, b64}      (gerada pela casca ao interceptar download blob:)
 *                   {t:"livresSemana", semana, n, limite}  refeicoes livres da semana (widget)
 *  casca -> pagina  {t:"garrafas", itens:[{i,ml}]}      valor de botao trocado no widget (i = posicao)
 *                   {t:"abrir", tela:"refeicaoLivre"}  toque em "+ Livre" no widget
 *                   {t:"series", itens:[{uuid,exId,exercicio,cargaKg,reps,timestamp}]}
 *                   {t:"cardios", itens:[{uuid,tipo,min,timestamp,fcMedia,fcMax,fcMin}]}
 */
object PonteWeb {
    const val NOME = "TreinoPonte"
    private const val TAG = "PonteWeb"
    private val main = Handler(Looper.getMainLooper())

    @Volatile private var proxy: JavaScriptReplyProxy? = null
    @Volatile private var abrirLivrePendente = false

    fun suportada(): Boolean = WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)

    fun instalar(webView: WebView, contexto: Context) {
        val app = contexto.applicationContext
        WebViewCompat.addWebMessageListener(
            webView, NOME, setOf(Casca.ORIGEM_SITE),
        ) { _, mensagem: WebMessageCompat, _, ehFramePrincipal, resposta ->
            if (!ehFramePrincipal) return@addWebMessageListener
            val json = try { JSONObject(mensagem.data ?: return@addWebMessageListener) } catch (e: Exception) { return@addWebMessageListener }
            when (json.optString("t")) {
                "pronto" -> {
                    proxy = resposta
                    empurrarSeries(app)
                    entregarAbrirLivre()
                }
                "confirmar" -> {
                    val a = json.optJSONArray("uuids") ?: return@addWebMessageListener
                    val uuids = List(a.length()) { a.getString(it) }
                    Casca.fila(app).remover(uuids)
                    Casca.filaCardio(app).remover(uuids)
                    if (Casca.filaAgua(app).remover(uuids)) Agua.atualizarWidgets(app)
                }
                "aguaHoje" -> {
                    Agua.salvarHoje(app, json)
                    Agua.atualizarWidgets(app)
                }
                "exercicios" -> enviarExercicios(app, json)
                "livresSemana" -> Livres.salvar(app, json)
                "tema" -> {
                    val cor = json.optString("cor")
                    main.post { aoMudarTema?.invoke(cor) }
                }
                "arquivo" -> salvarArquivo(app, json)
            }
        }
    }

    /** Quem trata a cor de fundo do site ("#rrggbb"): a casca pinta as faixas das barras do sistema. */
    @Volatile var aoMudarTema: ((String) -> Unit)? = null

    fun desligar() { proxy = null; aoMudarTema = null }

    /** Entrega as filas inteiras a pagina (a pagina deduplica e confirma). */
    fun empurrarSeries(contexto: Context) {
        val series = Casca.fila(contexto).itensJson()
        val cardios = Casca.filaCardio(contexto).itensJson()
        val agua = Casca.filaAgua(contexto).itensJson()
        val trocas = Agua.edicoes(contexto).entries.joinToString(",", "[", "]") { """{"i":${it.key},"ml":${it.value}}""" }
        val p = proxy ?: return
        main.post {
            try {
                p.postMessage("""{"t":"series","itens":$series}""")
                if (cardios != "[]") p.postMessage("""{"t":"cardios","itens":$cardios}""")
                if (agua != "[]") p.postMessage("""{"t":"agua","itens":$agua}""")
                if (trocas != "[]") p.postMessage("""{"t":"garrafas","itens":$trocas}""")
            } catch (e: Exception) {
                Log.w(TAG, "Falha ao entregar series a pagina", e)
                proxy = null
            }
        }
    }

    /** Toque em "+ Livre": manda ja se a pagina esta carregada; senao, quando chegar o "pronto". */
    fun pedirAbrirLivre() {
        abrirLivrePendente = true
        entregarAbrirLivre()
    }

    private fun entregarAbrirLivre() {
        if (proxy == null) return
        main.post {
            val p = proxy ?: return@post
            if (!abrirLivrePendente) return@post
            try {
                p.postMessage("""{"t":"abrir","tela":"${Livres.ABRIR_LIVRE}"}""")
                abrirLivrePendente = false
            } catch (e: Exception) {
                Log.w(TAG, "Falha ao pedir a tela de refeicao livre", e)
                proxy = null
            }
        }
    }

    /**
     * Leituras de FC vindas do relogio ([{timestamp,bpm}]): vao direto a pagina, sem fila.
     * Com a pagina fechada, descarta (uma leitura perdida nao faz falta).
     */
    fun entregarFc(leituras: String) {
        val p = proxy ?: return
        main.post {
            try { p.postMessage("""{"t":"fc","itens":$leituras}""") } catch (e: Exception) { proxy = null }
        }
    }

    private fun enviarExercicios(contexto: Context, json: JSONObject) {
        val lista = json.optJSONArray("lista")
        val mapas = ArrayList<DataMap>()
        if (lista != null) for (i in 0 until lista.length()) {
            val o = lista.getJSONObject(i)
            mapas += DataMap().apply {
                putString("id", o.getString("id"))
                putString("nome", o.optString("nome"))
                putInt("descansoSeg", o.optInt("descansoSeg", 0))
                putInt("feitas", o.optInt("feitas", 0))
                putInt("total", o.optInt("total", 0))
                // Sugestao do site para a proxima serie (reps 0 = sem sugestao).
                putDouble("sugCarga", o.optDouble("sugCarga", 0.0))
                putInt("sugReps", o.optInt("sugReps", 0))
            }
        }
        val req = PutDataMapRequest.create(Casca.PATH_EXERCICIOS).apply {
            dataMap.putBoolean("ativo", json.optBoolean("ativo", false))
            dataMap.putString("treino", json.optString("treino"))
            dataMap.putDataMapArrayList("lista", mapas)
        }.asPutDataRequest().setUrgent()
        Wearable.getDataClient(contexto).putDataItem(req)
            .addOnFailureListener { Log.w(TAG, "Falha ao enviar exercicios ao relogio", it) }
    }

    /** Backup exportado pela pagina (blob:) -> Downloads. */
    private fun salvarArquivo(contexto: Context, json: JSONObject) {
        try {
            val bytes = Base64.decode(json.getString("b64"), Base64.DEFAULT)
            val nome = json.optString("nome").ifBlank { "treino-backup.json" }
            val valores = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, nome)
                put(MediaStore.Downloads.MIME_TYPE, json.optString("mime").ifBlank { "application/json" })
                put(MediaStore.Downloads.IS_PENDING, 1)
            }
            val resolver = contexto.contentResolver
            val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, valores) ?: error("sem uri")
            resolver.openOutputStream(uri)!!.use { it.write(bytes) }
            resolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
            main.post { Toast.makeText(contexto, "Salvo em Downloads: $nome", Toast.LENGTH_LONG).show() }
        } catch (e: Exception) {
            Log.w(TAG, "Falha ao salvar arquivo", e)
            main.post { Toast.makeText(contexto, "Não consegui salvar o arquivo.", Toast.LENGTH_LONG).show() }
        }
    }

    /** JS injetado quando o WebView tenta baixar um blob: (WebView nao baixa blob sozinho). */
    fun jsBaixarBlob(url: String, nome: String): String {
        val u = JSONObject.quote(url)
        val n = JSONObject.quote(nome)
        return """
            (async()=>{try{
              const r=await fetch($u); const b=await r.blob(); const fr=new FileReader();
              fr.onloadend=()=>$NOME.postMessage(JSON.stringify({t:"arquivo",nome:$n,mime:b.type,b64:String(fr.result).split(",")[1]}));
              fr.readAsDataURL(b);
            }catch(e){console.log("DIAG blob falhou "+e);}})();
        """.trimIndent()
    }
}
