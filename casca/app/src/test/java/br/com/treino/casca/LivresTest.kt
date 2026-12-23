package br.com.treino.casca

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.LocalDate

class LivresTest {
    private val quarta = LocalDate.of(2026, 12, 23)   // a segunda e 21/12
    private fun semana(n: Int, limite: Int, dia: String = "2026-12-21") = Livres.Semana(dia, n, limite)

    @Test fun `mostra n de limite`() {
        assertEquals("Livres: 1 de 2", Livres.texto(semana(1, 2), quarta))
        assertEquals("Livres: 3 de 2", Livres.texto(semana(3, 2), quarta))
    }

    @Test fun `limite zero mostra so n`() {
        assertEquals("Livres: 4", Livres.texto(semana(4, 0), quarta))
    }

    @Test fun `semana passada conta zero e mantem o limite`() {
        assertEquals("Livres: 0 de 2", Livres.texto(semana(2, 2, "2026-12-14"), quarta))
    }

    @Test fun `domingo ainda e a semana da segunda anterior`() {
        assertEquals("Livres: 1", Livres.texto(semana(1, 0), LocalDate.of(2026, 12, 27)))
        assertEquals("Livres: 0", Livres.texto(semana(1, 0), LocalDate.of(2026, 12, 28)))
    }

    @Test fun `sem mensagem ainda mostra zero`() {
        assertEquals("Livres: 0", Livres.texto(null, quarta))
    }

    @Test fun `mensagem invalida e ignorada e negativos viram zero`() {
        assertNull(Livres.deJson(JSONObject("""{"n":1}""")))
        assertNull(Livres.deJson(JSONObject("""{"semana":"ontem","n":1}""")))
        assertEquals(semana(0, 0), Livres.deJson(JSONObject("""{"semana":"2026-12-21","n":-3,"limite":-1}""")))
    }
}
