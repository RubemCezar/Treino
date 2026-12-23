package br.com.treino.casca

import android.content.Context

/** Singletons simples da casca (filas persistentes + envio ao relogio). */
object Casca {
    const val URL_SITE = "https://rubemcezar.github.io/Treino/"
    const val ORIGEM_SITE = "https://rubemcezar.github.io"

    const val PATH_SERIE = "/treino/serie"
    const val PATH_CARDIO = "/treino/cardio"
    const val PATH_EXERCICIOS = "/treino/exercicios"
    const val PATH_FC = "/treino/fc"

    @Volatile private var _fila: Fila<SerieRelogio>? = null
    @Volatile private var _filaCardio: Fila<CardioRelogio>? = null
    @Volatile private var _filaAgua: Fila<AguaItem>? = null

    private fun armazem(context: Context, nome: String) = object : Armazem {
        private val prefs = context.applicationContext.getSharedPreferences(nome, Context.MODE_PRIVATE)
        override fun ler(): String? = prefs.getString("dados", null)
        override fun gravar(valor: String) { prefs.edit().putString("dados", valor).apply() }
    }

    fun fila(context: Context): Fila<SerieRelogio> = _fila ?: synchronized(this) {
        _fila ?: FilaSeries(armazem(context, "fila")).also { _fila = it }
    }

    fun filaCardio(context: Context): Fila<CardioRelogio> = _filaCardio ?: synchronized(this) {
        _filaCardio ?: FilaCardios(armazem(context, "fila_cardio")).also { _filaCardio = it }
    }

    fun filaAgua(context: Context): Fila<AguaItem> = _filaAgua ?: synchronized(this) {
        _filaAgua ?: FilaAgua(armazem(context, "fila_agua")).also { _filaAgua = it }
    }
}
