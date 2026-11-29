/* ============================================================
   ARQUIVO: app/telas/recuperar-senha.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica do esqueleto de recuperação de senha.
   OBS: Ainda sem backend; o envio do link é simulado.
============================================================ */

/* ===== INÍCIO: ENVIO DO PEDIDO ===== */
document.getElementById("form-recuperar").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const contato = document.getElementById("contato").value.trim();
  const erro = document.getElementById("recuperar-erro");
  const ok = document.getElementById("recuperar-ok");

  const ehEmail = /^\S+@\S+\.\S+$/.test(contato);
  const ehTelefone = contato.replace(/\D/g, "").length >= 10;

  if (!ehEmail && !ehTelefone) {
    erro.textContent = "Digite um e-mail válido ou um WhatsApp com DDD.";
    erro.hidden = false;
    ok.hidden = true;
    return;
  }

  erro.hidden = true;
  /* Mesma resposta exista ou não a conta, para não revelar quem é cadastrado. */
  ok.textContent = "Se esse contato estiver cadastrado, você receberá o link em instantes. (Envio real em construção.)";
  ok.hidden = false;
});
/* ===== FIM: ENVIO DO PEDIDO ===== */

/* FIM DO ARQUIVO: app/telas/recuperar-senha.js */
