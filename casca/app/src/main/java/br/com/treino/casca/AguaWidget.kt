package br.com.treino.casca

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

/**
 * Widget de agua. Dois tamanhos:
 *  - grande: total/meta, barra de progresso e os cinco botoes;
 *  - pequeno: total/meta, barra e os dois primeiros botoes.
 * Tocar no texto abre o app.
 */
abstract class AguaWidget : AppWidgetProvider() {
    protected abstract val layout: Int
    protected abstract val idsBotoes: IntArray

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        for (id in ids) manager.updateAppWidget(id, montar(context))
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Agua.ACAO_BEBER) {
            // So aceita toques dos nossos PendingIntents (o receiver precisa ser exportado para ser widget).
            if (intent.getStringExtra(Agua.EXTRA_SENHA) == Agua.senha(context)) {
                Agua.beber(context, intent.getIntExtra(Agua.EXTRA_ML, 0))
            }
            return
        }
        super.onReceive(context, intent)
    }

    private fun montar(c: Context): RemoteViews {
        val v = RemoteViews(c.packageName, layout)
        val total = Agua.total(c)
        val meta = Agua.meta(c)
        v.setTextViewText(R.id.agua_total, Agua.formatar(total))
        v.setTextViewText(R.id.agua_meta, if (meta > 0) "de ${Agua.formatar(meta)}" else "hoje")
        v.setProgressBar(R.id.agua_barra, 100, if (meta > 0) (total * 100L / meta).toInt().coerceIn(0, 100) else 0, false)

        val abrir = PendingIntent.getActivity(
            c, 0, Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        v.setOnClickPendingIntent(R.id.agua_raiz, abrir)

        val editar = PendingIntent.getActivity(
            c, idsBotoes.size, // um por tamanho: a janelinha so oferece os botoes daquele widget
            Intent(c, AguaDialogoActivity::class.java)
                .putExtra(AguaDialogoActivity.EXTRA_BOTOES, idsBotoes.size)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        v.setOnClickPendingIntent(R.id.agua_editar, editar)

        val botoes = Agua.botoes(c)
        idsBotoes.forEachIndexed { i, idBotao ->
            val ml = botoes.getOrNull(i)
            if (ml == null) {
                v.setViewVisibility(idBotao, android.view.View.GONE)
            } else {
                v.setViewVisibility(idBotao, android.view.View.VISIBLE)
                v.setTextViewText(idBotao, "+" + (if (ml >= 1000 && ml % 1000 == 0) "${ml / 1000} L" else "$ml"))
                val toque = Intent(c, this::class.java).setAction(Agua.ACAO_BEBER)
                    .putExtra(Agua.EXTRA_ML, ml).putExtra(Agua.EXTRA_SENHA, Agua.senha(c))
                v.setOnClickPendingIntent(
                    idBotao,
                    PendingIntent.getBroadcast(
                        c, ml + 100_000 * (if (layout == R.layout.widget_agua_grande) 1 else 2), toque,
                        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
                    ),
                )
            }
        }
        return v
    }
}

class AguaWidgetGrande : AguaWidget() {
    override val layout = R.layout.widget_agua_grande
    override val idsBotoes = intArrayOf(R.id.agua_b1, R.id.agua_b2, R.id.agua_b3, R.id.agua_b4, R.id.agua_b5)
}

class AguaWidgetPequeno : AguaWidget() {
    override val layout = R.layout.widget_agua_pequeno
    override val idsBotoes = intArrayOf(R.id.agua_b1, R.id.agua_b2)
}
