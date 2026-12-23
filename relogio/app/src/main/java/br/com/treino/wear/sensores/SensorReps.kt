package br.com.treino.wear.sensores

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import br.com.treino.wear.timer.Vibra
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Liga o acelerometro e alimenta o [ContadorReps] enquanto o treinador conta uma serie.
 * Fluxo: iniciar() -> 1,5 s de preparo (vibra "pronto") -> conta (vibra a cada repeticao) -> terminar().
 * Desliga sozinho depois de [LIMITE_MS] para nao deixar o sensor ligado.
 */
object SensorReps {
    data class Estado(val ativo: Boolean = false, val contando: Boolean = false, val reps: Int = 0)

    private val _estado = MutableStateFlow(Estado())
    val estado: StateFlow<Estado> = _estado.asStateFlow()

    private const val PREPARO_MS = 1_500L
    private const val LIMITE_MS = 3 * 60_000L

    private val main = Handler(Looper.getMainLooper())
    private val contador = ContadorReps()
    private var manager: SensorManager? = null
    private var inicioMs = 0L
    private var armado = false
    private var ultimoContado = 0

    private val parar = Runnable { cancelar() }

    private val ouvinte = object : SensorEventListener {
        override fun onSensorChanged(e: SensorEvent) {
            val ctx = contexto ?: return
            val agora = SystemClock.elapsedRealtime()
            if (!armado) {
                if (agora - inicioMs < PREPARO_MS) return
                armado = true
                contador.zerar()
                ultimoContado = 0
                Vibra.pronto(ctx)
                _estado.value = Estado(ativo = true, contando = true, reps = 0)
                return
            }
            contador.amostra(e.timestamp / 1_000_000L, e.values[0].toDouble(), e.values[1].toDouble(), e.values[2].toDouble())
            val n = contador.repeticoes
            if (n != ultimoContado) {
                if (n > ultimoContado) Vibra.toque(ctx)
                ultimoContado = n
                _estado.value = Estado(ativo = true, contando = true, reps = n)
            }
        }

        override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
    }

    private var contexto: Context? = null

    /** @return false se o aparelho nao tem acelerometro. */
    fun iniciar(context: Context): Boolean {
        if (_estado.value.ativo) return true
        val app = context.applicationContext
        val sm = app.getSystemService(SensorManager::class.java)
        val acel = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) ?: return false
        contexto = app
        manager = sm
        armado = false
        inicioMs = SystemClock.elapsedRealtime()
        _estado.value = Estado(ativo = true, contando = false, reps = 0)
        sm.registerListener(ouvinte, acel, SensorManager.SENSOR_DELAY_GAME)
        main.postDelayed(parar, LIMITE_MS)
        return true
    }

    /** Para e devolve as repeticoes contadas (0 se nao chegou a contar). */
    fun terminar(): Int {
        val n = _estado.value.reps
        cancelar()
        return n
    }

    fun cancelar() {
        main.removeCallbacks(parar)
        manager?.unregisterListener(ouvinte)
        manager = null
        _estado.value = Estado()
    }
}
