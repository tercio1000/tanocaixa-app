/* ============================================================
   ARQUIVO: app/principal.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica da tela de login (index.html).
   OBS: Ainda sem backend. O login aceita qualquer dado preenchido
        e entra como Gestor. Será substituído pela API real.
============================================================ */

/* ===== INÍCIO: LOGIN ===== */
document.getElementById("form-login").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const usuario = document.getElementById("login-usuario").value.trim();
  const senha = document.getElementById("login-senha").value;
  const erro = document.getElementById("login-erro");

  if (!usuario || !senha) {
    erro.textContent = "Preencha e-mail ou WhatsApp e a senha.";
    erro.hidden = false;
    return;
  }
  erro.hidden = true;
  salvarSessao("gestor"); /* DEMONSTRAÇÃO: trocar pela API de login */
  window.location.href = "telas/inicio.html";
});
/* ===== FIM: LOGIN ===== */

/* ===== INÍCIO: ESQUECI A SENHA ===== */
document.getElementById("btn-esqueci").addEventListener("click", () => {
  window.location.href = "telas/recuperar-senha.html";
});
/* ===== FIM: ESQUECI A SENHA ===== */

/* FIM DO ARQUIVO: app/principal.js */
