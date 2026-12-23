package br.com.treino.wear

import br.com.treino.wear.sensores.ContadorReps
import kotlin.math.PI
import kotlin.math.sin
import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ContadorRepsTest {

    private fun perto(esperado: Int, obtido: Int, msg: String = "") =
        assertTrue("$msg esperado $esperado (+-1), obtido $obtido", kotlin.math.abs(esperado - obtido) <= 1)

    /** Simula [reps] repeticoes de [periodoS] s a 50 Hz, com gravidade no eixo z e ruido. */
    private fun simular(
        reps: Int, periodoS: Double, amplitude: Double, ruido: Double = 0.15,
        eixo: Int = 0, pausaAntesS: Double = 0.0,
    ): Int {
        val c = ContadorReps()
        val rnd = Random(42)
        val passo = 20L // 50 Hz
        var t = 0L
        val total = ((pausaAntesS + reps * periodoS) * 1000).toLong()
        while (t < total) {
            val s = t / 1000.0
            val mov = if (s < pausaAntesS) 0.0 else amplitude * sin(2 * PI * (s - pausaAntesS) / periodoS)
            val a = doubleArrayOf(0.0, 0.0, 9.81)
            a[eixo] += mov
            c.amostra(t, a[0] + rnd.nextDouble(-ruido, ruido), a[1] + rnd.nextDouble(-ruido, ruido), a[2] + rnd.nextDouble(-ruido, ruido))
            t += passo
        }
        return c.repeticoes
    }

    @Test fun dezRepeticoesLentas() {
        perto(10, simular(reps = 10, periodoS = 3.0, amplitude = 4.0))
    }

    @Test fun doze_repeticoes_ritmo_normal() {
        perto(12, simular(reps = 12, periodoS = 2.0, amplitude = 5.0))
    }

    @Test fun funcionaEmQualquerEixo() {
        for (eixo in 0..2) perto(8, simular(reps = 8, periodoS = 2.5, amplitude = 4.0, eixo = eixo))
    }

    @Test fun repeticoesRapidas() {
        perto(15, simular(reps = 15, periodoS = 1.2, amplitude = 4.0))
    }

    @Test fun poucaAmplitudeNaoContaTremor() {
        assertEquals(0, simular(reps = 10, periodoS = 2.0, amplitude = 0.4))
    }

    @Test fun paradoNaoConta() {
        assertEquals(0, simular(reps = 0, periodoS = 2.0, amplitude = 0.0, pausaAntesS = 20.0))
    }

    @Test fun pausaAntesDeComecarNaoAtrapalha() {
        perto(10, simular(reps = 10, periodoS = 2.5, amplitude = 4.0, pausaAntesS = 6.0))
    }

    @Test fun zerarComecaDeNovo() {
        val c = ContadorReps()
        for (i in 0..400) {
            val t = i * 20L
            c.amostra(t, 3 * sin(2 * PI * t / 2000.0), 0.0, 9.81)
        }
        assertTrue(c.repeticoes > 0)
        c.zerar()
        assertEquals(0, c.repeticoes)
    }
}
