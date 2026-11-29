/* ============================================================
   ARQUIVO: app/telas/recebimentos.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica do esqueleto da tela "Recebimentos".
============================================================ */

/* ===== INÍCIO: ACESSO E MENU ===== */
const perfil = exigirLogin("recebimentos");
if (perfil) {
  montarTopoEMenu(perfil, "recebimentos");
}
/* ===== FIM: ACESSO E MENU ===== */

if (perfil) {

  /* ===== INÍCIO: FORMULÁRIO ===== */
  /* Quem não pode lançar não vê o formulário. */
  const PODE_LANCAR = ["gestor", "ajudante"];
  if (!PODE_LANCAR.includes(perfil)) {
    document.getElementById("area-form").hidden = true;
  }
  
  document.getElementById("form-lancamento").addEventListener("submit", (evento) => {
    evento.preventDefault();
    const msg = document.getElementById("mensagem");
    msg.textContent = "Salvar será ligado ao backend no próximo passo.";
    msg.hidden = false;
  });
  /* ===== FIM: FORMULÁRIO ===== */

}

/* FIM DO ARQUIVO: app/telas/recebimentos.js */
