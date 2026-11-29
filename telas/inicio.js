/* ============================================================
   ARQUIVO: app/telas/inicio.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica da tela inicial: protege o acesso, monta o menu,
           preenche os resumos e os atalhos rápidos conforme o perfil.
============================================================ */

/* ===== INÍCIO: ATALHOS RÁPIDOS ===== */
const ATALHOS = [
  { nome: "+ Novo recebimento", arquivo: "recebimentos.html",   perfis: ["gestor", "ajudante"] },
  { nome: "+ Novo pagamento",   arquivo: "pagamentos.html",     perfis: ["gestor", "ajudante"] },
  { nome: "+ Nova nota fiscal", arquivo: "notas-fiscais.html",  perfis: ["gestor"] },
  { nome: "Ver vencimentos",    arquivo: "agenda.html",         perfis: TODOS }
];
/* ===== FIM: ATALHOS RÁPIDOS ===== */

/* ===== INÍCIO: RESUMO DO MÊS ===== */
/* Valores zerados por enquanto; virão do backend nos próximos passos. */
function preencherResumo() {
  const recebimentos = 0;
  const pagamentos = 0;
  const totalNotas = 0;
  document.getElementById("resumo-recebimentos").textContent = formatarMoeda(recebimentos);
  document.getElementById("resumo-pagamentos").textContent = formatarMoeda(pagamentos);
  document.getElementById("resumo-saldo").textContent = formatarMoeda(recebimentos - pagamentos);
  document.getElementById("resumo-notas").textContent = String(totalNotas);
}
/* ===== FIM: RESUMO DO MÊS ===== */

/* ===== INÍCIO: MONTAGEM DA TELA ===== */
function montarAtalhos(perfil) {
  const area = document.getElementById("atalhos");
  ATALHOS.filter((a) => a.perfis.includes(perfil)).forEach((a) => {
    const link = document.createElement("a");
    link.href = a.arquivo;
    link.textContent = a.nome;
    area.appendChild(link);
  });
}

const perfil = exigirLogin("inicio");
if (perfil) {
  montarTopoEMenu(perfil, "inicio");
  preencherResumo();
  montarAtalhos(perfil);
}
/* ===== FIM: MONTAGEM DA TELA ===== */

/* FIM DO ARQUIVO: app/telas/inicio.js */
