package br.com.treino.wear.ui

import android.os.SystemClock
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.CircularProgressIndicator
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.FilledTonalIconButton
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import br.com.treino.wear.formatarTempo
import br.com.treino.wear.sensores.FcAoVivo
import br.com.treino.wear.timer.RestTimer
import kotlinx.coroutines.delay

@Composable
fun DescansoScreen() {
    val timer by RestTimer.state.collectAsState()
    val bpm by FcAoVivo.bpm.collectAsState()
    val agora by produceState(SystemClock.elapsedRealtime()) {
        while (true) {
            value = SystemClock.elapsedRealtime()
            delay(200)
        }
    }
    val restanteMs = (timer.endsAtMs - agora).coerceAtLeast(0L)
    val progresso = if (timer.totalMs > 0) (restanteMs.toFloat() / timer.totalMs).coerceIn(0f, 1f) else 0f

    ScreenScaffold {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(
                progress = { progresso },
                modifier = Modifier.fillMaxSize().padding(4.dp),
            )
            EdgeButton(
                onClick = { RestTimer.cancel() },
                modifier = Modifier.align(Alignment.BottomCenter),
            ) { Text("Pular") }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    bpm?.let { "Descanso · ♥ $it" } ?: "Descanso",
                    style = MaterialTheme.typography.labelMedium,
                )
                Text(formatarTempo((restanteMs + 999) / 1000), style = MaterialTheme.typography.numeralMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilledTonalIconButton(onClick = { RestTimer.adjust(-15) }) { Text("−15") }
                    FilledTonalIconButton(onClick = { RestTimer.adjust(15) }) { Text("+15") }
                }
            }
        }
    }
}
