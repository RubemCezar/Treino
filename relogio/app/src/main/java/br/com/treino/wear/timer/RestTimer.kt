package br.com.treino.wear.timer

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import androidx.core.content.ContextCompat
import br.com.treino.wear.MainActivity
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Estado do descanso, compartilhado entre a UI e o [RestTimerService].
 *
 * Usa SystemClock.elapsedRealtime (monotonico). Alem disso o fim e gravado em relogio de parede
 * (SharedPreferences) e agendado como alarme do sistema: se o Android matar o app no meio do
 * descanso, o alarme ainda vibra no fim ([FimDescansoReceiver]) e, ao reabrir, o descanso volta
 * ([restaurar]). Quem chega primeiro ao fim (servico ou alarme) consome o aviso; o outro nao repete.
 */
object RestTimer {
    data class State(
        val running: Boolean = false,
        val endsAtMs: Long = 0L,
        val totalMs: Long = 0L,
        val startedAtMs: Long = 0L,
    )

    private val _state = MutableStateFlow(State())
    val state: StateFlow<State> = _state.asStateFlow()

    private lateinit var app: Context
    private val prefs get() = app.getSharedPreferences("descanso", Context.MODE_PRIVATE)

    /** Chamado uma vez em [br.com.treino.wear.TreinoApp.onCreate] (tambem em processo novo do alarme). */
    fun init(context: Context) {
        app = context.applicationContext
    }

    /** Inicia (ou reinicia) o descanso. Chamado ao fim de cada serie. */
    fun start(context: Context, seconds: Int) {
        val total = seconds * 1000L
        val agora = SystemClock.elapsedRealtime()
        _state.value = State(running = true, endsAtMs = agora + total, totalMs = total, startedAtMs = agora)
        persistirEAgendar(_state.value)
        ContextCompat.startForegroundService(context, Intent(context, RestTimerService::class.java))
    }

    /** Soma/subtrai segundos do descanso em andamento. Se zerar, o servico encerra e vibra. */
    fun adjust(deltaSeconds: Int) {
        _state.value.let { s ->
            if (!s.running) return
            val delta = deltaSeconds * 1000L
            _state.value = s.copy(endsAtMs = s.endsAtMs + delta, totalMs = (s.totalMs + delta).coerceAtLeast(1_000L))
            persistirEAgendar(_state.value)
        }
    }

    /**
     * Pular descanso: para sem vibrar. Ignorado no primeiro segundo: o botao "Pular" fica onde estava
     * o "Serie feita", e um toque duplo cancelaria o descanso que acabou de comecar.
     */
    fun cancel() {
        val s = _state.value
        if (s.running && SystemClock.elapsedRealtime() - s.startedAtMs < 1_200L) return
        limpar()
        _state.value = State()
    }

    /**
     * O descanso chegou ao fim: quem consumir primeiro (servico ou alarme) deve vibrar.
     * @param forcar o servico passa true (ignora o relogio de parede); o alarme confere o horario.
     */
    @Synchronized
    fun consumirFim(forcar: Boolean): Boolean {
        val fim = prefs.getLong(CH_FIM, 0L)
        if (fim == 0L) return false
        if (!forcar && fim > System.currentTimeMillis() + 3_000L) return false   // alarme de um descanso antigo
        limpar()
        _state.value = State()
        return true
    }

    /**
     * Ao abrir o app: se um descanso estava em andamento quando o processo morreu, retoma.
     * (Se ja acabou, o alarme cuidou do aviso.)
     */
    fun restaurar(context: Context) {
        if (_state.value.running) return
        val fim = prefs.getLong(CH_FIM, 0L)
        if (fim == 0L) return
        val resta = fim - System.currentTimeMillis()
        if (resta <= 0L) { limpar(); return }
        val total = prefs.getLong(CH_TOTAL, resta).coerceAtLeast(resta)
        val agora = SystemClock.elapsedRealtime()
        _state.value = State(true, agora + resta, total, agora - (total - resta))
        ContextCompat.startForegroundService(context, Intent(context, RestTimerService::class.java))
    }

    // ---- persistencia e alarme de seguranca ----

    private fun persistirEAgendar(s: State) {
        val fimParede = System.currentTimeMillis() + (s.endsAtMs - SystemClock.elapsedRealtime())
        prefs.edit().putLong(CH_FIM, fimParede).putLong(CH_TOTAL, s.totalMs).apply()
        val am = app.getSystemService(AlarmManager::class.java)
        // setAlarmClock dispara mesmo em Doze e nao pede permissao de alarme exato.
        val mostrar = PendingIntent.getActivity(
            app, 8, Intent(app, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        am.setAlarmClock(AlarmManager.AlarmClockInfo(fimParede, mostrar), intentAlarme())
    }

    private fun limpar() {
        prefs.edit().remove(CH_FIM).remove(CH_TOTAL).apply()
        app.getSystemService(AlarmManager::class.java).cancel(intentAlarme())
    }

    private fun intentAlarme(): PendingIntent = PendingIntent.getBroadcast(
        app, 7, Intent(app, FimDescansoReceiver::class.java),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    private const val CH_FIM = "fimParedeMs"
    private const val CH_TOTAL = "totalMs"
}
