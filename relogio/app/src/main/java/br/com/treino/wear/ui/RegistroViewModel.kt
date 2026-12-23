package br.com.treino.wear.ui

import android.app.Application
import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import br.com.treino.wear.TreinoApp
import br.com.treino.wear.data.EstadoEntity
import br.com.treino.wear.data.ExercicioEntity
import br.com.treino.wear.data.SerieEntity
import br.com.treino.wear.sensores.SensorReps
import br.com.treino.wear.timer.RestTimer
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

/** Sugestao do site para a proxima serie (reps 0 = nao ha). */
private data class Sugestao(val exercicioId: String, val carga: Double, val reps: Int)

@OptIn(ExperimentalCoroutinesApi::class)
class RegistroViewModel(app: Application) : AndroidViewModel(app) {

    private val repo = (app as TreinoApp).repo
    private val prefs = app.getSharedPreferences("treino", Context.MODE_PRIVATE)

    private var ultimaSerieMs = -10_000L
    private val exercicioId = MutableStateFlow(prefs.getString("exercicioId", "").orEmpty())

    var cargaKg by mutableDoubleStateOf(prefs.getFloat("cargaKg", 20f).toDouble())
        private set
    var reps by mutableIntStateOf(prefs.getInt("reps", 10))
        private set

    /** Quem treina mexeu em carga/reps desde a ultima serie: uma sugestao nova do site nao pode atropelar. */
    private var ajustadoManual = false

    /** Padrao do relogio, usado quando o exercicio no site nao tem descanso proprio. */
    private var descansoPadrao by mutableIntStateOf(prefs.getInt("descansoSeg", 90))

    /** Escolha manual (toque no chip), valida so para o exercicio em que foi feita. */
    private var descansoManual by mutableStateOf<Pair<String, Int>?>(null)

    val estado: StateFlow<EstadoEntity?> =
        repo.estado.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    val exercicios: StateFlow<List<ExercicioEntity>> =
        repo.exercicios.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    /** Exercicio selecionado; sem selecao valida, o primeiro com series por fazer. */
    val exercicioAtual: StateFlow<ExercicioEntity?> =
        combine(exercicios, exercicioId) { lista, id ->
            lista.firstOrNull { it.id == id } ?: lista.firstOrNull { it.feitas < it.total } ?: lista.firstOrNull()
        }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    val ultima: StateFlow<SerieEntity?> =
        exercicioAtual.flatMapLatest { ex -> repo.ultima(ex?.id ?: "") }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    init {
        // Parte da carga/reps que o site sugere para a proxima serie. So reage quando a sugestao muda
        // (exercicio novo, ou serie seguinte com outra sugestao): se for igual, fica o que voce fez.
        viewModelScope.launch {
            exercicioAtual.filterNotNull()
                .map { Sugestao(it.id, it.sugCarga, it.sugReps) }
                .distinctUntilChanged()
                .collect { if (it.reps > 0 && !ajustadoManual) aplicar(it.carga, it.reps) }
        }
    }

    private fun aplicar(carga: Double, repeticoes: Int) {
        cargaKg = carga.coerceIn(0.0, 500.0)
        reps = repeticoes.coerceIn(1, 100)
        prefs.edit().putFloat("cargaKg", cargaKg.toFloat()).putInt("reps", reps).apply()
    }

    /** Le do banco (o estado da tela pode ainda nao ter carregado). */
    suspend fun treinoAtivoAgora(): Boolean = repo.estado.first()?.ativo == true

    fun descansoEfetivo(ex: ExercicioEntity?): Int {
        val manual = descansoManual
        if (ex != null && manual != null && manual.first == ex.id) return manual.second
        return ex?.descansoSeg?.takeIf { it > 0 } ?: descansoPadrao
    }

    fun selecionar(ex: ExercicioEntity) {
        exercicioId.value = ex.id
        prefs.edit().putString("exercicioId", ex.id).apply()
        ajustadoManual = false
        if (ex.sugReps > 0) {
            aplicar(ex.sugCarga, ex.sugReps)
        } else {
            // Sem sugestao do site: parte da ultima serie feita neste exercicio, se houver.
            viewModelScope.launch {
                repo.ultima(ex.id).first()?.let { aplicar(it.cargaKg, it.reps) }
            }
        }
    }

    fun ajustarCarga(delta: Double) {
        ajustadoManual = true
        cargaKg = (cargaKg + delta).coerceIn(0.0, 500.0)
        prefs.edit().putFloat("cargaKg", cargaKg.toFloat()).apply()
    }

    fun ajustarReps(delta: Int) {
        ajustadoManual = true
        reps = (reps + delta).coerceIn(1, 100)
        prefs.edit().putInt("reps", reps).apply()
    }

    // ---- contagem de repeticoes pelo acelerometro ----

    /** Liga a contagem. @return false se o aparelho nao tem acelerometro. */
    fun contarReps(): Boolean = SensorReps.iniciar(getApplication())

    /** Para a contagem e preenche as repeticoes (quem treina confirma/corrige com +/− e "Serie feita"). */
    fun terminarContagem() {
        val n = SensorReps.terminar()
        if (n > 0) {
            ajustadoManual = true
            reps = n.coerceIn(1, 100)
            prefs.edit().putInt("reps", reps).apply()
        }
    }

    override fun onCleared() {
        SensorReps.cancelar()
        super.onCleared()
    }

    /** Toque no chip de descanso: cicla 30/45/60/90/120/180 s so para o exercicio atual. */
    fun proximoDescanso() {
        val ex = exercicioAtual.value ?: return
        val atual = descansoEfetivo(ex)
        val proximo = OPCOES_DESCANSO.firstOrNull { it > atual } ?: OPCOES_DESCANSO.first()
        descansoManual = ex.id to proximo
        descansoPadrao = proximo
        prefs.edit().putInt("descansoSeg", proximo).apply()
    }

    /** Grava a serie (offline-first), envia a casca e inicia o descanso. */
    fun serieFeita() {
        // Toque duplo (mao suada) nao pode registrar duas series.
        val agora = android.os.SystemClock.elapsedRealtime()
        if (agora - ultimaSerieMs < 2_000L) return
        ultimaSerieMs = agora
        val ex = exercicioAtual.value ?: return
        // Esqueceu de tocar em "Terminar" com a contagem rodando: vale o que ja foi contado.
        if (SensorReps.estado.value.contando) terminarContagem() else SensorReps.cancelar()
        val carga = cargaKg
        val repeticoes = reps
        val descanso = descansoEfetivo(ex)
        ajustadoManual = false
        viewModelScope.launch { repo.registrar(ex, carga, repeticoes) }
        RestTimer.start(getApplication(), descanso)
        avancarSeConcluido(ex)
    }

    /** Terminou todas as series deste exercicio: passa sozinho ao proximo que ainda tem series por fazer. */
    private fun avancarSeConcluido(ex: ExercicioEntity) {
        if (ex.total <= 0 || ex.feitas + 1 < ex.total) return
        val lista = exercicios.value
        val i = lista.indexOfFirst { it.id == ex.id }
        if (i < 0) return
        val proximo = (lista.drop(i + 1) + lista.take(i)).firstOrNull { it.feitas < it.total } ?: return
        selecionar(proximo)
    }

    companion object {
        val OPCOES_DESCANSO = listOf(30, 45, 60, 90, 120, 180)
    }
}
