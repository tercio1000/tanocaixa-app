/* ============================================================
   ARQUIVO: app/telas/notas-fiscais.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica do esqueleto da tela "Notas fiscais".
============================================================ */

/* ===== INÍCIO: ACESSO E MENU ===== */
const perfil = exigirLogin("notas");
if (perfil) {
  montarTopoEMenu(perfil, "notas");
}
/* ===== FIM: ACESSO E MENU ===== */

if (perfil) {

  /* ===== INÍCIO: FORMULÁRIO ===== */
  /* Quem não pode lançar não vê o formulário. */
  const PODE_LANCAR = ["gestor"];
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

  /* ===== INÍCIO: CÁLCULOS DA NOTA ===== */
  /* imposto = valor x percentual | líquido = valor - imposto */
  function calcularNota() {
    const valor = parseFloat(document.getElementById("valor").value) || 0;
    const percentual = parseFloat(document.getElementById("percentual").value) || 0;
    const imposto = valor * (percentual / 100);
    const liquido = valor - imposto;
    document.getElementById("calc-nota").textContent = formatarMoeda(valor);
    document.getElementById("calc-imposto").textContent = formatarMoeda(imposto);
    document.getElementById("calc-produto").textContent = formatarMoeda(imposto);
    document.getElementById("calc-liquido").textContent = formatarMoeda(liquido);
  }
  document.getElementById("valor").addEventListener("input", calcularNota);
  document.getElementById("percentual").addEventListener("input", calcularNota);
  /* ===== FIM: CÁLCULOS DA NOTA ===== */
}

/* FIM DO ARQUIVO: app/telas/notas-fiscais.js */