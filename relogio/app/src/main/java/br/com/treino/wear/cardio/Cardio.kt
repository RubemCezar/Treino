package br.com.treino.wear.cardio

import androidx.health.services.client.data.ExerciseType
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** Modalidade de cardio: o [nome] e o do site (lista CARDIOS do index.html). */
data class Modalidade(val nome: String, val tipo: ExerciseType)

val MODALIDADES = listOf(
    Modalidade("Esteira", ExerciseType.RUNNING_TREADMILL),
    Modalidade("Caminhada inclinada", ExerciseType.WALKING),
    Modalidade("Bicicleta ergométrica", ExerciseType.BIKING_STATIONARY),
    Modalidade("Elíptico", ExerciseType.ELLIPTICAL),
    Modalidade("Remo ergômetro", ExerciseType.ROWING_MACHINE),
    Modalidade("Escada simulador", ExerciseType.STAIR_CLIMBING_MACHINE),
    Modalidade("Corrida na rua", ExerciseType.RUNNING),
    Modalidade("Caminhada", ExerciseType.WALKING),
    Modalidade("Ciclismo na rua", ExerciseType.BIKING),
)

/** Acumula as leituras de frequencia cardiaca de uma sessao. */
class EstatisticaFc {
    private var soma = 0L
    private var n = 0
    var minima = 0; private set
    var maxima = 0; private set

    fun adicionar(bpm: Int) {
        if (bpm !in 30..230) return   // leitura impossivel (sensor solto)
        soma += bpm
        n++
        minima = if (n == 1) bpm else minOf(minima, bpm)
        maxima = maxOf(maxima, bpm)
    }

    /** 0 se nao houve nenhuma leitura. */
    val media: Int get() = if (n == 0) 0 else Math.round(soma.toDouble() / n).toInt()
    val leituras: Int get() = n
}

/** Estado da sessao de cardio, visto pela tela. Quem escreve e o [CardioService]. */
object CardioSessao {
    data class Estado(
        val ativa: Boolean = false,
        val iniciando: Boolean = false,
        val tipo: String = "",
        /** Inicio em relogio de parede (vira o horario do registro no site). */
        val inicioParedeMs: Long = 0L,
        /** Inicio em elapsedRealtime (para o cronometro da tela). */
        val inicioMs: Long = 0L,
        val erro: String? = null,
    )

    /** Resultado da ultima sessao terminada, mostrado ate o usuario dispensar. */
    data class Resumo(val tipo: String, val minutos: Int, val fcMedia: Int, val fcMax: Int, val descartado: Boolean)

    private val _estado = MutableStateFlow(Estado())
    val estado: StateFlow<Estado> = _estado.asStateFlow()

    private val _resumo = MutableStateFlow<Resumo?>(null)
    val resumo: StateFlow<Resumo?> = _resumo.asStateFlow()

    internal fun definir(e: Estado) { _estado.value = e }
    internal fun definirResumo(r: Resumo?) { _resumo.value = r }
    fun dispensarResumo() { _resumo.value = null }
    fun dispensarErro() { if (!_estado.value.ativa) _estado.value = Estado() }
}
