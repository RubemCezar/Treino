package br.com.treino.wear.sensores

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build

/** Permissoes de saude/sensores. Em Wear OS 6 a frequencia cardiaca passou a ter permissao propria. */
object Permissoes {
    private const val LER_FC = "android.permission.health.READ_HEART_RATE"

    /** Pedidas na abertura do app (as que existirem nesta versao do Android). */
    fun paraPedir(): Array<String> = buildList {
        if (Build.VERSION.SDK_INT >= 33) add(Manifest.permission.POST_NOTIFICATIONS)
        add(Manifest.permission.BODY_SENSORS)
        add(Manifest.permission.ACTIVITY_RECOGNITION)
        if (Build.VERSION.SDK_INT >= 36) add(LER_FC)
    }.toTypedArray()

    /** Pedidas ao iniciar cardio (so as de saude). */
    fun paraCardio(): Array<String> = paraPedir().filter { it != Manifest.permission.POST_NOTIFICATIONS }.toTypedArray()

    private fun tem(context: Context, p: String) =
        context.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED

    /** Pode ler a frequencia cardiaca (uma das duas permissoes, conforme a versao). */
    fun temFc(context: Context): Boolean =
        tem(context, Manifest.permission.BODY_SENSORS) || (Build.VERSION.SDK_INT >= 36 && tem(context, LER_FC))

    fun temAtividade(context: Context): Boolean = tem(context, Manifest.permission.ACTIVITY_RECOGNITION)
}
