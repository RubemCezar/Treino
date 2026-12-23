package br.com.treino.casca

import android.app.Activity
import android.os.Bundle
import android.text.InputType
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

/** Janelinha aberta pelo "✎" do widget: soma um valor avulso ou troca o valor de um botao. */
class AguaDialogoActivity : Activity() {
    companion object { const val EXTRA_BOTOES = "botoes" }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setTitle("Água")
        val dp = resources.displayMetrics.density
        val margem = (20 * dp).toInt()

        val campo = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_NUMBER
            hint = "Quantos ml?"
            isSingleLine = true
        }
        fun valor(): Int? {
            val ml = campo.text.toString().toIntOrNull()?.takeIf { it in 1..Agua.MAX_ML }
            if (ml == null) Toast.makeText(this, "Digite de 1 a ${Agua.MAX_ML} ml.", Toast.LENGTH_SHORT).show()
            return ml
        }

        val raiz = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(margem, margem / 2, margem, margem)
        }
        raiz.addView(campo)
        raiz.addView(Button(this).apply {
            text = "Somar agora"
            setOnClickListener {
                val ml = valor() ?: return@setOnClickListener
                Agua.beber(applicationContext, ml)
                finish()
            }
        })

        if (Agua.podeTrocarBotao(this)) {
            raiz.addView(TextView(this).apply {
                text = "Ou troque o valor de um botão:"
                setPadding(0, margem / 2, 0, 0)
            })
            val linha = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            Agua.botoes(this).take(intent.getIntExtra(EXTRA_BOTOES, 2)).forEachIndexed { i, atual ->
                linha.addView(
                    Button(this).apply {
                        text = "+$atual"
                        minWidth = 0
                        minimumWidth = 0
                        setPadding(0, 0, 0, 0)
                        setOnClickListener {
                            val ml = valor() ?: return@setOnClickListener
                            Agua.trocarBotao(applicationContext, i, ml)
                            finish()
                        }
                    },
                    LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f),
                )
            }
            raiz.addView(linha)
        }
        setContentView(raiz, LinearLayout.LayoutParams((320 * dp).toInt(), LinearLayout.LayoutParams.WRAP_CONTENT))
        campo.requestFocus()
    }
}
