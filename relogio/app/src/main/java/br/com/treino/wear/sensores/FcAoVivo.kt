package br.com.treino.wear.sensores

import android.content.Context
import android.util.Log
import androidx.health.services.client.HealthServices
import androidx.health.services.client.MeasureCallback
import androidx.health.services.client.data.Availability
import androidx.health.services.client.data.DataPointContainer
import androidx.health.services.client.data.DataType
import androidx.health.services.client.data.DeltaDataType
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlin.math.roundToInt

/**
 * Frequencia cardiaca ao vivo. Na musculacao vem do MeasureClient; no cardio vem do ExerciseClient,
 * que publica aqui com [publicar].
 *
 * A medicao fica ligada enquanto houver algum "dono": a tela do app ([DONO_TELA]) e/ou o servico do
 * treino em andamento ([DONO_TREINO], que mede mesmo com a tela apagada). Cada um liga e desliga o seu;
 * o sensor so desliga quando o ultimo dono sai.
 */
object FcAoVivo {
    private const val TAG = "FcAoVivo"
    const val DONO_TELA = "tela"
    const val DONO_TREINO = "treino"

    private val _bpm = MutableStateFlow<Int?>(null)
    val bpm: StateFlow<Int?> = _bpm.asStateFlow()

    private var callback: MeasureCallback? = null
    private val donos = mutableSetOf<String>()

    fun publicar(bpm: Int?) { _bpm.value = bpm }

    @Synchronized
    fun iniciar(context: Context, dono: String = DONO_TELA) {
        donos += dono
        if (callback != null || !Permissoes.temFc(context)) return
        val cb = object : MeasureCallback {
            override fun onAvailabilityChanged(dataType: DeltaDataType<*, *>, availability: Availability) = Unit
            override fun onDataReceived(data: DataPointContainer) {
                data.getData(DataType.HEART_RATE_BPM).lastOrNull()?.let { _bpm.value = it.value.roundToInt() }
            }
        }
        try {
            HealthServices.getClient(context.applicationContext).measureClient
                .registerMeasureCallback(DataType.HEART_RATE_BPM, cb)
            callback = cb
        } catch (e: Exception) {
            Log.w(TAG, "Nao consegui ligar a frequencia cardiaca", e)
        }
    }

    @Synchronized
    fun parar(context: Context, dono: String = DONO_TELA) {
        donos -= dono
        if (donos.isNotEmpty()) return   // outro dono ainda precisa da medicao
        val cb = callback ?: return
        callback = null
        try {
            HealthServices.getClient(context.applicationContext).measureClient
                .unregisterMeasureCallbackAsync(DataType.HEART_RATE_BPM, cb)
        } catch (e: Exception) {
            Log.w(TAG, "Falha ao desligar a frequencia cardiaca", e)
        }
        _bpm.value = null
    }
}
