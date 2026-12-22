package br.com.treino.casca

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FilaAguaTest {
    private class Memoria : Armazem {
        var texto: String? = null
        override fun ler() = texto
        override fun gravar(valor: String) { texto = valor }
    }

    private val agora = 10_000_000_000L

    @Test fun `item persiste e reaparece depois de reabrir`() {
        val m = Memoria()
        FilaAgua(m, { agora }).adicionar(AguaItem("a", 300, agora - 1_000))
        val reaberta = FilaAgua(m, { agora })
        assertEquals(listOf(300), reaberta.itens().map { it.ml })
    }

    @Test fun `confirmar remove so os uuids dados e avisa se mudou`() {
        val f = FilaAgua(Memoria(), { agora })
        f.adicionar(AguaItem("a", 200, agora - 3))
        f.adicionar(AguaItem("b", 500, agora - 2))
        assertTrue(f.remover(listOf("a")))
        assertFalse(f.remover(listOf("a")))
        assertEquals(listOf("b"), f.itens().map { it.uuid })
    }

    @Test fun `uuid repetido nao entra de novo mesmo depois de confirmado`() {
        val f = FilaAgua(Memoria(), { agora })
        assertTrue(f.adicionar(AguaItem("a", 200, agora - 1)))
        f.remover(listOf("a"))
        assertFalse(f.adicionar(AguaItem("a", 200, agora - 1)))
    }

    @Test fun `item com mais de uma semana e descartado`() {
        val f = FilaAgua(Memoria(), { agora })
        f.adicionar(AguaItem("velho", 200, agora - 8L * 24 * 60 * 60 * 1000))
        f.adicionar(AguaItem("novo", 200, agora - 1_000))
        assertEquals(listOf("novo"), f.itens().map { it.uuid })
    }
}
