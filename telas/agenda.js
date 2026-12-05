/* ============================================================
   ARQUIVO: app/telas/agenda.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica do esqueleto da tela "Agenda de vencimentos".
============================================================ */

/* ===== INÍCIO: ACESSO E MENU ===== */
const perfil = exigirLogin("agenda");
if (perfil) {
  montarTopoEMenu(perfil, "agenda");
}
/* ===== FIM: ACESSO E MENU ===== */

if (perfil) {


}

/* ===== INÍCIO: TESTE DO ALERTA ===== */
document.getElementById("btn-testar-alerta").addEventListener("click", () => {
  mostrarAlerta({ titulo: "Conta vence amanhã", texto: "Aluguel - R$ 1.500,00 - vence amanhã." });
});
/* ===== FIM: TESTE DO ALERTA ===== */

/* FIM DO ARQUIVO: app/telas/agenda.js */
