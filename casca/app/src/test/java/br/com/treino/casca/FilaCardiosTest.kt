package br.com.treino.casca

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FilaCardiosTest {
    private class Memoria : Armazem {
        var valor: String? = null
        override fun ler() = valor
        override fun gravar(valor: String) { this.valor = valor }
    }

    private var relogio = 1_000_000_000L
    private fun cardio(uuid: String, ts: Long = relogio) = CardioRelogio(uuid, "Esteira", 32, ts, 131, 158, 96)

    @Test fun dedupeEPersiste() {
        val m = Memoria()
        val f = FilaCardios(m, { relogio })
        assertTrue(f.adicionar(cardio("a")))
        assertFalse(f.adicionar(cardio("a")))
        val f2 = FilaCardios(m, { relogio })
        assertEquals(listOf("a"), f2.itens().map { it.uuid })
        f2.remover(listOf("a"))
        assertFalse(f2.adicionar(cardio("a")))   // confirmado nao volta
    }

    @Test fun cardioAntigoValeDias() {
        val f = FilaCardios(Memoria(), { relogio })
        f.adicionar(cardio("tres-dias", ts = relogio - 3L * 24 * 3600 * 1000))
        f.adicionar(cardio("tres-semanas", ts = relogio - 21L * 24 * 3600 * 1000))
        assertEquals(listOf("tres-dias"), f.itens().map { it.uuid })
    }

    @Test fun jsonTemOsCamposDoContrato() {
        val f = FilaCardios(Memoria(), { relogio })
        f.adicionar(cardio("a"))
        val o = org.json.JSONArray(f.itensJson()).getJSONObject(0)
        assertEquals("Esteira", o.getString("tipo"))
        assertEquals(32, o.getInt("min"))
        assertEquals(131, o.getInt("fcMedia"))
        assertEquals(158, o.getInt("fcMax"))
        assertEquals(96, o.getInt("fcMin"))
    }
}
