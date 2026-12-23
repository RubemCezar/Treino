package br.com.treino.wear.cardio

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.SystemClock
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.health.services.client.ExerciseUpdateCallback
import androidx.health.services.client.HealthServices
import androidx.health.services.client.data.Availability
import androidx.health.services.client.data.DataType
import androidx.health.services.client.data.ExerciseConfig
import androidx.health.services.client.data.ExerciseLapSummary
import androidx.health.services.client.data.ExerciseUpdate
import androidx.wear.ongoing.OngoingActivity
import androidx.wear.ongoing.Status
import br.com.treino.wear.R
import br.com.treino.wear.TreinoApp
import br.com.treino.wear.sensores.FcAoVivo
import br.com.treino.wear.sensores.Permissoes
import br.com.treino.wear.timer.NotifDescanso
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

/**
 * Sessao de cardio: o Health Services (ExerciseClient) mantem os sensores ligados com a tela apagada
 * e este servico em primeiro plano mantem o app vivo. Ao terminar, grava o registro (offline-first)
 * com duracao e frequencia cardiaca media/maxima, que segue para a casca e vira cardio no site.
 */
class CardioService : Service() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val exercicio get() = HealthServices.getClient(applicationContext).exerciseClient
    private val fc = EstatisticaFc()
    private var modalidade: Modalidade? = null
    private var inicioParede = 0L
    private var inicioMs = 0L
    private var encerrando = false

    override fun onBind(intent: Intent?): IBinder? = null

    private val callback = object : ExerciseUpdateCallback {
        override fun onRegistered() = Unit
        override fun onRegistrationFailed(throwable: Throwable) {
            Log.w(TAG, "Registro do callback falhou", throwable)
        }

        override fun onExerciseUpdateReceived(update: ExerciseUpdate) {
            update.latestMetrics.getData(DataType.HEART_RATE_BPM).forEach {
                val bpm = it.value.roundToInt()
                fc.adicionar(bpm)
                FcAoVivo.publicar(bpm)
            }
        }

        override fun onLapSummaryReceived(lapSummary: ExerciseLapSummary) = Unit
        override fun onAvailabilityChanged(dataType: androidx.health.services.client.data.DataType<*, *>, availability: Availability) = Unit
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACAO_PARAR -> scope.launch { terminar() }
            else -> {
                val nome = intent?.getStringExtra(EXTRA_MODALIDADE)
                val m = MODALIDADES.firstOrNull { it.nome == nome }
                if (m == null || CardioSessao.estado.value.ativa || CardioSessao.estado.value.iniciando) {
                    if (!CardioSessao.estado.value.ativa) stopSelf(startId)
                    return START_NOT_STICKY
                }
                modalidade = m
                inicioParede = System.currentTimeMillis()
                inicioMs = SystemClock.elapsedRealtime()
                val tipoFgs = if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH else 0
                try {
                    ServiceCompat.startForeground(this, ID_NOTIF, notificacao(m.nome), tipoFgs)
                } catch (e: Exception) {
                    // Sem permissao de sensores/atividade o Android recusa o servico do tipo "health".
                    Log.w(TAG, "Servico de cardio recusado", e)
                    falhar("Permita sensores e atividade para o cardio.")
                    return START_NOT_STICKY
                }
                CardioSessao.definir(CardioSessao.Estado(iniciando = true, tipo = m.nome, inicioParedeMs = inicioParede, inicioMs = inicioMs))
                scope.launch { comecar(m) }
            }
        }
        return START_NOT_STICKY
    }

    private suspend fun comecar(m: Modalidade) {
        try {
            val cliente = exercicio
            cliente.setUpdateCallback(callback)
            val config = ExerciseConfig.builder(m.tipo)
                .setDataTypes(setOf(DataType.HEART_RATE_BPM))
                .setIsAutoPauseAndResumeEnabled(false)
                .setIsGpsEnabled(false)
                .build()
            cliente.startExerciseAsync(config).esperar()
            CardioSessao.definir(CardioSessao.Estado(ativa = true, tipo = m.nome, inicioParedeMs = inicioParede, inicioMs = inicioMs))
        } catch (e: Exception) {
            Log.w(TAG, "Nao consegui iniciar o exercicio", e)
            falhar(
                if (e.message?.contains("OTHER_APP", ignoreCase = true) == true || e.message?.contains("in progress", ignoreCase = true) == true) {
                    "Outro app de treino já está medindo. Encerre-o."
                } else {
                    "Não consegui iniciar o sensor de frequência cardíaca."
                },
            )
        }
    }

    private suspend fun terminar() {
        if (encerrando) return
        encerrando = true
        val m = modalidade
        if (CardioSessao.estado.value.ativa) {
            try { exercicio.endExerciseAsync().esperar() } catch (e: Exception) { Log.w(TAG, "Falha ao encerrar exercicio", e) }
        }
        try { exercicio.clearUpdateCallbackAsync(callback) } catch (_: Exception) { }
        val segundos = (SystemClock.elapsedRealtime() - inicioMs) / 1000
        if (m != null && segundos >= MINIMO_SEGUNDOS) {
            val minutos = ((segundos + 30) / 60).toInt().coerceAtLeast(1)
            (application as TreinoApp).repo.registrarCardio(m.nome, minutos, inicioParede, fc.media, fc.maxima, fc.minima)
            CardioSessao.definirResumo(CardioSessao.Resumo(m.nome, minutos, fc.media, fc.maxima, descartado = false))
        } else if (m != null) {
            CardioSessao.definirResumo(CardioSessao.Resumo(m.nome, 0, 0, 0, descartado = true))
        }
        FcAoVivo.publicar(null)
        CardioSessao.definir(CardioSessao.Estado())
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun falhar(mensagem: String) {
        CardioSessao.definir(CardioSessao.Estado(erro = mensagem))
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }

    private fun notificacao(nome: String): android.app.Notification {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CANAL, "Cardio em andamento", NotificationManager.IMPORTANCE_LOW))
        val inicioRelogio = System.currentTimeMillis()
        val b = NotificationCompat.Builder(this, CANAL)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle("Cardio")
            .setContentText(nome)
            .setCategory(NotificationCompat.CATEGORY_WORKOUT)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setUsesChronometer(true)
            .setShowWhen(true)
            .setWhen(inicioRelogio)
            .setContentIntent(NotifDescanso.abrirApp(this))
        OngoingActivity.Builder(this, ID_NOTIF, b)
            .setStaticIcon(R.drawable.ic_stat)
            .setTouchIntent(NotifDescanso.abrirApp(this))
            .setStatus(
                Status.Builder()
                    .addTemplate("$nome #tempo#")
                    .addPart("tempo", Status.StopwatchPart(SystemClock.elapsedRealtime()))
                    .build(),
            )
            .build()
            .apply(this)
        return b.build()
    }

    companion object {
        private const val TAG = "CardioService"
        private const val CANAL = "cardio_andamento"
        private const val ID_NOTIF = 3
        private const val ACAO_PARAR = "br.com.treino.wear.PARAR_CARDIO"
        private const val EXTRA_MODALIDADE = "modalidade"

        /** Sessao menor que isso (toque sem querer) nao vira registro. */
        private const val MINIMO_SEGUNDOS = 30L

        fun iniciar(context: Context, modalidade: Modalidade) {
            ContextCompat.startForegroundService(
                context, Intent(context, CardioService::class.java).putExtra(EXTRA_MODALIDADE, modalidade.nome),
            )
        }

        fun parar(context: Context) {
            context.startService(Intent(context, CardioService::class.java).setAction(ACAO_PARAR))
        }

        fun podeIniciar(context: Context) = Permissoes.temFc(context) && Permissoes.temAtividade(context)
    }
}
