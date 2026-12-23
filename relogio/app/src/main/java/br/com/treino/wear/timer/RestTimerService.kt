package br.com.treino.wear.timer

import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.wear.ongoing.OngoingActivity
import androidx.wear.ongoing.Status
import br.com.treino.wear.R
import br.com.treino.wear.formatarTempo
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch

/**
 * Foreground service que conta o descanso e vibra no fim, com a tela apagada ou o app fechado.
 * - WakeLock parcial durante o descanso: `delay` usa relogio que para no deep sleep.
 * - Ongoing Activity: o tempo restante aparece no mostrador do relogio.
 */
class RestTimerService : Service() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var job: Job? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var ultimoStartId = 0

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        criarCanais()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        ultimoStartId = startId
        val atual = RestTimer.state.value
        val tipo = if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0
        ServiceCompat.startForeground(this, ID_ANDAMENTO, notificacaoAndamento(atual), tipo)

        if (job == null) {
            job = scope.launch {
                RestTimer.state.collectLatest { s ->
                    if (!s.running) {
                        encerrar()
                        return@collectLatest
                    }
                    val restante = s.endsAtMs - SystemClock.elapsedRealtime()
                    segurarCpu(restante)
                    notificar(ID_ANDAMENTO, notificacaoAndamento(s))
                    if (restante > 0) delay(restante)
                    // Chegou ao fim (se o estado mudar antes, collectLatest cancela este bloco).
                    // O alarme de seguranca pode ter avisado primeiro: so vibra quem consumir o fim.
                    if (RestTimer.consumirFim(forcar = true)) {
                        Vibra.fim(this@RestTimerService)
                        NotifDescanso.fim(this@RestTimerService)
                    }
                }
            }
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        soltarCpu()
        scope.cancel()
        super.onDestroy()
    }

    private fun encerrar() {
        soltarCpu()
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        // So para se nenhum start novo chegou desde o ultimo: "Serie feita" no instante em que o
        // descanso anterior acaba nao pode matar o servico do descanso novo. O coletor (job) fica
        // vivo ate o onDestroy, entao um start novo reaproveita o mesmo coletor.
        stopSelfResult(ultimoStartId)
    }

    private fun segurarCpu(restanteMs: Long) {
        soltarCpu()
        val pm = getSystemService(PowerManager::class.java)
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "treino:descanso").apply {
            acquire(restanteMs.coerceAtLeast(0) + 5_000L) // timeout de seguranca
        }
    }

    private fun soltarCpu() {
        wakeLock?.takeIf { it.isHeld }?.release()
        wakeLock = null
    }

    private fun abrirApp(): PendingIntent = NotifDescanso.abrirApp(this)

    private fun notificacaoAndamento(s: RestTimer.State): android.app.Notification {
        val restante = (s.endsAtMs - SystemClock.elapsedRealtime()).coerceAtLeast(0)
        val fimRelogio = System.currentTimeMillis() + restante
        val builder = NotificationCompat.Builder(this, CANAL_ANDAMENTO)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle("Descanso")
            .setContentText(formatarTempo((restante + 999) / 1000))
            .setCategory(NotificationCompat.CATEGORY_WORKOUT)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setShowWhen(true)
            .setWhen(fimRelogio)
            .setContentIntent(abrirApp())

        OngoingActivity.Builder(this, ID_ANDAMENTO, builder)
            .setStaticIcon(R.drawable.ic_stat)
            .setTouchIntent(abrirApp())
            .setStatus(
                Status.Builder()
                    .addTemplate("Descanso #tempo#")
                    .addPart("tempo", Status.TimerPart(fimRelogio))
                    .build(),
            )
            .build()
            .apply(this)

        return builder.build()
    }

    private fun notificar(id: Int, n: android.app.Notification) {
        getSystemService(NotificationManager::class.java).notify(id, n)
    }

    private fun criarCanais() = NotifDescanso.criarCanais(this)

    companion object {
        private const val CANAL_ANDAMENTO = NotifDescanso.CANAL_ANDAMENTO
        private const val ID_ANDAMENTO = NotifDescanso.ID_ANDAMENTO
    }
}
