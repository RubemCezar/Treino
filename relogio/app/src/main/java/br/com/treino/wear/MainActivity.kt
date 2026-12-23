package br.com.treino.wear

import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.wear.compose.material3.MaterialTheme
import br.com.treino.wear.cardio.CardioSessao
import br.com.treino.wear.sensores.FcAoVivo
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch
import br.com.treino.wear.sensores.Permissoes
import br.com.treino.wear.timer.RestTimer
import br.com.treino.wear.treino.TreinoAtivo
import br.com.treino.wear.ui.TreinoWearApp

class MainActivity : ComponentActivity() {

    private val pedirPermissoes =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { iniciarFc() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val faltam = Permissoes.paraPedir().filter { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        // Na primeira abertura pede notificacao + sensores de uma vez; o sistema nao repete o que foi negado.
        if (faltam.isNotEmpty() && savedInstanceState == null) pedirPermissoes.launch(faltam.toTypedArray())
        // Se o sistema matou o app no meio de um descanso, ele volta de onde estava.
        RestTimer.restaurar(this)
        tratarIntent(intent)
        setContent { MaterialTheme { TreinoWearApp() } }

        // Enquanto o treino esta ativo: tela sempre acesa e servico do treino ligado (FC com a tela apagada).
        val repo = (application as TreinoApp).repo
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                repo.estado.collectLatest { e ->
                    val ativo = e?.ativo == true
                    if (ativo) TreinoAtivo.garantirServico(this@MainActivity) else TreinoAtivo.limpar(this@MainActivity)
                    if (ativo && TreinoAtivo.podeManter(this@MainActivity)) {
                        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                        // Treino esquecido aberto: solta a tela no limite, mesmo sem chegar estado novo.
                        val inicio = TreinoAtivo.marcarInicio(this@MainActivity)
                        delay((inicio + TreinoAtivo.LIMITE_MS - System.currentTimeMillis()).coerceAtLeast(0))
                    }
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        tratarIntent(intent)
    }

    /** Toque na Ongoing Activity do treino: abre direto na lista de exercicios. */
    private fun tratarIntent(intent: Intent?) {
        if (intent?.getStringExtra(TreinoAtivo.EXTRA_ABRIR) == TreinoAtivo.ABRIR_EXERCICIOS) {
            TreinoAtivo.pedirExercicios.value = true
            intent.removeExtra(TreinoAtivo.EXTRA_ABRIR)
        }
    }

    override fun onStart() {
        super.onStart()
        // Reenvia series pendentes e relê o treino publicado pela casca.
        val repo = (application as TreinoApp).repo
        repo.sincronizarEmBackground()
        repo.lerTreinoPublicado()
        iniciarFc()
    }

    override fun onStop() {
        // A tela solta a FC; com treino ativo o servico do treino continua medindo (outro dono).
        FcAoVivo.parar(this, FcAoVivo.DONO_TELA)
        super.onStop()
    }

    private fun iniciarFc() {
        if (!CardioSessao.estado.value.ativa && !CardioSessao.estado.value.iniciando) FcAoVivo.iniciar(this, FcAoVivo.DONO_TELA)
    }
}
