package br.com.treino.wear.treino

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.wear.ongoing.OngoingActivity
import androidx.wear.ongoing.Status
import br.com.treino.wear.MainActivity
import br.com.treino.wear.R
import br.com.treino.wear.TreinoApp
import br.com.treino.wear.sensores.FcAoVivo
import br.com.treino.wear.sensores.FcEnvio
import br.com.treino.wear.sensores.Permissoes
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Servico do treino em andamento (liga quando a casca publica um treino ativo, desliga quando ele acaba):
 *  - Ongoing Activity: o treino aparece no mostrador/recentes e o toque abre direto na lista de exercicios;
 *  - frequencia cardiaca medida e enviada ao celular MESMO com a tela apagada ou o app em segundo plano;
 *  - limite de [TreinoAtivo.LIMITE_MS] para nao ficar ligado se o treino for esquecido aberto.
 * Custo: bateria (sensor de FC + CPU acordada durante o treino), aceito pelo usuario.
 */
class TreinoAtivoService : Service() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var coletor: Job? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var inicio = 0L
    private var nomeTreino = ""

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CANAL, "Treino em andamento", NotificationManager.IMPORTANCE_LOW),
        )
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        inicio = TreinoAtivo.marcarInicio(this)
        val tipo = if (Build.VERSION.SDK_INT >= 34) {
            // "saude" exige a permissao de FC ja concedida; sem ela cai no tipo generico (so a Ongoing Activity).
            if (Permissoes.temFc(this)) ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH else ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
        } else 0
        // Se o tipo "saude" for negado, tenta o generico: sem startForeground o sistema derruba o app.
        val entrou = entrarEmPrimeiroPlano(tipo) ||
            (Build.VERSION.SDK_INT >= 34 && entrarEmPrimeiroPlano(ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE))
        if (!entrou) {
            stopSelf()
            return START_NOT_STICKY
        }

        if (coletor == null) {
            val app = application as TreinoApp
            segurarCpu()
            FcAoVivo.iniciar(this, FcAoVivo.DONO_TREINO)
            coletor = scope.launch {
                launch { FcEnvio.rodar(this@TreinoAtivoService, app.repo.estado) }
                launch {
                    app.repo.estado.collect { e ->
                        if (e?.ativo != true) {
                            TreinoAtivo.limpar(this@TreinoAtivoService)
                            encerrar()
                        } else if (e.treino != nomeTreino) {
                            nomeTreino = e.treino
                            getSystemService(NotificationManager::class.java).notify(ID, notificacao())
                        }
                    }
                }
                launch {
                    // Esquecido aberto: para sozinho (a tela tambem deixa de ficar acesa).
                    delay((inicio + TreinoAtivo.LIMITE_MS - System.currentTimeMillis()).coerceAtLeast(0))
                    encerrar()
                }
            }
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        FcAoVivo.parar(this, FcAoVivo.DONO_TREINO)
        soltarCpu()
        scope.cancel()   // FcEnvio descarrega o que sobrou ao ser cancelado
        super.onDestroy()
    }

    private fun entrarEmPrimeiroPlano(tipo: Int): Boolean = try {
        ServiceCompat.startForeground(this, ID, notificacao(), tipo)
        true
    } catch (e: Exception) {
        Log.w("TreinoAtivo", "Sistema negou o servico em primeiro plano (tipo $tipo)", e)
        false
    }

    private fun encerrar() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    /** Com a tela apagada o CPU dorme e o sensor/envio atrasam; segura so durante o treino, com limite. */
    private fun segurarCpu() {
        soltarCpu()
        wakeLock = getSystemService(PowerManager::class.java)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "treino:ativo")
            .apply { acquire(TreinoAtivo.LIMITE_MS) }
    }

    private fun soltarCpu() {
        wakeLock?.takeIf { it.isHeld }?.release()
        wakeLock = null
    }

    private fun abrirListaDeExercicios(): PendingIntent = PendingIntent.getActivity(
        this, 3,
        Intent(this, MainActivity::class.java)
            .putExtra(TreinoAtivo.EXTRA_ABRIR, TreinoAtivo.ABRIR_EXERCICIOS)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    private fun notificacao(): Notification {
        val builder = NotificationCompat.Builder(this, CANAL)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle("Treino")
            .setContentText(nomeTreino.ifBlank { "em andamento" })
            .setCategory(NotificationCompat.CATEGORY_WORKOUT)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setUsesChronometer(true)
            .setShowWhen(true)
            .setWhen(inicio)
            .setContentIntent(abrirListaDeExercicios())

        OngoingActivity.Builder(this, ID, builder)
            .setStaticIcon(R.drawable.ic_stat)
            .setTouchIntent(abrirListaDeExercicios())
            .setStatus(
                Status.Builder()
                    .addTemplate("Treino #tempo#")
                    .addPart("tempo", Status.StopwatchPart(
                        TreinoAtivo.baseCronometro(inicio, System.currentTimeMillis(), SystemClock.elapsedRealtime()),
                    ))
                    .build(),
            )
            .build()
            .apply(this)

        return builder.build()
    }

    companion object {
        private const val CANAL = "treino_ativo"
        private const val ID = 3   // 1 e 2 sao do descanso
    }
}
