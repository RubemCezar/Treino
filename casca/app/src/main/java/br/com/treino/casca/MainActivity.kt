package br.com.treino.casca

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.Message
import android.provider.MediaStore
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.ConsoleMessage
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import java.io.File

/**
 * Casca do PWA: abre o site num WebView e faz a ponte com o relogio (ver PonteWeb).
 * Pontos que o WebView nao resolve sozinho e tratados aqui:
 *  - tela cheia de video (onShowCustomView), seletor de arquivo (importar backup / analisar video),
 *  - download blob: (exportar backup), links externos (YouTube vai para o app do YouTube).
 */
class MainActivity : androidx.activity.ComponentActivity() {

    private lateinit var raiz: FrameLayout
    private lateinit var webView: WebView
    private var telaCheia: View? = null
    private var telaCheiaCallback: WebChromeClient.CustomViewCallback? = null
    private var seletorArquivo: ValueCallback<Array<Uri>>? = null

    private val escolherArquivo = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val resultado: Array<Uri>? = if (r.resultCode == RESULT_OK) {
            WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data)
                ?: r.data?.data?.let { arrayOf(it) }   // ACTION_VIDEO_CAPTURE devolve em data.data
                ?: if (arquivoFoto().length() > 0) arrayOf(uriFoto()) else null   // foto tirada agora: vem no arquivo
        } else null
        seletorArquivo?.onReceiveValue(resultado)
        seletorArquivo = null
    }

    /** Destino da foto tirada pela camera. Apagado antes de cada escolha: se tiver conteudo, e desta vez. */
    private fun arquivoFoto() = File(File(cacheDir, "foto").apply { mkdirs() }, "refeicao.jpg")
    private fun uriFoto(): Uri = FileProvider.getUriForFile(this, "$packageName.arquivos", arquivoFoto())

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val depuravel = applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0
        if (depuravel) WebView.setWebContentsDebuggingEnabled(true)   // chrome://inspect

        // Fundo das faixas das barras do sistema = fundo do site; comeca na ultima cor que o site mandou.
        val corInicial = getSharedPreferences("tema", MODE_PRIVATE).getString("cor", null)
            // Antes da primeira mensagem do site: cor do tema do sistema (as mesmas do site).
            ?: if ((resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) ==
                android.content.res.Configuration.UI_MODE_NIGHT_YES) "#101318" else "#F4F6F7"
        raiz = FrameLayout(this)
        webView = WebView(this)
        raiz.addView(webView, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        faixaAtualizar = Button(this).apply {
            visibility = View.GONE
            isAllCaps = false
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#2F6B2B"))
            setOnClickListener { baixarAtualizacao() }
        }
        raiz.addView(faixaAtualizar, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ALTURA_FAIXA_DP.dp(), Gravity.TOP))
        setContentView(raiz)

        // targetSdk 35 e edge-to-edge: devolve as barras do sistema ao layout.
        ViewCompat.setOnApplyWindowInsetsListener(raiz) { v, insets ->
            if (telaCheia == null) {
                val b = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
                v.setPadding(b.left, b.top, b.right, b.bottom)
            } else v.setPadding(0, 0, 0, 0)
            WindowInsetsCompat.CONSUMED
        }
        aplicarCorFundo(corInicial)
        PonteWeb.aoMudarTema = { cor ->
            if (aplicarCorFundo(cor)) getSharedPreferences("tema", MODE_PRIVATE).edit().putString("cor", cor).apply()
        }

        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true                    // localStorage (treino:v1)
            mediaPlaybackRequiresUserGesture = false    // autoplay=1 do player embutido
            allowFileAccess = false
            setSupportZoom(false)
            cacheMode = WebSettings.LOAD_DEFAULT
        }
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, true)   // cookies do youtube.com dentro do iframe
        }

        if (PonteWeb.suportada()) PonteWeb.instalar(webView, this)
        else Log.e(TAG, "WebView sem WEB_MESSAGE_LISTENER: atualize o Android System WebView")

        webView.webViewClient = clienteWeb()
        webView.webChromeClient = clienteChrome()
        webView.setDownloadListener { url, _, contentDisposition, mime, _ ->
            if (url.startsWith("blob:")) {
                var nome = URLUtil.guessFileName(url, contentDisposition, mime)
                // blob sem nome sugerido: guessFileName devolve "<uuid>.bin"; backup e JSON.
                if (!nome.endsWith(".json") && (mime?.contains("json") == true || nome.endsWith(".bin"))) {
                    nome = "treino-backup-" + java.time.LocalDate.now() + ".json"
                }
                webView.evaluateJavascript(PonteWeb.jsBaixarBlob(url, nome), null)
            } else abrirExterno(Uri.parse(url))
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                when {
                    telaCheia != null -> sairTelaCheia()
                    webView.canGoBack() -> webView.goBack()
                    else -> { isEnabled = false; onBackPressedDispatcher.onBackPressed() }
                }
            }
        })

        // So no primeiro inicio: ao recriar a tela ou voltar pelos recentes o toque antigo nao se repete.
        if (savedInstanceState == null && intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0) tratarAtalho(intent)

        // restoreState devolve null quando nao ha historico a restaurar: nesse caso carrega o site.
        if (savedInstanceState == null || webView.restoreState(savedInstanceState) == null) {
            webView.loadUrl(Casca.URL_SITE)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        tratarAtalho(intent)
    }

    /** Botao "+ Livre" do widget: a pagina abre o formulario de refeicao livre. */
    private fun tratarAtalho(intent: Intent) {
        if (intent.getStringExtra(Livres.EXTRA_ABRIR) != Livres.ABRIR_LIVRE) return
        intent.removeExtra(Livres.EXTRA_ABRIR)
        PonteWeb.pedirAbrirLivre()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        PonteWeb.empurrarSeries(this)   // pode ter chegado serie com o app em segundo plano
        verificarAtualizacao()
    }

    // ---- atualizacao do app (Releases do GitHub) ----

    private lateinit var faixaAtualizar: Button
    private var novaVersao: Atualizador.Versao? = null
    private var ultimaVerificacao = 0L
    private var baixando = false

    private fun Int.dp() = (this * resources.displayMetrics.density).toInt()

    /** Confere (no maximo a cada 30 min) se ha versao nova e mostra a faixa "Atualizar versao". */
    private fun verificarAtualizacao() {
        val agora = System.currentTimeMillis()
        if (baixando || novaVersao != null || agora - ultimaVerificacao < 30 * 60 * 1000L) return
        ultimaVerificacao = agora
        val app = applicationContext
        Thread {
            val v = Atualizador.buscar(app)
            if (v != null) runOnUiThread { if (!isDestroyed) mostrarFaixa(v) }
        }.start()
    }

    private fun mostrarFaixa(v: Atualizador.Versao) {
        novaVersao = v
        faixaAtualizar.text = "Atualizar versão (${v.tag.removePrefix("casca-")})"
        faixaAtualizar.isEnabled = true
        faixaAtualizar.visibility = View.VISIBLE
        // empurra o site para baixo da faixa (sem cobrir o conteudo)
        (webView.layoutParams as FrameLayout.LayoutParams).topMargin = ALTURA_FAIXA_DP.dp()
        webView.requestLayout()
    }

    private fun baixarAtualizacao() {
        val v = novaVersao ?: return
        if (baixando) return
        baixando = true
        faixaAtualizar.isEnabled = false
        faixaAtualizar.text = "Baixando…"
        val app = applicationContext
        Thread {
            val erro = try { Atualizador.baixarEInstalar(app, v); null } catch (e: Exception) { e.message ?: "erro" }
            runOnUiThread {
                baixando = false
                if (isDestroyed) return@runOnUiThread
                if (erro == null) {
                    // O Android abriu (ou vai abrir) a confirmacao; se o usuario cancelar, a faixa volta ao tocar de novo.
                    faixaAtualizar.isEnabled = true
                    faixaAtualizar.text = "Atualizar versão (${v.tag.removePrefix("casca-")})"
                } else {
                    faixaAtualizar.isEnabled = true
                    faixaAtualizar.text = "Falhou ($erro). Tocar para tentar de novo"
                }
            }
        }.start()
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        PonteWeb.desligar()
        raiz.removeAllViews()
        webView.destroy()
        super.onDestroy()
    }

    /** Pinta o fundo atras das barras do sistema e ajusta o contraste dos icones. @return false se a cor for invalida. */
    private fun aplicarCorFundo(cor: String): Boolean {
        val c = try { Color.parseColor(cor) } catch (_: IllegalArgumentException) { return false }
        raiz.setBackgroundColor(c)
        window.decorView.setBackgroundColor(c)
        // Com a navegacao por 3 botoes o Android 15+ poe um "scrim" claro atras da barra de baixo (contraste
        // automatico) e ignora navigationBarColor: desliga o scrim e pinta tambem as cores das barras.
        window.isNavigationBarContrastEnforced = false
        window.isStatusBarContrastEnforced = false
        @Suppress("DEPRECATION") run {
            window.statusBarColor = c
            window.navigationBarColor = c
            window.navigationBarDividerColor = c
        }
        val claro = androidx.core.graphics.ColorUtils.calculateLuminance(c) > 0.5
        WindowInsetsControllerCompat(window, raiz).apply {
            isAppearanceLightStatusBars = claro
            isAppearanceLightNavigationBars = claro
        }
        return true
    }

    // ---- navegacao ----

    private fun interno(u: Uri): Boolean {
        if (u.scheme != "https") return false
        val h = u.host ?: return false
        if (h == "rubemcezar.github.io") return true
        if (h == "accounts.google.com") return true            // login do YouTube, se o Google permitir no WebView
        if (h == "youtu.be") return false
        if (h == "youtube.com" || h.endsWith(".youtube.com")) return u.path?.startsWith("/watch") != true
        return false
    }

    private fun abrirExterno(u: Uri) {
        try { startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (_: ActivityNotFoundException) { }
    }

    private fun clienteWeb() = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val u = request.url
            if (u.scheme == "blob" || u.scheme == "about") return false   // nunca vao para app externo
            if (interno(u)) return false
            abrirExterno(u)   // youtube.com/watch abre no app do YouTube (usa a conta Premium dele)
            return true
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame && request.url.toString().startsWith(Casca.URL_SITE)) {
                view.loadDataWithBaseURL(
                    null,
                    "<meta name=viewport content='width=device-width'><body style='font-family:sans-serif;padding:24px'>" +
                        "<h2>Sem conexão</h2><p>Abra o Treino uma vez com internet para habilitar o modo offline.</p>" +
                        "<button onclick=\"location.href='${Casca.URL_SITE}'\" style='padding:12px 20px;font-size:16px'>Tentar de novo</button>",
                    "text/html", "utf-8", null,
                )
            }
        }

        override fun onPageFinished(view: WebView, url: String) {
            if (intent.getBooleanExtra("diag", false) && url.startsWith(Casca.URL_SITE)) {
                view.postDelayed({ view.evaluateJavascript(JS_DIAG, null) }, 4000)
            }
        }
    }

    // ---- video em tela cheia, seletor de arquivo, console ----

    private fun clienteChrome() = object : WebChromeClient() {
        override fun onShowCustomView(view: View, callback: CustomViewCallback) {
            if (telaCheia != null) { callback.onCustomViewHidden(); return }
            telaCheia = view
            telaCheiaCallback = callback
            raiz.addView(view, FrameLayout.LayoutParams(-1, -1))
            webView.visibility = View.GONE
            WindowInsetsControllerCompat(window, raiz).apply {
                hide(WindowInsetsCompat.Type.systemBars())
                systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
            raiz.requestApplyInsets()
        }

        override fun onHideCustomView() = sairTelaCheia()

        override fun onShowFileChooser(
            view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams,
        ): Boolean {
            seletorArquivo?.onReceiveValue(null)
            seletorArquivo = callback
            var intentSeletor = params.createIntent()
            arquivoFoto().delete()
            if (params.acceptTypes.any { it.startsWith("image") }) {   // foto: oferece a camera alem da galeria
                val uri = uriFoto()
                val camera = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                    .putExtra(MediaStore.EXTRA_OUTPUT, uri)
                    .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                camera.clipData = ClipData.newRawUri("foto", uri)
                intentSeletor = Intent.createChooser(intentSeletor, null)
                    .putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(camera))
            }
            val querVideo = params.acceptTypes.any { it.startsWith("video") }
            if (querVideo) {   // "Filmar ou escolher video": oferece a camera alem da galeria
                intentSeletor = Intent.createChooser(intentSeletor, null).putExtra(
                    Intent.EXTRA_INITIAL_INTENTS, arrayOf(Intent(MediaStore.ACTION_VIDEO_CAPTURE)),
                )
            }
            return try {
                escolherArquivo.launch(intentSeletor)
                true
            } catch (e: ActivityNotFoundException) {
                seletorArquivo = null
                false
            }
        }

        override fun onPermissionRequest(request: PermissionRequest) = request.deny()

        override fun onConsoleMessage(m: ConsoleMessage): Boolean {
            Log.i("TreinoWeb", "${m.message()} (${m.sourceId()}:${m.lineNumber()})")
            return true
        }

        override fun onCreateWindow(view: WebView, d: Boolean, u: Boolean, r: Message?) = false
    }

    private fun sairTelaCheia() {
        val v = telaCheia ?: return
        raiz.removeView(v)
        telaCheia = null
        webView.visibility = View.VISIBLE
        WindowInsetsControllerCompat(window, raiz).show(WindowInsetsCompat.Type.systemBars())
        telaCheiaCallback?.onCustomViewHidden()
        telaCheiaCallback = null
        raiz.requestApplyInsets()
    }

    companion object {
        private const val TAG = "Casca"
        private const val ALTURA_FAIXA_DP = 44

        /** adb shell am start -n <appId>/br.com.treino.casca.MainActivity --ez diag true ; adb logcat -s TreinoWeb */
        private const val JS_DIAG = """
            (async()=>{const o={};try{
              o.sw=(await navigator.serviceWorker.getRegistrations()).map(r=>({scope:r.scope,ativo:!!r.active}));
              o.controlado=!!navigator.serviceWorker.controller;
              o.caches=await caches.keys();
              o.persistido=navigator.storage&&navigator.storage.persisted?await navigator.storage.persisted():null;
              const v=localStorage.getItem("treino:v1"); o.treinoV1_bytes=v?v.length:null;
              o.wakeLock=!!navigator.wakeLock; o.ponte=typeof TreinoPonte; o.ua=navigator.userAgent;
            }catch(e){o.erro=String(e)} console.log("DIAG "+JSON.stringify(o));})();
        """
    }
}
