package br.com.treino.wear.timer

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/** Padroes de vibracao do app. */
object Vibra {
    @Suppress("DEPRECATION")
    private fun vibrador(context: Context): Vibrator =
        if (Build.VERSION.SDK_INT >= 31) {
            context.getSystemService(VibratorManager::class.java).defaultVibrator
        } else {
            context.getSystemService(Vibrator::class.java)
        }

    /** Fim do descanso: tres pulsos, o ultimo mais longo. */
    @Suppress("DEPRECATION")
    fun fim(context: Context) {
        val efeito = VibrationEffect.createWaveform(longArrayOf(0, 400, 150, 400, 150, 700), -1)
        val atributos = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()
        vibrador(context).vibrate(efeito, atributos)
    }

    /** Uma repeticao contada. */
    fun toque(context: Context) {
        vibrador(context).vibrate(VibrationEffect.createOneShot(40, 150))
    }

    /** Contagem de repeticoes comecou: pode mexer. */
    fun pronto(context: Context) {
        vibrador(context).vibrate(VibrationEffect.createWaveform(longArrayOf(0, 70, 70, 70), -1))
    }
}
