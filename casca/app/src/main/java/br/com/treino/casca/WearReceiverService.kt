package br.com.treino.casca

import android.util.Log
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.MessageEvent
import org.json.JSONArray
import org.json.JSONObject
import com.google.android.gms.wearable.Wearable
import com.google.android.gms.wearable.WearableListenerService

/**
 * Recebe /treino/serie/<uuid> e /treino/cardio/<uuid> do relogio. Grava na fila persistente (o app
 * pode estar fechado) e avisa a pagina se ela estiver aberta. So depois apaga o DataItem do Data Layer.
 */
class WearReceiverService : WearableListenerService() {

    /** Leituras de frequencia cardiaca (/treino/fc): valida o JSON e repassa a pagina, sem fila. */
    override fun onMessageReceived(evento: MessageEvent) {
        if (evento.path != Casca.PATH_FC) return
        try {
            val a = JSONArray(String(evento.data))
            val ok = JSONArray()
            for (i in 0 until minOf(a.length(), 60)) {
                val o = a.optJSONObject(i) ?: continue
                val bpm = o.optInt("bpm")
                val ts = o.optLong("timestamp")
                if (bpm in 30..230 && ts > 0) ok.put(JSONObject().put("timestamp", ts).put("bpm", bpm))
            }
            if (ok.length() > 0) PonteWeb.entregarFc(ok.toString())
        } catch (ex: Exception) {
            Log.w("WearReceiver", "Leituras de FC ignoradas", ex)
        }
    }

    override fun onDataChanged(events: DataEventBuffer) {
        var chegouAlgo = false
        for (e in events) {
            if (e.type != DataEvent.TYPE_CHANGED) continue
            val path = e.dataItem.uri.path ?: continue
            try {
                val m = DataMapItem.fromDataItem(e.dataItem).dataMap
                val novo = when {
                    path.startsWith(Casca.PATH_SERIE + "/") -> Casca.fila(this).adicionar(
                        SerieRelogio(
                            uuid = m.getString("uuid") ?: continue,
                            exercicioId = m.getString("exercicioId").orEmpty(),
                            exercicio = m.getString("exercicio").orEmpty(),
                            cargaKg = m.getDouble("cargaKg"),
                            reps = m.getInt("reps"),
                            timestamp = m.getLong("timestamp"),
                        ),
                    )
                    path.startsWith(Casca.PATH_CARDIO + "/") -> Casca.filaCardio(this).adicionar(
                        CardioRelogio(
                            uuid = m.getString("uuid") ?: continue,
                            tipo = m.getString("tipo").orEmpty().ifBlank { "Outro" },
                            min = m.getInt("min"),
                            timestamp = m.getLong("timestamp"),
                            fcMedia = m.getInt("fcMedia"),
                            fcMax = m.getInt("fcMax"),
                            fcMin = m.getInt("fcMin"),
                        ),
                    )
                    else -> continue
                }
                if (novo) chegouAlgo = true
                // Ja esta na fila persistente: pode liberar o item do Data Layer.
                Wearable.getDataClient(this).deleteDataItems(e.dataItem.uri)
            } catch (ex: Exception) {
                Log.w("WearReceiver", "Item ignorado em $path", ex)
            }
        }
        if (chegouAlgo) PonteWeb.empurrarSeries(this)
    }
}
