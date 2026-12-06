/* ============================================================
   ARQUIVO: app/telas/recuperar-senha.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Recuperação de senha por e-mail (Supabase): envia o link
           que leva à tela redefinir-senha.html.
   OBS: a resposta é a mesma exista ou não a conta, para não revelar
        quem é cadastrado.
============================================================ */

/* ===== INÍCIO: ENVIO DO PEDIDO ===== */
const formRecuperar = document.getElementById("form-recuperar");
const campoErroRec = document.getElementById("recuperar-erro");
const campoOkRec = document.getElementById("recuperar-ok");
const botaoEnviar = document.getElementById("btn-enviar");

function mostrarMensagemRec(texto, ehErro) {
  campoErroRec.hidden = !ehErro;
  campoOkRec.hidden = ehErro;
  (ehErro ? campoErroRec : campoOkRec).textContent = texto;
}

formRecuperar.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const email = document.getElementById("contato").value.trim();

  if (!/^\S+@\S+\.\S+$/.test(email)) {
    mostrarMensagemRec("Digite um e-mail válido.", true);
    return;
  }

  botaoEnviar.disabled = true;
  botaoEnviar.textContent = "Enviando...";
  try {
    const sb = await obterSupabase();
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: new URL("redefinir-senha.html", window.location.href).href
    });
    if (error && /rate limit|too many|seconds/i.test(error.message || "")) {
      mostrarMensagemRec("Muitos pedidos seguidos. Aguarde alguns minutos e tente de novo.", true);
      return;
    }
    mostrarMensagemRec("Se esse e-mail estiver cadastrado, você receberá o link em instantes. Confira também o spam.", false);
  } catch (e) {
    mostrarMensagemRec("Não foi possível enviar agora. Confira sua internet e tente de novo.", true);
  } finally {
    botaoEnviar.disabled = false;
    botaoEnviar.textContent = "Enviar link";
  }
});
/* ===== FIM: ENVIO DO PEDIDO ===== */

/* FIM DO ARQUIVO: app/telas/recuperar-senha.js */