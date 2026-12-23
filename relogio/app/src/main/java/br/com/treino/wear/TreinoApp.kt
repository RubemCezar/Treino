package br.com.treino.wear

import android.app.Application
import br.com.treino.wear.data.TreinoRepo
import br.com.treino.wear.timer.RestTimer
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

class TreinoApp : Application() {
    private val appScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    val repo: TreinoRepo by lazy { TreinoRepo(this, appScope) }

    override fun onCreate() {
        super.onCreate()
        RestTimer.init(this)   // tambem em processo novo criado pelo alarme do fim do descanso
    }
}
