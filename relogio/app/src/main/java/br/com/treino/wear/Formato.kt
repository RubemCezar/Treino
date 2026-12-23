package br.com.treino.wear

import java.util.Locale

private val PT_BR: Locale = Locale.forLanguageTag("pt-BR")

/** 75 -> "1:15". */
fun formatarTempo(segundos: Long): String {
    val s = segundos.coerceAtLeast(0)
    return String.format(PT_BR, "%d:%02d", s / 60, s % 60)
}

/** 60.0 -> "60 kg"; 62.5 -> "62,5 kg". */
fun formatarCarga(kg: Double): String =
    if (kg % 1.0 == 0.0) "${kg.toInt()} kg" else String.format(PT_BR, "%.1f kg", kg)
