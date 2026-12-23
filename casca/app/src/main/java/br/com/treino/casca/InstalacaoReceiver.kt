package br.com.treino.casca

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.widget.Toast

/** Resultado da instalacao pedida por [Atualizador]: abre a confirmacao do Android ou avisa a falha. */
class InstalacaoReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                // Tela do sistema "Deseja atualizar este app?" (e, na primeira vez, a permissao de instalar apps).
                @Suppress("DEPRECATION")
                val confirmar = intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
                if (confirmar != null) {
                    try { context.startActivity(confirmar.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
                    catch (e: Exception) { Toast.makeText(context, "Não consegui abrir a instalação.", Toast.LENGTH_LONG).show() }
                }
            }
            PackageInstaller.STATUS_SUCCESS -> Unit   // o app e reiniciado pelo sistema
            else -> Toast.makeText(
                context,
                "Não foi possível atualizar: " + (intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "erro desconhecido"),
                Toast.LENGTH_LONG,
            ).show()
        }
    }
}
