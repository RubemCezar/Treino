package br.com.treino.wear

import org.junit.Assert.assertEquals
import org.junit.Test

class FormatoTest {
    @Test fun tempo() {
        assertEquals("1:30", formatarTempo(90))
        assertEquals("0:05", formatarTempo(5))
        assertEquals("0:00", formatarTempo(-3))
        assertEquals("10:00", formatarTempo(600))
    }

    @Test fun carga() {
        assertEquals("60 kg", formatarCarga(60.0))
        assertEquals("62,5 kg", formatarCarga(62.5))
        assertEquals("0 kg", formatarCarga(0.0))
    }
}
