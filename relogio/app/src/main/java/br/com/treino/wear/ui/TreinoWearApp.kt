package br.com.treino.wear.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.wear.compose.material3.AppScaffold
import androidx.wear.compose.navigation.SwipeDismissableNavHost
import androidx.wear.compose.navigation.composable
import androidx.wear.compose.navigation.rememberSwipeDismissableNavController
import br.com.treino.wear.timer.RestTimer
import br.com.treino.wear.treino.TreinoAtivo

private const val ROTA_REGISTRO = "registro"
private const val ROTA_EXERCICIOS = "exercicios"
private const val ROTA_DESCANSO = "descanso"
private const val ROTA_CARDIO = "cardio"

@Composable
fun TreinoWearApp(vm: RegistroViewModel = viewModel()) {
    val nav = rememberSwipeDismissableNavController()
    val timer by RestTimer.state.collectAsState()

    AppScaffold {
        SwipeDismissableNavHost(navController = nav, startDestination = ROTA_REGISTRO) {
            composable(ROTA_REGISTRO) {
                RegistroScreen(
                    vm = vm,
                    onEscolherExercicio = { nav.navigate(ROTA_EXERCICIOS) },
                    onSerieFeita = {
                        vm.serieFeita()
                        nav.navigate(ROTA_DESCANSO) { launchSingleTop = true }
                    },
                    onAbrirDescanso = { nav.navigate(ROTA_DESCANSO) { launchSingleTop = true } },
                    onCardio = { nav.navigate(ROTA_CARDIO) { launchSingleTop = true } },
                )
            }
            composable(ROTA_CARDIO) { CardioScreen(onSair = { nav.popBackStack() }) }
            composable(ROTA_EXERCICIOS) {
                ExerciciosScreen(vm = vm, onEscolhido = { nav.popBackStack() })
            }
            composable(ROTA_DESCANSO) { DescansoScreen() }
        }
    }

    // Toque na Ongoing Activity do treino: abre direto na lista de exercicios.
    val abrirExercicios by TreinoAtivo.pedirExercicios.collectAsState()
    LaunchedEffect(abrirExercicios) {
        if (abrirExercicios) {
            if (vm.treinoAtivoAgora() && nav.currentBackStackEntry?.destination?.route != ROTA_EXERCICIOS) {
                nav.navigate(ROTA_EXERCICIOS) { launchSingleTop = true }
            }
            TreinoAtivo.pedirExercicios.value = false   // so depois: mudar antes cancelaria este efeito
        }
    }

    // Quando o descanso acaba (ou e pulado) a tela de descanso volta sozinha para o registro.
    LaunchedEffect(timer.running) {
        val rota = nav.currentBackStackEntry?.destination?.route
        if (!timer.running && rota == ROTA_DESCANSO) nav.popBackStack()
    }
}
