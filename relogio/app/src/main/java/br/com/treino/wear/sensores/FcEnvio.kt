package br.com.treino.wear.sensores

import android.content.Context
import android.util.Log
import br.com.treino.wear.cardio.CardioSessao
import br.com.treino.wear.data.EstadoEntity
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

/**
 * Manda as leituras de frequencia cardiaca ao celular, so enquanto ha treino em andamento.
 * Mensagens (MessageClient) em lote a cada [INTERVALO_MS], sem fila: leitura perdida nao faz falta
 * (a pagina guarda a primeira de cada 5 s e ignora o que estiver fora de 30-230 bpm).
 * Contrato: docs/contrato.md, mensagem /treino/fc = [{"timestamp":ms,"bpm":n}, ...].
 */
object FcEnvio {
    const val PATH_FC = "/treino/fc"
    private const val TAG = "FcEnvio"
    private const val INTERVALO_MS = 15_000L
    private const val MAX_LOTE = 40

    private data class Leitura(val timestamp: Long, val bpm: Int)

    /** Roda dentro do servico do treino (com a tela apagada tambem); descarrega o que sobrou ao ser cancelada. */
    suspend fun rodar(context: Context, estado: Flow<EstadoEntity?>) {
        val app = context.applicationContext
        val lote = ArrayList<Leitura>()
        var treinoAtivo = false
        var ultima = 0L
        try {
            coroutineScope {
                launch { estado.collect { treinoAtivo = it?.ativo == true } }
                launch {
                    FcAoVivo.bpm.collect { bpm ->
                        val agora = System.currentTimeMillis()
                        // Cardio tem a sua propria leitura e vira registro proprio, nao entra no treino.
                        if (bpm == null || !treinoAtivo || CardioSessao.estado.value.ativa) return@collect
                        if (bpm !in 30..230 || agora - ultima < 1_000) return@collect
                        ultima = agora
                        synchronized(lote) { if (lote.size < MAX_LOTE) lote += Leitura(agora, bpm) }
                    }
                }
                launch {
                    while (true) {
                        delay(INTERVALO_MS)
                        descarregar(app, lote)
                    }
                }
            }
        } catch (e: CancellationException) {
            withContext(NonCancellable) { descarregar(app, lote) }
            throw e
        }
    }

    private suspend fun descarregar(app: Context, lote: MutableList<Leitura>) {
        val itens = synchronized(lote) { lote.toList().also { lote.clear() } }
        if (itens.isEmpty()) return
        val json = JSONArray().also { a ->
            itens.forEach { a.put(JSONObject().put("timestamp", it.timestamp).put("bpm", it.bpm)) }
        }.toString().toByteArray()
        try {
            val nos = Wearable.getNodeClient(app).connectedNodes.await()
            for (no in nos) Wearable.getMessageClient(app).sendMessage(no.id, PATH_FC, json).await()
        } catch (e: Exception) {
            Log.w(TAG, "Falha ao enviar frequencia cardiaca (leituras descartadas)", e)
        }
    }
}
