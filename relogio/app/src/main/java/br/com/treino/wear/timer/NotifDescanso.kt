package br.com.treino.wear.timer

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import br.com.treino.wear.MainActivity
import br.com.treino.wear.R

/** Canais e notificacoes do descanso, usados pelo servico e pelo alarme de seguranca. */
object NotifDescanso {
    const val CANAL_ANDAMENTO = "descanso_andamento"
    const val CANAL_FIM = "descanso_fim"
    const val ID_ANDAMENTO = 1
    const val ID_FIM = 2

    fun criarCanais(context: Context) {
        val nm = context.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CANAL_ANDAMENTO, "Descanso em andamento", NotificationManager.IMPORTANCE_LOW),
        )
        nm.createNotificationChannel(
            NotificationChannel(CANAL_FIM, "Fim do descanso", NotificationManager.IMPORTANCE_HIGH).apply {
                enableVibration(false) // a vibracao e disparada manualmente (padrao proprio)
            },
        )
    }

    fun abrirApp(context: Context): PendingIntent = PendingIntent.getActivity(
        context, 0,
        Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    /** Avisa que o descanso acabou (vibracao e feita por quem chama). */
    fun fim(context: Context) {
        criarCanais(context)
        val n = NotificationCompat.Builder(context, CANAL_FIM)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle("Descanso acabou")
            .setContentText("Próxima série!")
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setTimeoutAfter(60_000)
            .setContentIntent(abrirApp(context))
            .build()
        context.getSystemService(NotificationManager::class.java).notify(ID_FIM, n)
    }
}
