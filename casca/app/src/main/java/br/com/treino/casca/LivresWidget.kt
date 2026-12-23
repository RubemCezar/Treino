package br.com.treino.casca

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import java.time.LocalDate

/**
 * Widget de refeicao livre: contador da semana e o botao "+ Livre", que abre o app no formulario
 * (widget nao tem campo de texto). Tocar no resto so abre o app.
 */
class LivresWidget : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        for (id in ids) manager.updateAppWidget(id, montar(context))
    }

    private fun montar(c: Context): RemoteViews {
        val v = RemoteViews(c.packageName, R.layout.widget_livres)
        v.setTextViewText(R.id.livres_total, Livres.texto(Livres.ler(c), LocalDate.now()))

        val abrir = Intent(c, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        v.setOnClickPendingIntent(R.id.livres_raiz, atividade(c, 10, abrir))
        v.setOnClickPendingIntent(
            R.id.livres_novo,
            atividade(c, 11, Intent(abrir).putExtra(Livres.EXTRA_ABRIR, Livres.ABRIR_LIVRE)),
        )
        return v
    }

    // Codigos diferentes: o Android ignora os extras ao comparar PendingIntents.
    private fun atividade(c: Context, codigo: Int, intent: Intent): PendingIntent =
        PendingIntent.getActivity(c, codigo, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
}
