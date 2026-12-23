package br.com.treino.wear.sync

import android.content.Context
import android.net.Uri
import android.util.Log
import br.com.treino.wear.data.CardioEntity
import br.com.treino.wear.data.SerieEntity
import com.google.android.gms.wearable.DataMap
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.tasks.await

/**
 * Contrato relogio <-> casca (ver docs/contrato.md).
 *
 * DataClient (e nao MessageClient): o DataItem e persistido pelo Play Services e entregue quando
 * o celular voltar ao alcance, o que combina com offline-first.
 */
object PhoneSync {
    const val PATH_SERIE = "/treino/serie"           // + "/<uuid>"   relogio -> casca
    const val PATH_CARDIO = "/treino/cardio"         // + "/<uuid>"   relogio -> casca
    const val PATH_EXERCICIOS = "/treino/exercicios" //              casca -> relogio

    /** @return true se o DataItem foi aceito pelo Data Layer. */
    suspend fun enviar(context: Context, serie: SerieEntity): Boolean = try {
        val request = PutDataMapRequest.create("$PATH_SERIE/${serie.uuid}").apply {
            dataMap.putString("uuid", serie.uuid)
            dataMap.putString("exercicioId", serie.exercicioId)
            dataMap.putString("exercicio", serie.exercicio)
            dataMap.putDouble("cargaKg", serie.cargaKg)
            dataMap.putInt("reps", serie.reps)
            dataMap.putLong("timestamp", serie.timestamp)
        }.asPutDataRequest().setUrgent()
        Wearable.getDataClient(context).putDataItem(request).await()
        true
    } catch (e: Exception) {
        Log.w("PhoneSync", "Falha ao enviar serie ${serie.uuid}", e)
        false
    }

    /** Cardio feito no relogio -> casca -> pagina (vira um registro em "Cardio"). */
    suspend fun enviarCardio(context: Context, c: CardioEntity): Boolean = try {
        val request = PutDataMapRequest.create("$PATH_CARDIO/${c.uuid}").apply {
            dataMap.putString("uuid", c.uuid)
            dataMap.putString("tipo", c.tipo)
            dataMap.putInt("min", c.minutos)
            dataMap.putLong("timestamp", c.timestamp)
            dataMap.putInt("fcMedia", c.fcMedia)
            dataMap.putInt("fcMax", c.fcMax)
            dataMap.putInt("fcMin", c.fcMin)
        }.asPutDataRequest().setUrgent()
        Wearable.getDataClient(context).putDataItem(request).await()
        true
    } catch (e: Exception) {
        Log.w("PhoneSync", "Falha ao enviar cardio ${c.uuid}", e)
        false
    }

    /** Le o DataItem /treino/exercicios ja existente (de qualquer no), se houver. */
    suspend fun lerTreinoPublicado(context: Context): DataMap? = try {
        val buffer = Wearable.getDataClient(context)
            .getDataItems(Uri.Builder().scheme("wear").path(PATH_EXERCICIOS).build()).await()
        try {
            buffer.firstOrNull()?.let { DataMapItem.fromDataItem(it).dataMap }
        } finally {
            buffer.release()
        }
    } catch (e: Exception) {
        Log.w("PhoneSync", "Falha ao ler treino publicado", e)
        null
    }
}
