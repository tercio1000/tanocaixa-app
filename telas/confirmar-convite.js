/* ============================================================
   ARQUIVO: app/telas/confirmar-convite.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Cria a conta de quem foi convidado pelo Gestor (Supabase).
           O e-mail precisa ser o mesmo do convite: o banco encontra o
           convite pendente, define a empresa e o perfil, e o acesso só
           vale depois da confirmação pelo e-mail.
============================================================ */

/* ===== INÍCIO: ELEMENTOS ===== */
const formConvite = document.getElementById("form-convite");
const campoErro = document.getElementById("convite-erro");
const campoOk = document.getElementById("convite-ok");
const botaoConvite = document.getElementById("btn-convite");

/* O link do Gestor já traz o e-mail preenchido (?email=...). */
const emailDoLink = new URLSearchParams(window.location.search).get("email");
if (emailDoLink) document.getElementById("email").value = emailDoLink;

function mostrarErro(texto) {
  campoErro.textContent = texto;
  campoErro.hidden = false;
  campoOk.hidden = true;
}

function traduzirErroConvite(erro) {
  const msg = String((erro && erro.message) || "");
  if (/rate limit|too many|security purposes/i.test(msg)) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  if (/database error|saving new user|convite/i.test(msg)) {
    return "Não encontramos um convite válido para este e-mail. Confira o e-mail ou peça ao gestor um novo convite (eles valem por 7 dias).";
  }
  if (/password/i.test(msg)) return "A senha não foi aceita. Use pelo menos 8 caracteres.";
  return "Não foi possível criar o acesso agora. Confira sua internet e tente de novo.";
}
/* ===== FIM: ELEMENTOS ===== */

/* ===== INÍCIO: CRIAR O ACESSO ===== */
formConvite.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const email = document.getElementById("email").value.trim();
  const senha = document.getElementById("senha").value;
  const senha2 = document.getElementById("senha2").value;

  if (!/^\S+@\S+\.\S+$/.test(email)) { mostrarErro("Digite o e-mail que recebeu o convite."); return; }
  if (senha.length < 8) { mostrarErro("A senha precisa ter pelo menos 8 caracteres."); return; }
  if (senha !== senha2) { mostrarErro("A confirmação não é igual à senha."); return; }
  if (typeof VERSAO_TERMOS === "undefined") { mostrarErro("A página ainda está carregando. Aguarde um instante e tente de novo."); return; }
  if (!document.getElementById("aceite").checked) { mostrarErro("Para criar o acesso, marque que leu e aceita os Termos de Uso e a Política de Privacidade."); return; }

  campoErro.hidden = true;
  botaoConvite.disabled = true;
  botaoConvite.textContent = "Criando acesso...";
  try {
    const sb = await obterSupabase();
    const { error } = await sb.auth.signUp({
      email: email,
      password: senha,
      options: {
        emailRedirectTo: new URL("../entrar.html", window.location.href).href,
        data: { termos_versao: VERSAO_TERMOS }
      }
    });
    if (error) { mostrarErro(traduzirErroConvite(error)); return; }

    campoOk.textContent = "Quase lá! Enviamos uma mensagem de confirmação para " + email +
      ". Abra o e-mail (olhe também o spam) e clique no link para liberar o acesso.";
    campoOk.hidden = false;
    formConvite.reset();
  } catch (e) {
    mostrarErro("Não foi possível criar o acesso agora. Confira sua internet e tente de novo.");
  } finally {
    botaoConvite.disabled = false;
    botaoConvite.textContent = "Criar meu acesso";
  }
});
/* ===== FIM: CRIAR O ACESSO ===== */

/* FIM DO ARQUIVO: app/telas/confirmar-convite.js */