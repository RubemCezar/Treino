package br.com.treino.wear.sync

import br.com.treino.wear.TreinoApp
import br.com.treino.wear.treino.TreinoAtivo
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.WearableListenerService
import kotlinx.coroutines.runBlocking

/** Recebe da casca o treino em andamento (path /treino/exercicios). */
class PhoneDataListenerService : WearableListenerService() {

    override fun onDataChanged(events: DataEventBuffer) {
        val repo = (application as TreinoApp).repo
        for (event in events) {
            if (event.type != DataEvent.TYPE_CHANGED) continue
            if (event.dataItem.uri.path != PhoneSync.PATH_EXERCICIOS) continue
            val dados = DataMapItem.fromDataItem(event.dataItem).dataMap
            // onDataChanged roda em thread de binder; o servico vive ate o fim do metodo.
            runBlocking { repo.aplicarTreinoDoCelular(dados) }
            // Treino ativo: liga o servico (Ongoing Activity + FC com a tela apagada). Acabou: esquece o inicio.
            if (dados.getBoolean("ativo") && !dados.getDataMapArrayList("lista").isNullOrEmpty()) TreinoAtivo.garantirServico(this)
            else TreinoAtivo.limpar(this)
        }
    }
}
