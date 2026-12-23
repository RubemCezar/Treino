package br.com.treino.wear.sensores

import kotlin.math.abs
import kotlin.math.max

/**
 * Conta repeticoes a partir do acelerometro do pulso (valores em m/s², com gravidade).
 *
 * Ideia: durante a serie o pulso sobe e desce, e cada eixo do acelerometro oscila em volta de uma
 * media lenta. Cada eixo tem um disparador com histerese: "entrada" na zona alta ou baixa conta
 * como meio ciclo. Uma repeticao = ida + volta = 2 entradas, arredondado para cima (uma ida sem
 * volta no fim da serie ainda conta). Vale o eixo que mais se mexeu, entao nao importa em que
 * posicao o relogio esta no pulso nem qual e o movimento (rosca, supino, agachamento...).
 *
 * E uma estimativa: quem confirma o numero e quem treina (o relogio so preenche o campo).
 */
class ContadorReps(
    /** Variacao minima (m/s²) em torno da media para o movimento valer como repeticao. */
    private val amplitudeMinima: Double = 1.6,
    /** Corte do filtro que tira o tremor (Hz). */
    private val corteRapidoHz: Double = 2.5,
    /** Corte do filtro que acompanha a media (Hz): bem abaixo do ritmo das repeticoes. */
    private val corteLentoHz: Double = 0.07,
    /** Intervalo minimo entre duas entradas de zona (ms): meio ciclo mais curto que isso e ruido. */
    private val intervaloMinimoMs: Long = 280,
) {
    private class Eixo {
        var rapido = 0.0
        var lento = 0.0
        var zona = 0          // -1 baixa, 0 neutra/desconhecida, +1 alta
        var entradas = 0
        var ultimaEntradaMs = -1_000_000L   // (nao Long.MIN_VALUE: a subtracao estoura)
        var envoltoria = 0.0  // maior desvio recente (decai devagar)
        var soma2 = 0.0       // energia total, para escolher o eixo dominante
    }

    private val eixos = Array(3) { Eixo() }
    private var iniciado = false
    private var ultimoMs = 0L

    /** Repeticoes contadas ate agora. */
    val repeticoes: Int get() = (dominante().entradas + 1) / 2

    /** Entrada de uma amostra. [tMs] em milissegundos (qualquer origem monotonica). */
    fun amostra(tMs: Long, x: Double, y: Double, z: Double) {
        val v = doubleArrayOf(x, y, z)
        if (!iniciado) {
            iniciado = true
            ultimoMs = tMs
            for (i in 0..2) { eixos[i].rapido = v[i]; eixos[i].lento = v[i] }
            return
        }
        val dt = ((tMs - ultimoMs) / 1000.0).coerceIn(0.001, 0.2)
        ultimoMs = tMs
        val aR = alfa(corteRapidoHz, dt)
        val aL = alfa(corteLentoHz, dt)
        for (i in 0..2) {
            val e = eixos[i]
            e.rapido += aR * (v[i] - e.rapido)
            e.lento += aL * (v[i] - e.lento)
            val desvio = e.rapido - e.lento
            e.soma2 += desvio * desvio * dt
            e.envoltoria = max(abs(desvio), e.envoltoria - dt * 0.4)
            // Limiar adaptativo: metade da envoltoria, mas nunca abaixo do minimo (ignora tremor).
            val limiar = max(amplitudeMinima / 2, e.envoltoria * 0.5)
            val zona = when {
                desvio > limiar -> 1
                desvio < -limiar -> -1
                else -> e.zona
            }
            if (zona != e.zona) {
                // A primeira zona (zona == 0) conta como a entrada que abre o ciclo.
                if (tMs - e.ultimaEntradaMs >= intervaloMinimoMs) {
                    e.entradas++
                    e.ultimaEntradaMs = tMs
                }
                e.zona = zona
            }
        }
    }

    fun zerar() {
        iniciado = false
        for (i in eixos.indices) eixos[i] = Eixo()
    }

    private fun dominante(): Eixo = eixos.maxBy { it.soma2 }

    private fun alfa(corteHz: Double, dt: Double): Double {
        val rc = 1.0 / (2 * Math.PI * corteHz)
        return dt / (rc + dt)
    }
}
