package br.com.treino.wear.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.FilledTonalButton
import androidx.wear.compose.material3.FilledTonalIconButton
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import br.com.treino.wear.formatarCarga
import br.com.treino.wear.formatarTempo
import br.com.treino.wear.sensores.FcAoVivo
import br.com.treino.wear.sensores.SensorReps
import br.com.treino.wear.timer.RestTimer

@Composable
fun RegistroScreen(
    vm: RegistroViewModel,
    onEscolherExercicio: () -> Unit,
    onSerieFeita: () -> Unit,
    onAbrirDescanso: () -> Unit,
    onCardio: () -> Unit,
) {
    val exercicio by vm.exercicioAtual.collectAsState()
    val estado by vm.estado.collectAsState()
    val ultima by vm.ultima.collectAsState()
    val timer by RestTimer.state.collectAsState()
    val contagem by SensorReps.estado.collectAsState()
    val bpm by FcAoVivo.bpm.collectAsState()
    val listState = rememberTransformingLazyColumnState()
    val semTreino = exercicio == null || estado?.ativo != true

    // Tela acesa enquanto conta as repeticoes: o pulso fica em movimento e o sensor so le com o app ativo.
    val view = LocalView.current
    DisposableEffect(contagem.ativo) {
        view.keepScreenOn = contagem.ativo
        onDispose { view.keepScreenOn = false }
    }

    ScreenScaffold(
        scrollState = listState,
        edgeButton = {
            EdgeButton(onClick = onSerieFeita, enabled = !semTreino) { Text("Série feita") }
        },
    ) { contentPadding ->
        TransformingLazyColumn(state = listState, contentPadding = contentPadding) {
            if (semTreino) {
                item {
                    Text(
                        "Inicie o treino no app do celular",
                        modifier = Modifier.fillMaxWidth(),
                        textAlign = TextAlign.Center,
                        style = MaterialTheme.typography.titleSmall,
                    )
                }
                item {
                    Text(
                        "Os exercícios aparecem aqui assim que o treino começar.",
                        modifier = Modifier.fillMaxWidth(),
                        textAlign = TextAlign.Center,
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
                item {
                    FilledTonalButton(onClick = onCardio, modifier = Modifier.fillMaxWidth()) { Text("Cardio ›") }
                }
                return@TransformingLazyColumn
            }
            val ex = exercicio!!
            item {
                val progresso = if (ex.total > 0) "Série ${minOf(ex.feitas + 1, ex.total)}/${ex.total}" else null
                val anterior = ultima?.let { "${formatarCarga(it.cargaKg)} × ${it.reps}" }
                Button(
                    onClick = onEscolherExercicio,
                    modifier = Modifier.fillMaxWidth(),
                    secondaryLabel = {
                        Text(
                            listOfNotNull(progresso, anterior).joinToString(" · ").ifBlank { "Toque para trocar" },
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    },
                ) {
                    Text(ex.nome, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
            bpm?.let { b ->
                item {
                    Text(
                        "♥ $b bpm",
                        modifier = Modifier.fillMaxWidth(),
                        textAlign = TextAlign.Center,
                        style = MaterialTheme.typography.labelMedium,
                    )
                }
            }
            item {
                Ajustador(
                    texto = formatarCarga(vm.cargaKg),
                    onMenos = { vm.ajustarCarga(-1.0) },
                    onMais = { vm.ajustarCarga(1.0) },
                    onSegurarMenos = { vm.ajustarCarga(-0.5) },
                    onSegurarMais = { vm.ajustarCarga(0.5) },
                )
            }
            item {
                Ajustador(
                    texto = "${if (contagem.contando) contagem.reps else vm.reps} reps",
                    onMenos = { vm.ajustarReps(-1) },
                    onMais = { vm.ajustarReps(1) },
                )
            }
            item {
                if (contagem.ativo) {
                    Button(onClick = vm::terminarContagem, modifier = Modifier.fillMaxWidth()) {
                        Text(if (contagem.contando) "Terminar · ${contagem.reps}" else "Prepare-se…")
                    }
                } else {
                    FilledTonalButton(onClick = { vm.contarReps() }, modifier = Modifier.fillMaxWidth()) {
                        Text("Contar reps")
                    }
                }
            }
            item {
                if (timer.running) {
                    FilledTonalButton(onClick = onAbrirDescanso, modifier = Modifier.fillMaxWidth()) {
                        Text("Em descanso ›")
                    }
                } else {
                    FilledTonalButton(onClick = vm::proximoDescanso, modifier = Modifier.fillMaxWidth()) {
                        Text("Descanso ${formatarTempo(vm.descansoEfetivo(ex).toLong())}")
                    }
                }
            }
            item {
                FilledTonalButton(onClick = onCardio, modifier = Modifier.fillMaxWidth()) { Text("Cardio ›") }
            }
        }
    }
}

@Composable
private fun Ajustador(
    texto: String,
    onMenos: () -> Unit,
    onMais: () -> Unit,
    onSegurarMenos: (() -> Unit)? = null,
    onSegurarMais: (() -> Unit)? = null,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        FilledTonalIconButton(onClick = onMenos, onLongClick = onSegurarMenos) { Text("−") }
        Text(texto, style = MaterialTheme.typography.titleMedium)
        FilledTonalIconButton(onClick = onMais, onLongClick = onSegurarMais) { Text("+") }
    }
}
