package br.com.treino.wear.timer

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Rede de seguranca: se o servico do descanso foi morto pelo sistema, este alarme ainda avisa no fim.
 * Se o servico estiver vivo, quem consumir o fim primeiro vibra e o outro nao repete.
 */
class FimDescansoReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        RestTimer.init(context)
        if (RestTimer.consumirFim(forcar = false)) {
            Vibra.fim(context)
            NotifDescanso.fim(context)
        }
    }
}
