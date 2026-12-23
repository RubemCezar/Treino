package br.com.treino.casca

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.util.Log
import org.json.JSONObject
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.TemporalAdjusters

/**
 * Refeicoes livres da semana, para o widget. A pagina manda {t:"livresSemana", semana, n, limite}
 * quando muda; a casca so guarda o ultimo e mostra (nao ha fila: quem registra e a pagina).
 */
object Livres {
    private const val TAG = "Livres"

    /** Extra do toque em "+ Livre": a casca pede a pagina para abrir o formulario. */
    const val EXTRA_ABRIR = "abrir"
    const val ABRIR_LIVRE = "refeicaoLivre"

    /** [semana] = a segunda-feira, "AAAA-MM-DD". [limite] 0 = sem limite. */
    data class Semana(val semana: String, val n: Int, val limite: Int)

    /** null se a mensagem nao tiver o formato esperado. */
    fun deJson(o: JSONObject): Semana? {
        val semana = o.optString("semana")
        if (!Regex("""\d{4}-\d{2}-\d{2}""").matches(semana)) return null
        return Semana(semana, o.optInt("n").coerceAtLeast(0), o.optInt("limite").coerceAtLeast(0))
    }

    /** "Livres: n de limite", ou so n se nao houver limite. De outra semana: conta 0. */
    fun texto(s: Semana?, hoje: LocalDate): String {
        val segunda = hoje.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).toString()
        val n = if (s != null && s.semana == segunda) s.n else 0
        val limite = s?.limite ?: 0
        return if (limite > 0) "Livres: $n de $limite" else "Livres: $n"
    }

    private fun prefs(c: Context) = c.applicationContext.getSharedPreferences("livres", Context.MODE_PRIVATE)

    fun salvar(c: Context, json: JSONObject) {
        val s = deJson(json) ?: return
        prefs(c).edit().putString("semana", s.semana).putInt("n", s.n).putInt("limite", s.limite).apply()
        atualizarWidgets(c)
    }

    fun ler(c: Context): Semana? {
        val p = prefs(c)
        return Semana(p.getString("semana", null) ?: return null, p.getInt("n", 0), p.getInt("limite", 0))
    }

    private fun atualizarWidgets(c: Context) {
        val ids = AppWidgetManager.getInstance(c).getAppWidgetIds(ComponentName(c, LivresWidget::class.java))
        if (ids.isEmpty()) return
        try {
            c.sendBroadcast(Intent(c, LivresWidget::class.java).setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids))
        } catch (e: Exception) {
            Log.w(TAG, "Falha ao atualizar widget", e)
        }
    }
}
