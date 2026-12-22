package br.com.treino.casca

import org.json.JSONArray
import org.json.JSONObject

/** Item que o relogio manda e a casca guarda ate a pagina confirmar. */
interface ItemFila {
    val uuid: String
    val timestamp: Long
    fun toJson(): JSONObject
}

data class SerieRelogio(
    override val uuid: String,
    val exercicioId: String,
    val exercicio: String,
    val cargaKg: Double,
    val reps: Int,
    override val timestamp: Long,
) : ItemFila {
    override fun toJson(): JSONObject = JSONObject()
        .put("uuid", uuid)
        .put("exId", exercicioId)
        .put("exercicio", exercicio)
        .put("cargaKg", cargaKg)
        .put("reps", reps)
        .put("timestamp", timestamp)

    companion object {
        fun fromJson(o: JSONObject) = SerieRelogio(
            uuid = o.getString("uuid"),
            exercicioId = o.getString("exId"),
            exercicio = o.optString("exercicio"),
            cargaKg = o.getDouble("cargaKg"),
            reps = o.getInt("reps"),
            timestamp = o.getLong("timestamp"),
        )
    }
}

/** Cardio feito no relogio. [timestamp] e o inicio; fc* = 0 quando nao houve leitura de frequencia cardiaca. */
data class CardioRelogio(
    override val uuid: String,
    val tipo: String,
    val min: Int,
    override val timestamp: Long,
    val fcMedia: Int,
    val fcMax: Int,
    val fcMin: Int,
) : ItemFila {
    override fun toJson(): JSONObject = JSONObject()
        .put("uuid", uuid)
        .put("tipo", tipo)
        .put("min", min)
        .put("timestamp", timestamp)
        .put("fcMedia", fcMedia)
        .put("fcMax", fcMax)
        .put("fcMin", fcMin)

    companion object {
        fun fromJson(o: JSONObject) = CardioRelogio(
            uuid = o.getString("uuid"),
            tipo = o.getString("tipo"),
            min = o.getInt("min"),
            timestamp = o.getLong("timestamp"),
            fcMedia = o.optInt("fcMedia"),
            fcMax = o.optInt("fcMax"),
            fcMin = o.optInt("fcMin"),
        )
    }
}

/** Onde a fila persiste (SharedPreferences no app; memoria nos testes). */
interface Armazem {
    fun ler(): String?
    fun gravar(valor: String)
}

/**
 * Fila de itens vindos do relogio e ainda nao confirmados pela pagina.
 * - Dedupe por uuid (inclusive de itens ja confirmados, em [vistos]).
 * - Itens com mais de [validadeMs] sao descartados: evita aplicar uma serie velha a outro treino.
 */
class Fila<T : ItemFila>(
    private val armazem: Armazem,
    private val lerItem: (JSONObject) -> T,
    private val agora: () -> Long = System::currentTimeMillis,
    private val validadeMs: Long = 24L * 60 * 60 * 1000,
    private val maxVistos: Int = 500,
) {
    private var pendentes = mutableListOf<T>()
    private var vistos = ArrayDeque<String>()

    init {
        runCatching {
            val raiz = JSONObject(armazem.ler() ?: "{}")
            raiz.optJSONArray("fila")?.let { a -> for (i in 0 until a.length()) pendentes += lerItem(a.getJSONObject(i)) }
            raiz.optJSONArray("vistos")?.let { a -> for (i in 0 until a.length()) vistos.addLast(a.getString(i)) }
        }
    }

    /** @return false se o uuid ja era conhecido. */
    @Synchronized
    fun adicionar(s: T): Boolean {
        if (s.uuid in vistos || pendentes.any { it.uuid == s.uuid }) return false
        pendentes += s
        marcarVisto(s.uuid)
        persistir()
        return true
    }

    @Synchronized
    fun remover(uuids: Collection<String>): Boolean {
        val mudou = pendentes.removeAll { it.uuid in uuids }
        if (mudou) persistir()
        return mudou
    }

    /** Pendentes validos, do mais antigo para o mais novo. */
    @Synchronized
    fun itens(): List<T> {
        val limite = agora() - validadeMs
        if (pendentes.removeAll { it.timestamp < limite }) persistir()
        return pendentes.sortedBy { it.timestamp }
    }

    fun itensJson(): String = JSONArray().also { a -> itens().forEach { a.put(it.toJson()) } }.toString()

    private fun marcarVisto(uuid: String) {
        vistos.addLast(uuid)
        while (vistos.size > maxVistos) vistos.removeFirst()
    }

    private fun persistir() {
        val raiz = JSONObject()
            .put("fila", JSONArray().also { a -> pendentes.forEach { a.put(it.toJson()) } })
            .put("vistos", JSONArray(vistos.toList()))
        armazem.gravar(raiz.toString())
    }
}

/** Fila das series do relogio (valem 24 h). */
@Suppress("FunctionName")
fun FilaSeries(
    armazem: Armazem,
    agora: () -> Long = System::currentTimeMillis,
    validadeMs: Long = 24L * 60 * 60 * 1000,
    maxVistos: Int = 500,
): Fila<SerieRelogio> = Fila(armazem, { SerieRelogio.fromJson(it) }, agora, validadeMs, maxVistos)

/** Fila dos cardios do relogio: tem horario proprio, entao podem esperar dias ate a pagina abrir. */
@Suppress("FunctionName")
fun FilaCardios(
    armazem: Armazem,
    agora: () -> Long = System::currentTimeMillis,
    validadeMs: Long = 14L * 24 * 60 * 60 * 1000,
    maxVistos: Int = 200,
): Fila<CardioRelogio> = Fila(armazem, { CardioRelogio.fromJson(it) }, agora, validadeMs, maxVistos)
