package br.com.treino.wear.treino

import android.app.PendingIntent
import android.content.Intent
import android.graphics.drawable.Icon
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.MonochromaticImage
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingComplicationDataSourceService
import br.com.treino.wear.MainActivity
import br.com.treino.wear.R

/**
 * Complicacao "Treino" para o mostrador: atalho que abre o app (na lista de exercicios se houver treino
 * ativo). Quem escolhe onde ela fica e o usuario, na edicao do mostrador.
 */
class TreinoComplicationService : SuspendingComplicationDataSourceService() {

    override fun getPreviewData(type: ComplicationType): ComplicationData? =
        if (type == ComplicationType.SHORT_TEXT) dados("Treino", abrir = false) else null

    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationData? =
        if (request.complicationType == ComplicationType.SHORT_TEXT) {
            dados(if (TreinoAtivo.inicio(this) > 0L && TreinoAtivo.podeManter(this)) "Ativo" else "Treino", abrir = true)
        } else null

    private fun dados(texto: String, abrir: Boolean): ComplicationData {
        val toque = if (abrir) PendingIntent.getActivity(
            this, 4,
            Intent(this, MainActivity::class.java)
                .putExtra(TreinoAtivo.EXTRA_ABRIR, TreinoAtivo.ABRIR_EXERCICIOS)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        ) else null
        return ShortTextComplicationData.Builder(
            PlainComplicationText.Builder(texto).build(),
            PlainComplicationText.Builder("Abrir o Treino").build(),
        )
            .setMonochromaticImage(MonochromaticImage.Builder(Icon.createWithResource(this, R.drawable.ic_stat)).build())
            .setTapAction(toque)
            .build()
    }
}
