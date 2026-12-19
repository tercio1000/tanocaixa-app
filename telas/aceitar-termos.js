/* ============================================================
   ARQUIVO: app/telas/aceitar-termos.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Registra no banco o aceite dos Termos de Uso e da Política
           de Privacidade (versão e data) e libera o app.
============================================================ */

/* ===== INÍCIO: ELEMENTOS ===== */
const formAceite = document.getElementById("form-aceite");
const campoErroAceite = document.getElementById("aceite-erro");
const botaoAceitar = formAceite.querySelector("button[type=submit]");
/* ===== FIM: ELEMENTOS ===== */

/* ===== INÍCIO: SÓ QUEM ESTÁ LOGADO ===== */
(async function exigirLogin() {
  const sb = await obterSupabase();
  const { data } = await sb.auth.getSession();
  if (!data || !data.session) location.replace(new URL("../entrar.html", location.href).href);
})();
/* ===== FIM: SÓ QUEM ESTÁ LOGADO ===== */

/* ===== INÍCIO: ACEITAR ===== */
formAceite.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (!document.getElementById("aceite").checked) {
    campoErroAceite.textContent = "Marque que leu e aceita para continuar.";
    campoErroAceite.hidden = false;
    return;
  }
  if (typeof VERSAO_TERMOS === "undefined") {
    campoErroAceite.textContent = "A página ainda está carregando. Aguarde um instante e tente de novo.";
    campoErroAceite.hidden = false;
    return;
  }
  campoErroAceite.hidden = true;
  botaoAceitar.disabled = true;
  botaoAceitar.textContent = "Salvando...";
  try {
    const sb = await obterSupabase();
    const { error } = await sb.rpc("aceitar_termos", { p_versao: VERSAO_TERMOS });
    if (error) throw error;
    location.replace(new URL("inicio.html", location.href).href);
  } catch (e) {
    campoErroAceite.textContent = "Não foi possível salvar o aceite agora. Confira sua internet e tente de novo.";
    campoErroAceite.hidden = false;
    botaoAceitar.disabled = false;
    botaoAceitar.textContent = "Aceitar e continuar";
  }
});
/* ===== FIM: ACEITAR ===== */

/* ===== INÍCIO: SAIR ===== */
document.getElementById("btn-sair").addEventListener("click", async () => {
  try { const sb = await obterSupabase(); await sb.auth.signOut(); } catch (e) { /* segue */ }
  location.replace(new URL("../entrar.html", location.href).href);
});
/* ===== FIM: SAIR ===== */

/* FIM DO ARQUIVO: app/telas/aceitar-termos.js */