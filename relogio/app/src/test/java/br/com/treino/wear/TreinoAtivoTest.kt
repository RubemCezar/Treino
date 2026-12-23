package br.com.treino.wear

import br.com.treino.wear.treino.TreinoAtivo
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TreinoAtivoTest {
    private val hora = 60L * 60 * 1000

    @Test fun `sem inicio marcado vale`() {
        assertTrue(TreinoAtivo.dentroDoLimite(0L, 123_456_789L))
    }

    @Test fun `dentro de quatro horas vale`() {
        val inicio = 1_000_000L
        assertTrue(TreinoAtivo.dentroDoLimite(inicio, inicio + 1 * hora))
        assertTrue(TreinoAtivo.dentroDoLimite(inicio, inicio + 4 * hora - 1))
    }

    @Test fun `passou de quatro horas nao vale (treino esquecido)`() {
        val inicio = 1_000_000L
        assertFalse(TreinoAtivo.dentroDoLimite(inicio, inicio + 4 * hora))
        assertFalse(TreinoAtivo.dentroDoLimite(inicio, inicio + 9 * hora))
    }
}
