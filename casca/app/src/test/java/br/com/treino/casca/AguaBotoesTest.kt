package br.com.treino.casca

import org.junit.Assert.assertEquals
import org.junit.Test

class AguaBotoesTest {
    @Test fun `troca vale so na posicao editada`() {
        assertEquals(listOf(750, 300), Agua.aplicarEdicoes(listOf(200, 300), mapOf(0 to 750)))
    }

    @Test fun `troca sai quando a pagina reflete ou a posicao some`() {
        assertEquals(mapOf(1 to 400), Agua.pendentes(mapOf(0 to 750, 1 to 400, 7 to 100), listOf(750, 300)))
    }
}
