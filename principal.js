/* ============================================================
   ARQUIVO: app/principal.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica da tela de login (index.html), com o login real do
           Supabase: e-mail e senha, conferência do perfil e entrada
           automática de quem já está logado.
============================================================ */

/* ===== INÍCIO: ELEMENTOS E MENSAGENS ===== */
const formLogin = document.getElementById("form-login");
const campoErro = document.getElementById("login-erro");
const campoAviso = document.getElementById("login-ok");
const botaoEntrar = formLogin.querySelector("button[type=submit]");

function mostrarErro(texto) {
  campoErro.textContent = texto;
  campoErro.hidden = false;
  campoAviso.hidden = true;
}

function mostrarAviso(texto) {
  campoAviso.textContent = texto;
  campoAviso.hidden = false;
  campoErro.hidden = true;
}

/* Traduz os erros do Supabase para mensagens claras. */
function traduzirErroLogin(erro) {
  const msg = String((erro && erro.message) || "");
  if (/email not confirmed/i.test(msg)) return "Confirme seu e-mail antes de entrar. Procure a mensagem na sua caixa de entrada (e no spam).";
  if (/invalid login credentials/i.test(msg)) return "E-mail ou senha incorretos.";
  if (/rate limit|too many/i.test(msg)) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  return "Não foi possível entrar agora. Confira sua internet e tente de novo.";
}
/* ===== FIM: ELEMENTOS E MENSAGENS ===== */

/* ===== INÍCIO: CONCLUIR A ENTRADA ===== */
/* Depois do login, confere se existe perfil ativo e abre a tela inicial. */
async function concluirEntrada(sb) {
  const { data: linhas, error } = await sb.rpc("meu_perfil");
  if (error) throw error;
  const perfil = Array.isArray(linhas) ? linhas[0] : linhas;

  if (!perfil) {
    await sb.auth.signOut();
    mostrarErro("Sua conta ainda não tem acesso liberado. Fale com o gestor da empresa.");
    return false;
  }
  if (!perfil.ativo) {
    await sb.auth.signOut();
    mostrarErro("Seu acesso foi desativado pelo gestor.");
    return false;
  }
  salvarSessao(perfil.papel, perfil.nome, perfil.empresa_nome);
  window.location.href = "telas/inicio.html";
  return true;
}
/* ===== FIM: CONCLUIR A ENTRADA ===== */

/* ===== INÍCIO: LOGIN ===== */
formLogin.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const email = document.getElementById("login-usuario").value.trim();
  const senha = document.getElementById("login-senha").value;

  if (!email || !senha) { mostrarErro("Preencha o e-mail e a senha."); return; }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    mostrarErro("Digite um e-mail válido. Por enquanto o acesso é só por e-mail; o acesso por WhatsApp virá em uma próxima versão.");
    return;
  }

  botaoEntrar.disabled = true;
  botaoEntrar.textContent = "Entrando...";
  try {
    const sb = await obterSupabase();
    const { error } = await sb.auth.signInWithPassword({ email: email, password: senha });
    if (error) { mostrarErro(traduzirErroLogin(error)); return; }
    await concluirEntrada(sb);
  } catch (e) {
    mostrarErro("Não foi possível entrar agora. Confira sua internet e tente de novo.");
  } finally {
    botaoEntrar.disabled = false;
    botaoEntrar.textContent = "Entrar";
  }
});
/* ===== FIM: LOGIN ===== */

/* ===== INÍCIO: ESQUECI A SENHA ===== */
document.getElementById("btn-esqueci").addEventListener("click", () => {
  window.location.href = "telas/recuperar-senha.html";
});
/* ===== FIM: ESQUECI A SENHA ===== */

/* ===== INÍCIO: AO ABRIR A PÁGINA ===== */
/* 1) Mostra o motivo de ter voltado ao login (?motivo=...).
   2) Se já existe login válido (ex.: acabou de confirmar o e-mail, ou o app
      instalado foi reaberto), entra direto. */
(async function iniciar() {
  const motivo = new URLSearchParams(window.location.search).get("motivo");
  if (motivo === "desativado") mostrarErro("Seu acesso foi desativado pelo gestor.");
  if (motivo === "expirou") mostrarAviso("Sua sessão terminou. Entre novamente.");

  try {
    const sb = await obterSupabase();
    const { data } = await sb.auth.getSession();
    if (data.session && motivo !== "desativado") await concluirEntrada(sb);
  } catch (e) { /* sem internet: fica na tela de login */ }
})();
/* ===== FIM: AO ABRIR A PÁGINA ===== */

/* FIM DO ARQUIVO: app/principal.js */