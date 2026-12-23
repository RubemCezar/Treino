package br.com.treino.wear.ui

import android.os.SystemClock
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.style.TextAlign
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import br.com.treino.wear.cardio.CardioService
import br.com.treino.wear.cardio.CardioSessao
import br.com.treino.wear.cardio.MODALIDADES
import br.com.treino.wear.cardio.Modalidade
import br.com.treino.wear.formatarTempo
import br.com.treino.wear.sensores.FcAoVivo
import br.com.treino.wear.sensores.Permissoes
import kotlinx.coroutines.delay

/** Cardio: escolhe a modalidade, mede tempo e frequencia cardiaca, e ao terminar manda para o site. */
@Composable
fun CardioScreen(onSair: () -> Unit) {
    val sessao by CardioSessao.estado.collectAsState()
    val resumo by CardioSessao.resumo.collectAsState()

    when {
        resumo != null -> ResumoCardio(resumo!!, onOk = { CardioSessao.dispensarResumo(); onSair() })
        sessao.ativa || sessao.iniciando -> SessaoCardio(sessao)
        else -> EscolherModalidade(erro = sessao.erro)
    }
}

@Composable
private fun EscolherModalidade(erro: String?) {
    val ctx = LocalContext.current
    val listState = rememberTransformingLazyColumnState()
    var pendente by remember { mutableStateOf<Modalidade?>(null) }

    val pedir = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        val m = pendente
        pendente = null
        if (m == null) return@rememberLauncherForActivityResult
        if (CardioService.podeIniciar(ctx)) CardioService.iniciar(ctx, m)
        else CardioSessao.definir(CardioSessao.Estado(erro = "Sem permissão de sensores. Ative em Configurações > Apps."))
    }

    ScreenScaffold(scrollState = listState) { padding ->
        TransformingLazyColumn(state = listState, contentPadding = padding) {
            item { ListHeader { Text("Cardio") } }
            if (erro != null) {
                item {
                    Text(
                        erro, modifier = Modifier.fillMaxWidth(), textAlign = TextAlign.Center,
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error,
                    )
                }
            }
            items(MODALIDADES.size) { i ->
                val m = MODALIDADES[i]
                Button(
                    onClick = {
                        CardioSessao.dispensarErro()
                        if (CardioService.podeIniciar(ctx)) CardioService.iniciar(ctx, m)
                        else { pendente = m; pedir.launch(Permissoes.paraCardio()) }
                    },
                    modifier = Modifier.fillMaxWidth(),
                ) { Text(m.nome) }
            }
        }
    }
}

@Composable
private fun SessaoCardio(sessao: CardioSessao.Estado) {
    val ctx = LocalContext.current
    val bpm by FcAoVivo.bpm.collectAsState()
    val segundos by produceState(0L, sessao.inicioMs) {
        while (true) {
            value = (SystemClock.elapsedRealtime() - sessao.inicioMs) / 1000
            delay(500)
        }
    }
    val view = LocalView.current
    DisposableEffect(Unit) {
        view.keepScreenOn = true
        onDispose { view.keepScreenOn = false }
    }

    ScreenScaffold {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            EdgeButton(
                onClick = { CardioService.parar(ctx) },
                enabled = sessao.ativa,
                modifier = Modifier.align(Alignment.BottomCenter),
            ) { Text("Terminar") }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(sessao.tipo, style = MaterialTheme.typography.labelMedium)
                Text(formatarTempo(segundos), style = MaterialTheme.typography.numeralMedium)
                Text(
                    when {
                        !sessao.ativa -> "Iniciando…"
                        bpm != null -> "♥ $bpm bpm"
                        else -> "♥ …"
                    },
                    style = MaterialTheme.typography.titleMedium,
                )
            }
        }
    }
}

@Composable
private fun ResumoCardio(r: CardioSessao.Resumo, onOk: () -> Unit) {
    ScreenScaffold {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            EdgeButton(onClick = onOk, modifier = Modifier.align(Alignment.BottomCenter)) { Text("OK") }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                if (r.descartado) {
                    Text("Muito curto", style = MaterialTheme.typography.titleSmall)
                    Text("Menos de 30 s: não registrei.", style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.Center)
                } else {
                    Text(r.tipo, style = MaterialTheme.typography.labelMedium)
                    Text("${r.minutos} min", style = MaterialTheme.typography.numeralMedium)
                    Text(
                        if (r.fcMedia > 0) "♥ média ${r.fcMedia} · máx ${r.fcMax}" else "sem leitura de ♥",
                        style = MaterialTheme.typography.bodySmall,
                    )
                    Text("Enviado ao app", style = MaterialTheme.typography.bodySmall)
                }
            }
        }
    }
}
