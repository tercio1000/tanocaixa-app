/* ============================================================
   ARQUIVO: app/telas/confirmar-convite.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica do esqueleto de confirmação de convite.
   OBS: Ainda sem backend. O convite real virá com um código na
        própria mensagem; aqui só validamos o formato dos campos.
============================================================ */

/* ===== INÍCIO: CONFIRMAÇÃO ===== */
document.getElementById("form-convite").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const erro = document.getElementById("convite-erro");
  const ok = document.getElementById("convite-ok");
  const codigo = document.getElementById("codigo").value.trim();
  const senha = document.getElementById("senha").value;
  const senha2 = document.getElementById("senha2").value;

  let mensagem = "";
  if (!/^\d{6}$/.test(codigo)) mensagem = "Digite o código de 6 números que você recebeu.";
  else if (senha.length < 8) mensagem = "A senha precisa ter pelo menos 8 caracteres.";
  else if (senha !== senha2) mensagem = "A confirmação não é igual à senha.";

  if (mensagem) {
    erro.textContent = mensagem;
    erro.hidden = false;
    ok.hidden = true;
    return;
  }

  erro.hidden = true;
  ok.textContent = "Convite confirmado! Seu acesso será liberado. (Validação real do código em construção.)";
  ok.hidden = false;
});
/* ===== FIM: CONFIRMAÇÃO ===== */

/* FIM DO ARQUIVO: app/telas/confirmar-convite.js */