package br.com.treino.wear.treino

import android.content.Context
import android.content.Intent
import android.util.Log
import kotlinx.coroutines.flow.MutableStateFlow

/**
 * Estado compartilhado do "treino em andamento" no relogio: limite de duracao (esquecimento) e o
 * pedido de abrir a lista de exercicios (vindo da Ongoing Activity).
 */
object TreinoAtivo {
    private const val TAG = "TreinoAtivo"
    private const val PREFS = "treino_ativo"
    private const val CHAVE_INICIO = "inicio"

    /** Treino esquecido aberto: depois disso a tela deixa de ficar acesa e o servico nao religa sozinho. */
    const val LIMITE_MS = 4L * 60 * 60 * 1000

    /** Extra do toque na Ongoing Activity: abre direto na lista de exercicios. */
    const val EXTRA_ABRIR = "abrir"
    const val ABRIR_EXERCICIOS = "exercicios"

    /** true = a tela deve navegar para a lista de exercicios (consumido por quem navega). */
    val pedirExercicios = MutableStateFlow(false)

    /** Dentro do limite? [inicio] 0 = ainda nao marcado. Pura, para teste. */
    fun dentroDoLimite(inicio: Long, agora: Long): Boolean = inicio <= 0L || agora - inicio < LIMITE_MS

    /**
     * A Ongoing Activity conta na base de SystemClock.elapsedRealtime(), nao em horario de parede.
     * Converte o inicio real ([inicioParedeMs]) para essa base. Inicio ausente ou no futuro = agora.
     */
    fun baseCronometro(inicioParedeMs: Long, agoraParedeMs: Long, agoraElapsedMs: Long): Long {
        if (inicioParedeMs <= 0L || inicioParedeMs > agoraParedeMs) return agoraElapsedMs
        return agoraElapsedMs - (agoraParedeMs - inicioParedeMs)
    }

    private fun prefs(c: Context) = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** Marca o inicio na primeira chamada e devolve o instante de inicio do treino. */
    @Synchronized
    fun marcarInicio(c: Context, agora: Long = System.currentTimeMillis()): Long {
        val p = prefs(c)
        val atual = p.getLong(CHAVE_INICIO, 0L)
        if (atual > 0L) return atual
        p.edit().putLong(CHAVE_INICIO, agora).apply()
        return agora
    }

    fun inicio(c: Context): Long = prefs(c).getLong(CHAVE_INICIO, 0L)

    /** Treino acabou: esquece o inicio (o proximo comeca do zero). */
    fun limpar(c: Context) { prefs(c).edit().remove(CHAVE_INICIO).apply() }

    fun podeManter(c: Context, agora: Long = System.currentTimeMillis()): Boolean = dentroDoLimite(inicio(c), agora)

    /** Liga o servico do treino se ainda valer. Nunca derruba o app se o sistema negar (start em segundo plano). */
    fun garantirServico(c: Context) {
        if (!podeManter(c)) return
        try {
            c.startForegroundService(Intent(c, TreinoAtivoService::class.java))
        } catch (e: Exception) {
            Log.w(TAG, "Sistema nao deixou iniciar o servico do treino agora", e)
        }
    }
}
