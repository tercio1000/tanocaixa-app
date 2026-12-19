/* ============================================================
   ARQUIVO: app/componentes/termos-aviso.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Guarda a versão atual dos Termos de Uso / Política de
           Privacidade e leva para a tela de aceite quem ainda não
           aceitou essa versão (contas antigas, convidados ou depois de
           uma versão nova dos textos).
   QUANDO OS TEXTOS MUDAREM (ex.: depois da revisão do advogado):
           1) atualize telas/termos.html e telas/privacidade.html;
           2) mude VERSAO_TERMOS aqui para a data nova (AAAA-MM-DD);
           todos os usuários verão a tela de aceite no próximo acesso.
   SEGURANÇA: se não for possível consultar o banco, a pessoa NÃO é
           bloqueada (a tela de aceite só aparece quando o banco confirma
           que a versão aceita é diferente).
============================================================ */

/* ===== INÍCIO: VERSÃO DOS TEXTOS ===== */
const VERSAO_TERMOS = "2026-12-13";
/* ===== FIM: VERSÃO DOS TEXTOS ===== */

/* ===== INÍCIO: CONFERIR O ACEITE ===== */
(async function conferirAceiteDosTermos() {
  try {
    const tela = location.pathname.split("/").pop().replace(".html", "");
    /* Telas públicas: não pedem aceite. */
    const PUBLICAS = ["", "index", "entrar", "termos", "privacidade", "aceitar-termos", "cadastro",
      "confirmar-convite", "recuperar-senha", "redefinir-senha"];
    if (PUBLICAS.includes(tela)) return;

    const sb = await obterSupabase();
    const { data: sessao } = await sb.auth.getSession();
    if (!sessao || !sessao.session) return;

    const { data, error } = await sb.rpc("meus_termos");
    if (error || !Array.isArray(data) || data.length === 0) return;
    if (data[0].versao === VERSAO_TERMOS) return;

    location.replace(new URL("aceitar-termos.html", location.href).href);
  } catch (e) {
    /* Sem internet ou sem o banco atualizado: não bloqueia ninguém. */
  }
})();
/* ===== FIM: CONFERIR O ACEITE ===== */

/* FIM DO ARQUIVO: app/componentes/termos-aviso.js */