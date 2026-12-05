/* ============================================================
   ARQUIVO: app/telas/redefinir-senha.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Confere o link de recuperação (o Supabase abre uma sessão
           temporária) e grava a nova senha.
============================================================ */

/* ===== INÍCIO: ELEMENTOS ===== */
const elAguarde = document.getElementById("redef-aguarde");
const formRedef = document.getElementById("form-redefinir");
const elErro = document.getElementById("redef-erro");
const elOk = document.getElementById("redef-ok");
const elInvalido = document.getElementById("redef-invalido");
const botaoRedef = document.getElementById("btn-redefinir");
let linkValido = false;

function liberarFormulario() {
  if (linkValido) return;
  linkValido = true;
  elAguarde.hidden = true;
  elInvalido.hidden = true;
  formRedef.hidden = false;
}

function mostrarInvalido() {
  if (linkValido) return;
  elAguarde.hidden = true;
  elInvalido.hidden = false;
  document.getElementById("link-final").textContent = "Pedir novo link";
  document.getElementById("link-final").href = "recuperar-senha.html";
}
/* ===== FIM: ELEMENTOS ===== */

/* ===== INÍCIO: CONFERIR O LINK ===== */
(async function iniciar() {
  try {
    const sb = await obterSupabase();
    sb.auth.onAuthStateChange((evento) => {
      if (evento === "PASSWORD_RECOVERY") liberarFormulario();
    });
    /* Dá um tempo para o Supabase ler o link; se não vier sessão, o link não vale. */
    setTimeout(async () => {
      const { data } = await sb.auth.getSession();
      if (data.session) liberarFormulario(); else mostrarInvalido();
    }, 1500);
  } catch (e) { mostrarInvalido(); }
})();
/* ===== FIM: CONFERIR O LINK ===== */

/* ===== INÍCIO: SALVAR A NOVA SENHA ===== */
formRedef.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const s1 = document.getElementById("nova-senha").value;
  const s2 = document.getElementById("nova-senha2").value;
  if (s1.length < 6) { elErro.textContent = "A senha precisa ter pelo menos 6 caracteres."; elErro.hidden = false; return; }
  if (s1 !== s2) { elErro.textContent = "As duas senhas não são iguais."; elErro.hidden = false; return; }
  elErro.hidden = true;

  botaoRedef.disabled = true;
  botaoRedef.textContent = "Salvando...";
  try {
    const sb = await obterSupabase();
    const { error } = await sb.auth.updateUser({ password: s1 });
    if (error) {
      elErro.textContent = /different from the old/i.test(error.message || "")
        ? "Escolha uma senha diferente da anterior."
        : "Não foi possível salvar. Peça um novo link e tente de novo.";
      elErro.hidden = false;
      return;
    }
    await sb.auth.signOut();
    limparSessao();
    formRedef.hidden = true;
    elOk.hidden = false;
    document.getElementById("link-final").textContent = "Entrar com a nova senha";
  } catch (e) {
    elErro.textContent = "Não foi possível salvar agora. Confira sua internet.";
    elErro.hidden = false;
  } finally {
    botaoRedef.disabled = false;
    botaoRedef.textContent = "Salvar nova senha";
  }
});
/* ===== FIM: SALVAR A NOVA SENHA ===== */

/* FIM DO ARQUIVO: app/telas/redefinir-senha.js */