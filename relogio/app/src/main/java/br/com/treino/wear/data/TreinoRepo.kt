package br.com.treino.wear.data

import android.content.Context
import br.com.treino.wear.sync.PhoneSync
import com.google.android.gms.wearable.DataMap
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.util.UUID

/**
 * Offline-first: a serie e gravada no Room primeiro e so depois entregue ao Data Layer.
 * Series nao entregues (Play Services indisponivel, etc.) ficam pendentes e sao reenviadas.
 * A lista de exercicios vem da casca (treino em andamento no site) e fica em cache no Room.
 */
class TreinoRepo(
    private val context: Context,
    private val scope: CoroutineScope,
) {
    private val dao = TreinoDb.criar(context).dao()
    private val mutex = Mutex()

    val exercicios: Flow<List<ExercicioEntity>> = dao.exercicios()
    val estado: Flow<EstadoEntity?> = dao.estado()

    fun ultima(exercicioId: String): Flow<SerieEntity?> = dao.ultima(exercicioId)

    suspend fun registrar(exercicio: ExercicioEntity, cargaKg: Double, reps: Int) {
        dao.inserirSerie(
            SerieEntity(
                uuid = UUID.randomUUID().toString(),
                exercicioId = exercicio.id,
                exercicio = exercicio.nome,
                cargaKg = cargaKg,
                reps = reps,
                timestamp = System.currentTimeMillis(),
            ),
        )
        dao.incrementarFeitas(exercicio.id)
        sincronizar()
    }

    /** Cardio terminado no relogio: grava (offline-first) e entrega ao Data Layer. */
    suspend fun registrarCardio(tipo: String, minutos: Int, inicioMs: Long, fcMedia: Int, fcMax: Int, fcMin: Int) {
        dao.inserirCardio(
            CardioEntity(
                uuid = UUID.randomUUID().toString(),
                tipo = tipo, minutos = minutos, timestamp = inicioMs,
                fcMedia = fcMedia, fcMax = fcMax, fcMin = fcMin,
            ),
        )
        sincronizar()
    }

    suspend fun sincronizar() = mutex.withLock {
        for (serie in dao.pendentes()) {
            if (PhoneSync.enviar(context, serie)) dao.marcarEnviada(serie.uuid) else break
        }
        for (cardio in dao.cardiosPendentes()) {
            if (PhoneSync.enviarCardio(context, cardio)) dao.marcarCardioEnviado(cardio.uuid) else break
        }
    }

    fun sincronizarEmBackground() {
        scope.launch { sincronizar() }
    }

    /** Aplica o DataItem /treino/exercicios da casca. */
    suspend fun aplicarTreinoDoCelular(dados: DataMap) {
        val lista = dados.getDataMapArrayList("lista").orEmpty().mapIndexedNotNull { i, m ->
            val id = m.getString("id") ?: return@mapIndexedNotNull null
            ExercicioEntity(
                id = id,
                nome = m.getString("nome").orEmpty().ifBlank { id },
                descansoSeg = m.getInt("descansoSeg"),
                feitas = m.getInt("feitas"),
                total = m.getInt("total"),
                ordem = i,
                sugCarga = m.getDouble("sugCarga"),
                sugReps = m.getInt("sugReps"),
            )
        }
        dao.substituirTreino(
            EstadoEntity(ativo = dados.getBoolean("ativo") && lista.isNotEmpty(), treino = dados.getString("treino").orEmpty()),
            lista,
        )
    }

    /** Ao abrir: le o ultimo treino que a casca publicou (cobre reinstalacao / evento perdido). */
    fun lerTreinoPublicado() {
        scope.launch { PhoneSync.lerTreinoPublicado(context)?.let { aplicarTreinoDoCelular(it) } }
    }
}
