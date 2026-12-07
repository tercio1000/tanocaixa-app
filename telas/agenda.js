/* ============================================================
   ARQUIVO: app/telas/agenda.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica da Agenda de vencimentos, ligada ao Supabase:
           mostra contas fixas e parcelas a pagar por data (função
           agenda do banco), destaca as parcelas atrasadas, permite
           marcar parcela como paga e avisa (janela com som e soneca)
           o que vence hoje ou amanhã.
   PERMISSÕES (valem no banco): Gestor e Ajudante marcam parcelas como
           pagas; os demais apenas visualizam.
   OBS: contas fixas não têm "pago/a pagar" no sistema; elas aparecem
        em cada data de vencimento. Só parcelas ficam atrasadas.
============================================================ */

/* ===== INÍCIO: CONFIGURAÇÃO ===== */
const PODE_MARCAR_PAGA = ["gestor", "ajudante"];
const perfil = exigirLogin("agenda");
/* ===== FIM: CONFIGURAÇÃO ===== */

/* ===== INÍCIO: DATAS E TEXTOS ===== */
function doisDigitos(n) { return String(n).padStart(2, "0"); }

function paraISO(d) {
  return d.getFullYear() + "-" + doisDigitos(d.getMonth() + 1) + "-" + doisDigitos(d.getDate());
}

function hojeISO() { return paraISO(new Date()); }

/* Soma dias a uma data AAAA-MM-DD (usa o calendário local, sem erro de fuso). */
function somarDias(iso, dias) {
  const [a, m, d] = iso.split("-").map(Number);
  return paraISO(new Date(a, m - 1, d + dias));
}

/* "2026-11-10" -> "10/11/2026" */
function dataBR(iso) {
  const [a, m, d] = iso.split("-");
  return d + "/" + m + "/" + a;
}

const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/* "Hoje", "Amanhã" ou "seg 08/12". */
function rotuloData(iso) {
  const hoje = hojeISO();
  if (iso === hoje) return "Hoje";
  if (iso === somarDias(hoje, 1)) return "Amanhã";
  const [a, m, d] = iso.split("-").map(Number);
  return DIAS_SEMANA[new Date(a, m - 1, d).getDay()] + " " + doisDigitos(d) + "/" + doisDigitos(m);
}

function traduzirErro(erro) {
  const msg = String((erro && (erro.message || erro.details)) || "");
  const codigo = erro && erro.code;
  if (codigo === "42501" || /permission denied|row-level security/i.test(msg)) return "Você não tem permissão para esta ação.";
  return "Não foi possível carregar a agenda. Confira sua internet e tente de novo.";
}
/* ===== FIM: DATAS E TEXTOS ===== */

/* ===== INÍCIO: MENSAGENS NA TELA ===== */
let temporizadorMensagem = null;

function mostrarMensagem(texto) {
  const caixa = document.getElementById("mensagem");
  caixa.textContent = texto;
  caixa.hidden = false;
  clearTimeout(temporizadorMensagem);
  temporizadorMensagem = setTimeout(() => { caixa.hidden = true; }, 4000);
}

function mostrarErroLista(texto) {
  const caixa = document.getElementById("erro-lista");
  caixa.textContent = texto;
  caixa.hidden = !texto;
}
/* ===== FIM: MENSAGENS NA TELA ===== */

/* ===== INÍCIO: DESENHO DAS LISTAS ===== */
function celula(texto, classe) {
  const td = document.createElement("td");
  td.textContent = texto;
  if (classe) td.className = classe;
  return td;
}

function celulaAcao(item) {
  const td = document.createElement("td");
  td.className = "acoes";
  if (item.tipo === "Parcela" && PODE_MARCAR_PAGA.includes(perfil)) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "botao-mini";
    b.textContent = "Marcar paga";
    b.addEventListener("click", () => marcarParcelaPaga(item));
    td.appendChild(b);
  }
  return td;
}

function desenharAtrasadas(itens) {
  const area = document.getElementById("area-atrasadas");
  const corpo = document.getElementById("lista-atrasadas");
  corpo.innerHTML = "";
  area.hidden = itens.length === 0;
  itens.forEach((item) => {
    const tr = document.createElement("tr");
    tr.append(
      celula(dataBR(item.vencimento)),
      celula(item.descricao),
      celula(formatarMoeda(item.valor), "direita"),
      celulaAcao(item)
    );
    corpo.appendChild(tr);
  });
  document.getElementById("th-acoes-atrasadas").hidden = !PODE_MARCAR_PAGA.includes(perfil);
}

function desenharProximos(itens) {
  const corpo = document.getElementById("lista");
  corpo.innerHTML = "";
  document.getElementById("lista-vazia").hidden = itens.length > 0;

  let totalCentavos = 0;
  itens.forEach((item) => {
    totalCentavos += Math.round(Number(item.valor) * 100);
    const tr = document.createElement("tr");
    tr.append(
      celula(rotuloData(item.vencimento)),
      celula(item.descricao),
      celula(item.tipo),
      celula(formatarMoeda(item.valor), "direita"),
      celulaAcao(item)
    );
    corpo.appendChild(tr);
  });

  document.getElementById("total-periodo").textContent = itens.length
    ? itens.length + (itens.length === 1 ? " vencimento" : " vencimentos") + " · Total " + formatarMoeda(totalCentavos / 100)
    : "";
  document.getElementById("th-acoes").hidden = !PODE_MARCAR_PAGA.includes(perfil);
}
/* ===== FIM: DESENHO DAS LISTAS ===== */

/* ===== INÍCIO: BUSCA NO BANCO ===== */
async function consultarAgenda(sb, inicio, fim) {
  const { data, error } = await sb.rpc("agenda", { p_inicio: inicio, p_fim: fim });
  if (error) throw error;
  return (data || []).map((l) => ({
    vencimento: l.vencimento,
    descricao: l.descricao,
    tipo: l.tipo,
    valor: Number(l.valor),
    origemId: l.origem_id
  }));
}

async function carregarAgenda() {
  mostrarErroLista("");
  const dias = parseInt(document.getElementById("periodo").value, 10);
  const hoje = hojeISO();
  try {
    const sb = await obterSupabase();
    const [proximos, atrasadas] = await Promise.all([
      consultarAgenda(sb, hoje, somarDias(hoje, dias)),
      /* Só parcelas ficam "atrasadas": conta fixa não tem controle de pago. */
      consultarAgenda(sb, "2000-01-01", somarDias(hoje, -1)).then((l) => l.filter((i) => i.tipo === "Parcela"))
    ]);
    desenharAtrasadas(atrasadas);
    desenharProximos(proximos);
    avisarVencimentos(proximos, atrasadas);
  } catch (e) {
    mostrarErroLista(traduzirErro(e));
  }
}
/* ===== FIM: BUSCA NO BANCO ===== */

/* ===== INÍCIO: MARCAR PARCELA PAGA ===== */
async function marcarParcelaPaga(item) {
  mostrarErroLista("");
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb.from("parcelas")
      .update({ paga: true, paga_em: hojeISO() })
      .eq("id", item.origemId)
      .select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw { code: "42501", message: "permission denied" };
    mostrarMensagem("Parcela marcada como paga.");
    await carregarAgenda();
  } catch (e) {
    mostrarErroLista(traduzirErro(e));
  }
}
/* ===== FIM: MARCAR PARCELA PAGA ===== */

/* ===== INÍCIO: AVISO DENTRO DO APP ===== */
/* Ao abrir a agenda, avisa (com som e soneca) o que vence hoje ou amanhã e o
   que está atrasado. Mostra uma vez por dia em cada aba, para não repetir
   a cada recarga. Os avisos por push e e-mail virão em outra etapa. */
function avisarVencimentos(proximos, atrasadas) {
  const hoje = hojeISO();
  const amanha = somarDias(hoje, 1);
  const deHoje = proximos.filter((i) => i.vencimento === hoje);
  const deAmanha = proximos.filter((i) => i.vencimento === amanha);
  if (!deHoje.length && !deAmanha.length && !atrasadas.length) return;

  const chave = "tanocaixa_aviso_" + hoje;
  try {
    if (sessionStorage.getItem(chave)) return;
    sessionStorage.setItem(chave, "1");
  } catch (e) { /* sem armazenamento: avisa mesmo assim */ }

  const linhas = [];
  const resumir = (rotulo, lista) => {
    if (!lista.length) return;
    const total = lista.reduce((s, i) => s + Math.round(i.valor * 100), 0) / 100;
    linhas.push(rotulo + ": " + lista.map((i) => i.descricao).join(", ") + " (" + formatarMoeda(total) + ")");
  };
  resumir("Atrasadas", atrasadas);
  resumir("Vencem hoje", deHoje);
  resumir("Vencem amanhã", deAmanha);

  const titulo = atrasadas.length || deHoje.length ? "Você tem contas para pagar" : "Conta vence amanhã";
  mostrarAlerta({ titulo: titulo, texto: linhas.join(" · ") });
}
/* ===== FIM: AVISO DENTRO DO APP ===== */

/* ===== INÍCIO: INICIAR A TELA ===== */
if (perfil) {
  montarTopoEMenu(perfil, "agenda");
  document.getElementById("periodo").addEventListener("change", carregarAgenda);
  carregarAgenda();
}
/* ===== FIM: INICIAR A TELA ===== */

/* FIM DO ARQUIVO: app/telas/agenda.js */