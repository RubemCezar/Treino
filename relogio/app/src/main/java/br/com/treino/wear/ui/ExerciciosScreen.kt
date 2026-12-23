package br.com.treino.wear.ui

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text

@Composable
fun ExerciciosScreen(vm: RegistroViewModel, onEscolhido: () -> Unit) {
    val lista by vm.exercicios.collectAsState()
    val estado by vm.estado.collectAsState()
    val listState = rememberTransformingLazyColumnState()

    ScreenScaffold(scrollState = listState) { contentPadding ->
        TransformingLazyColumn(state = listState, contentPadding = contentPadding) {
            item { ListHeader { Text(estado?.treino?.ifBlank { null } ?: "Exercício") } }
            items(lista.size, key = { lista[it].id }) { i ->
                val ex = lista[i]
                Button(
                    onClick = {
                        vm.selecionar(ex)
                        onEscolhido()
                    },
                    modifier = Modifier.fillMaxWidth(),
                    secondaryLabel = if (ex.total > 0) {
                        { Text("${ex.feitas}/${ex.total} séries") }
                    } else null,
                ) {
                    Text(ex.nome, maxLines = 2, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}
