/* ============================================================
   ARQUIVO: app/telas/inicio.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica da tela inicial: protege o acesso, monta o menu,
           mostra o resumo do mês (números reais do Supabase) e os
           atalhos rápidos conforme o perfil.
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
function hojeISO() {
  const d = new Date();
  const dois = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + dois(d.getMonth() + 1) + "-" + dois(d.getDate());
}

function mostrarResumo(recebido, pago, notas) {
  document.getElementById("resumo-recebimentos").textContent = formatarMoeda(recebido);
  document.getElementById("resumo-pagamentos").textContent = formatarMoeda(pago);
  document.getElementById("resumo-saldo").textContent = formatarMoeda(recebido - pago);
  document.getElementById("resumo-notas").textContent = String(notas);
}

/* Busca os totais do mês atual no banco (função resumo_mensal).
   Se não conseguir (ex.: sem internet), mantém os valores zerados. */
async function preencherResumo() {
  mostrarResumo(0, 0, 0);
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb.rpc("resumo_mensal", { p_mes: hojeISO() });
    if (error) throw error;
    const r = Array.isArray(data) ? data[0] : data;
    if (r) mostrarResumo(Number(r.total_recebido), Number(r.total_pago), Number(r.qtd_notas));
  } catch (e) { /* mantém zerado */ }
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