package br.com.treino.casca

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class AtualizadorTest {
    private val base = Atualizador.PREFIXO_DOWNLOAD

    private fun release(tag: String, nome: String = "casca.apk", url: String? = null, tamanho: Long = 1000,
                        draft: Boolean = false, pre: Boolean = false) =
        """{"tag_name":"$tag","draft":$draft,"prerelease":$pre,"assets":[{"name":"$nome","size":$tamanho,
            "browser_download_url":"${url ?: "$base$tag/$nome"}"}]}"""

    private fun lista(vararg r: String) = "[" + r.joinToString(",") + "]"

    @Test fun `pega a release mais nova que a instalada`() {
        val v = Atualizador.escolher(lista(release("casca-v5"), release("casca-v9"), release("casca-v7")), 6)!!
        assertEquals(9L, v.codigo)
        assertEquals("casca-v9", v.tag)
    }

    @Test fun `sem versao nova devolve null`() {
        assertNull(Atualizador.escolher(lista(release("casca-v5")), 5))
        assertNull(Atualizador.escolher(lista(release("casca-v5")), 8))
    }

    @Test fun `ignora rascunho pre-lancamento e tag de outro tipo`() {
        val j = lista(release("casca-v20", draft = true), release("casca-v21", pre = true),
            release("site-v22"), release("casca-v23x"), release("casca-v3"))
        assertEquals(3L, Atualizador.escolher(j, 1)!!.codigo)
    }

    @Test fun `so aceita o apk esperado e de dentro do repositorio`() {
        assertNull(Atualizador.escolher(lista(release("casca-v9", nome = "outro.apk")), 1))
        assertNull(Atualizador.escolher(lista(release("casca-v9", url = "https://exemplo.com/casca.apk")), 1))
        assertNull(Atualizador.escolher(lista(release("casca-v9", tamanho = 0)), 1))
        assertNull(Atualizador.escolher(lista(release("casca-v9", tamanho = 500L * 1024 * 1024)), 1))
    }

    @Test fun `aceita o endereco com a grafia real devolvida pelo GitHub`() {
        // a API devolve "RubemCezar" (maiusculas); o prefixo guardado e minusculo
        val url = "https://github.com/RubemCezar/Treino/releases/download/casca-v9/casca.apk"
        assertEquals(9L, Atualizador.escolher(lista(release("casca-v9", url = url)), 1)!!.codigo)
        // outro dono continua recusado
        assertNull(Atualizador.escolher(lista(release("casca-v9", url = "https://github.com/outro/Treino/releases/download/casca-v9/casca.apk")), 1))
    }

    @Test fun `resposta quebrada nao derruba`() {
        assertNull(Atualizador.escolher("nao e json", 1))
        assertNull(Atualizador.escolher("{}", 1))
        assertNull(Atualizador.escolher("[]", 1))
    }
}
