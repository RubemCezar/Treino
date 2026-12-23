package br.com.treino.casca

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FilaSeriesTest {
    private class Memoria : Armazem {
        var valor: String? = null
        override fun ler() = valor
        override fun gravar(valor: String) { this.valor = valor }
    }

    private var relogio = 1_000_000_000L
    private fun serie(uuid: String, ts: Long = relogio) =
        SerieRelogio(uuid, "supino-reto", "Supino reto", 62.5, 10, ts)

    @Test fun dedupePorUuid() {
        val f = FilaSeries(Memoria(), { relogio })
        assertTrue(f.adicionar(serie("a")))
        assertFalse(f.adicionar(serie("a")))
        assertEquals(1, f.itens().size)
    }

    @Test fun confirmadaNaoVoltaMesmoSeReenviada() {
        val f = FilaSeries(Memoria(), { relogio })
        f.adicionar(serie("a"))
        f.remover(listOf("a"))
        assertEquals(0, f.itens().size)
        assertFalse(f.adicionar(serie("a")))
    }

    @Test fun persisteEntreInstancias() {
        val m = Memoria()
        FilaSeries(m, { relogio }).adicionar(serie("a"))
        val f2 = FilaSeries(m, { relogio })
        assertEquals(listOf("a"), f2.itens().map { it.uuid })
        assertFalse(f2.adicionar(serie("a")))
    }

    @Test fun descartaSeriesVelhas() {
        val f = FilaSeries(Memoria(), { relogio }, validadeMs = 1000)
        f.adicionar(serie("velha", ts = relogio - 5000))
        f.adicionar(serie("nova", ts = relogio))
        assertEquals(listOf("nova"), f.itens().map { it.uuid })
    }

    @Test fun jsonTemOsCamposDoContrato() {
        val f = FilaSeries(Memoria(), { relogio })
        f.adicionar(serie("a"))
        val o = org.json.JSONArray(f.itensJson()).getJSONObject(0)
        assertEquals("supino-reto", o.getString("exId"))
        assertEquals(62.5, o.getDouble("cargaKg"), 0.0)
        assertEquals(10, o.getInt("reps"))
    }
}
