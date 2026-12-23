package br.com.treino.casca

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.util.Log
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale
import java.util.UUID

/** Um toque num botao do widget: vai para a fila e e entregue a pagina (que soma no dia do timestamp). */
data class AguaItem(
    override val uuid: String,
    val ml: Int,
    override val timestamp: Long,
) : ItemFila {
    override fun toJson(): JSONObject = JSONObject().put("uuid", uuid).put("ml", ml).put("timestamp", timestamp)

    companion object {
        fun fromJson(o: JSONObject) = AguaItem(o.getString("uuid"), o.getInt("ml"), o.getLong("timestamp"))
    }
}

/** Fila da agua: valida por uma semana (tem horario proprio, entra no dia em que foi bebida). */
@Suppress("FunctionName")
fun FilaAgua(
    armazem: Armazem,
    agora: () -> Long = System::currentTimeMillis,
    validadeMs: Long = 7L * 24 * 60 * 60 * 1000,
    maxVistos: Int = 300,
): Fila<AguaItem> = Fila(armazem, { AguaItem.fromJson(it) }, agora, validadeMs, maxVistos)

/**
 * Agua do dia para o widget. A pagina manda {t:"aguaHoje", dia, ml, meta, garrafas:[{nome,ml}]} quando
 * muda; a casca guarda o ultimo e soma localmente o que ainda esta na fila (o numero muda na hora do toque).
 */
object Agua {
    private const val TAG = "Agua"
    const val ACAO_BEBER = "br.com.treino.casca.BEBER"
    const val EXTRA_ML = "ml"
    const val EXTRA_SENHA = "senha"
    const val MAX_ML = 5000

    /** Botoes padrao da pagina, usados antes da primeira mensagem. */
    val PADRAO = listOf(200, 300, 500, 750, 1000)

    data class Garrafa(val nome: String, val ml: Int)
    data class Hoje(val dia: String, val ml: Int, val meta: Int, val garrafas: List<Garrafa>)

    private fun prefs(c: Context) = c.applicationContext.getSharedPreferences("agua", Context.MODE_PRIVATE)

    fun diaDe(ts: Long): String = Instant.ofEpochMilli(ts).atZone(ZoneId.systemDefault()).toLocalDate().toString()

    /** Guarda o aguaHoje da pagina (ignora o que nao tiver o formato esperado). */
    fun salvarHoje(c: Context, json: JSONObject) {
        val dia = json.optString("dia")
        if (!Regex("""\d{4}-\d{2}-\d{2}""").matches(dia)) return
        val garrafas = JSONArray()
        json.optJSONArray("garrafas")?.let { a ->
            for (i in 0 until minOf(a.length(), 8)) {
                val g = a.optJSONObject(i) ?: continue
                val ml = g.optInt("ml")
                if (ml in 1..MAX_ML) garrafas.put(JSONObject().put("nome", g.optString("nome").take(20)).put("ml", ml))
            }
        }
        val raiz = JSONObject().put("dia", dia).put("ml", json.optInt("ml").coerceAtLeast(0))
            .put("meta", json.optInt("meta").coerceAtLeast(0)).put("garrafas", garrafas)
        prefs(c).edit().putString("hoje", raiz.toString()).apply()
    }

    fun lerHoje(c: Context): Hoje? = runCatching {
        val o = JSONObject(prefs(c).getString("hoje", null) ?: return null)
        val a = o.optJSONArray("garrafas")
        val garrafas = List(a?.length() ?: 0) { Garrafa(a!!.getJSONObject(it).optString("nome"), a.getJSONObject(it).getInt("ml")) }
        Hoje(o.getString("dia"), o.getInt("ml"), o.getInt("meta"), garrafas)
    }.getOrNull()

    /** Botoes a mostrar: os da pagina, ou os padroes antes da primeira mensagem. */
    fun botoes(c: Context): List<Int> =
        lerHoje(c)?.garrafas?.map { it.ml }?.takeIf { it.isNotEmpty() } ?: PADRAO

    /** Total de hoje: o da pagina (se for de hoje) + o que ainda esta na fila e foi bebido hoje. */
    fun total(c: Context): Int {
        val hoje = LocalDate.now().toString()
        val h = lerHoje(c)
        val base = if (h != null && h.dia == hoje) h.ml else 0
        return base + Casca.filaAgua(c).itens().filter { diaDe(it.timestamp) == hoje }.sumOf { it.ml }
    }

    fun meta(c: Context): Int = lerHoje(c)?.meta ?: 0

    /** Toque num botao. */
    fun beber(c: Context, ml: Int) {
        if (ml !in 1..MAX_ML) return
        Casca.filaAgua(c).adicionar(AguaItem(UUID.randomUUID().toString(), ml, System.currentTimeMillis()))
        atualizarWidgets(c)
        PonteWeb.empurrarSeries(c)   // se a pagina estiver aberta, soma na hora
        Toast.makeText(c, "+${formatar(ml)}", Toast.LENGTH_SHORT).show()
    }

    fun atualizarWidgets(c: Context) {
        val m = AppWidgetManager.getInstance(c)
        for (cls in listOf(AguaWidgetGrande::class.java, AguaWidgetPequeno::class.java)) {
            val ids = m.getAppWidgetIds(ComponentName(c, cls))
            if (ids.isNotEmpty()) {
                try { c.sendBroadcast(android.content.Intent(c, cls).setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                    .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)) }
                catch (e: Exception) { Log.w(TAG, "Falha ao atualizar widget", e) }
            }
        }
    }

    /** Senha por instalacao: o receiver do widget e exportado, so aceita toques vindos dos nossos PendingIntents. */
    fun senha(c: Context): String {
        val p = prefs(c)
        return p.getString("senha", null) ?: UUID.randomUUID().toString().also { p.edit().putString("senha", it).apply() }
    }

    private val PT_BR: Locale = Locale.forLanguageTag("pt-BR")

    /** 800 -> "800 ml"; 1200 -> "1,2 L"; 3000 -> "3 L". */
    fun formatar(ml: Int): String =
        if (ml < 1000) "$ml ml" else {
            val l = ml / 1000.0
            if (ml % 1000 == 0) "${ml / 1000} L" else String.format(PT_BR, "%.1f L", l)
        }
}
