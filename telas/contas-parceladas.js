/* ============================================================
   ARQUIVO: app/telas/contas-parceladas.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica da tela de Contas parceladas, ligada ao Supabase:
           cadastrar a compra, listar com o que falta pagar, ver as
           parcelas, marcar como paga (ou desfazer), editar e excluir.
   COMO FUNCIONA: ao salvar a compra, o banco cria as parcelas mês a mês.
           A última parcela ajusta os centavos para fechar o valor total.
   PERMISSÕES (valem no banco; aqui só escondemos o que não cabe ao perfil):
     - Gestor: cadastra, edita (nome e observação) e exclui a compra.
     - Gestor e Ajudante: marcam parcelas como pagas.
     - Colaboradores: apenas visualizam.
============================================================ */

/* ===== INÍCIO: CONFIGURAÇÃO ===== */
const TABELA = "contas_parceladas";
const PODE_LANCAR = ["gestor"];
const PODE_EXCLUIR = ["gestor"];
const PODE_MARCAR_PAGA = ["gestor", "ajudante"];

const perfil = exigirLogin("parceladas");
let editandoId = null;          /* id da compra em edição (ou null) */
let comprasAtuais = [];         /* compras que estão na tela */
let resumoParcelas = {};        /* por compra: { total, pagas, faltaCentavos } */
const abertas = new Set();      /* compras com as parcelas visíveis */
const parcelasCache = {};       /* parcelas já carregadas, por compra */
let parcelaEditadaPeloUsuario = false;
/* ===== FIM: CONFIGURAÇÃO ===== */

/* ===== INÍCIO: DATAS E TEXTOS ===== */
function doisDigitos(n) { return String(n).padStart(2, "0"); }

function hojeISO() {
  const d = new Date();
  return d.getFullYear() + "-" + doisDigitos(d.getMonth() + 1) + "-" + doisDigitos(d.getDate());
}

/* "2026-11-10" -> "10/11/2026" (sem passar por fuso horário) */
function dataBR(iso) {
  const [a, m, d] = iso.split("-");
  return d + "/" + m + "/" + a;
}

function traduzirErro(erro) {
  const msg = String((erro && (erro.message || erro.details)) || "");
  const codigo = erro && erro.code;
  if (codigo === "42501" || /permission denied|row-level security/i.test(msg)) return "Você não tem permissão para esta ação.";
  if (/check constraint|violates/i.test(msg)) return "Confira os dados: valores maiores que zero e até 120 parcelas.";
  return "Não foi possível concluir. Confira sua internet e tente de novo.";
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

function mostrarErroForm(texto) {
  const caixa = document.getElementById("erro-form");
  caixa.textContent = texto;
  caixa.hidden = !texto;
}

function mostrarErroLista(texto) {
  const caixa = document.getElementById("erro-lista");
  caixa.textContent = texto;
  caixa.hidden = !texto;
}
/* ===== FIM: MENSAGENS NA TELA ===== */

/* ===== INÍCIO: VALOR DA PARCELA (sugestão automática) ===== */
/* Sugere total / parcelas, arredondando para baixo em centavos: assim a
   última parcela (que ajusta os centavos) nunca fica menor que as outras. */
function sugerirParcela() {
  const total = parseFloat(document.getElementById("total").value);
  const n = parseInt(document.getElementById("parcelas").value, 10);
  const campo = document.getElementById("valorparcela");
  if (total > 0 && n >= 1 && !parcelaEditadaPeloUsuario) {
    campo.value = (Math.floor(Math.round(total * 100) / n) / 100).toFixed(2);
  }
  atualizarDica();
}

function atualizarDica() {
  const dica = document.getElementById("dica-parcela");
  const total = parseFloat(document.getElementById("total").value);
  const n = parseInt(document.getElementById("parcelas").value, 10);
  const parcela = parseFloat(document.getElementById("valorparcela").value);
  if (!(total > 0) || !(n >= 1) || !(parcela > 0)) { dica.textContent = ""; return; }
  const ultima = Math.round(total * 100 - Math.round(parcela * 100) * (n - 1)) / 100;
  if (n === 1) { dica.textContent = "Parcela única de " + formatarMoeda(total) + "."; return; }
  dica.textContent = ultima > 0
    ? (n - 1) + " parcelas de " + formatarMoeda(parcela) + " e a última de " + formatarMoeda(ultima) + " (ajuste de centavos)."
    : "";
}
/* ===== FIM: VALOR DA PARCELA ===== */

/* ===== INÍCIO: BUSCAS NO BANCO ===== */
/* O Supabase devolve no máximo 1000 linhas por pedido: busca em páginas. */
async function buscarTudo(montar) {
  const tamanho = 1000;
  let inicio = 0;
  let todas = [];
  for (;;) {
    const { data, error } = await montar().range(inicio, inicio + tamanho - 1);
    if (error) throw error;
    todas = todas.concat(data || []);
    if (!data || data.length < tamanho) break;
    inicio += tamanho;
  }
  return todas;
}

async function carregarParcelasDa(compraId) {
  const sb = await obterSupabase();
  const { data, error } = await sb
    .from("parcelas")
    .select("id, numero, vencimento, valor, paga, paga_em")
    .eq("conta_parcelada_id", compraId)
    .order("numero", { ascending: true });
  if (error) throw error;
  parcelasCache[compraId] = data || [];
  return parcelasCache[compraId];
}
/* ===== FIM: BUSCAS NO BANCO ===== */

/* ===== INÍCIO: LISTA ===== */
function botaoMini(texto, classeExtra, aoClicar) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "botao-mini" + (classeExtra ? " " + classeExtra : "");
  b.textContent = texto;
  b.addEventListener("click", aoClicar);
  return b;
}

/* Linha de detalhe com a tabela de parcelas de uma compra. */
function montarDetalhe(compra) {
  const tr = document.createElement("tr");
  const td = document.createElement("td");
  td.colSpan = 4;

  const parcelas = parcelasCache[compra.id];
  if (!parcelas) {
    td.textContent = "Carregando parcelas...";
    tr.appendChild(td);
    return tr;
  }

  const tabela = document.createElement("table");
  parcelas.forEach((p) => {
    const linha = document.createElement("tr");

    const tdNum = document.createElement("td");
    tdNum.textContent = p.numero + "/" + compra.num_parcelas;

    const tdData = document.createElement("td");
    tdData.textContent = dataBR(p.vencimento);

    const tdValor = document.createElement("td");
    tdValor.className = "direita";
    tdValor.textContent = formatarMoeda(p.valor);

    const tdSit = document.createElement("td");
    tdSit.textContent = p.paga ? "Paga" + (p.paga_em ? " em " + dataBR(p.paga_em) : "") : "A pagar";
    if (p.paga) tdSit.className = "sub";

    const tdAcao = document.createElement("td");
    tdAcao.className = "acoes";
    if (PODE_MARCAR_PAGA.includes(perfil)) {
      tdAcao.appendChild(botaoMini(p.paga ? "Desfazer" : "Marcar paga", "", () => alternarParcela(compra.id, p.id)));
    }

    linha.append(tdNum, tdData, tdValor, tdSit, tdAcao);
    tabela.appendChild(linha);
  });

  td.appendChild(tabela);
  tr.appendChild(td);
  return tr;
}

function desenharLista(compras) {
  comprasAtuais = compras;
  const corpo = document.getElementById("lista");
  corpo.innerHTML = "";
  document.getElementById("lista-vazia").hidden = compras.length > 0;

  let faltaTotal = 0;
  compras.forEach((compra) => {
    const r = resumoParcelas[compra.id] || { total: compra.num_parcelas, pagas: 0, faltaCentavos: Math.round(Number(compra.valor_total) * 100) };
    faltaTotal += r.faltaCentavos;

    const tr = document.createElement("tr");

    const tdNome = document.createElement("td");
    tdNome.textContent = compra.nome_compra;
    const sub = document.createElement("div");
    sub.className = "sub";
    sub.textContent = formatarMoeda(compra.valor_total) + " em " + compra.num_parcelas + "x" +
      (compra.observacao ? " · " + compra.observacao : "");
    tdNome.appendChild(sub);

    const quitada = r.pagas >= r.total;
    const tdParc = document.createElement("td");
    tdParc.textContent = quitada ? "Quitada" : r.pagas + " de " + r.total + " pagas";

    const tdFalta = document.createElement("td");
    tdFalta.className = "direita";
    tdFalta.textContent = formatarMoeda(r.faltaCentavos / 100);

    const tdAcoes = document.createElement("td");
    tdAcoes.className = "acoes";
    tdAcoes.appendChild(botaoMini(abertas.has(compra.id) ? "Ocultar parcelas" : "Ver parcelas", "", () => alternarDetalhe(compra.id)));
    if (PODE_LANCAR.includes(perfil)) {
      tdAcoes.appendChild(botaoMini("Editar", "", () => iniciarEdicao(compra.id)));
    }
    if (PODE_EXCLUIR.includes(perfil)) {
      tdAcoes.appendChild(botaoMini("Excluir", "botao-mini-perigo", () => excluirCompra(compra.id)));
    }

    tr.append(tdNome, tdParc, tdFalta, tdAcoes);
    corpo.appendChild(tr);
    if (abertas.has(compra.id)) corpo.appendChild(montarDetalhe(compra));
  });

  document.getElementById("total-mes").textContent = compras.length
    ? compras.length + (compras.length === 1 ? " compra" : " compras") +
      " · Falta pagar " + formatarMoeda(faltaTotal / 100)
    : "";
}

async function carregarLista() {
  mostrarErroLista("");
  try {
    const sb = await obterSupabase();
    const compras = await buscarTudo(() => sb
      .from(TABELA)
      .select("id, nome_compra, valor_total, num_parcelas, valor_parcela, primeiro_vencimento, observacao")
      .order("criado_em", { ascending: false }));

    const parcelas = await buscarTudo(() => sb
      .from("parcelas")
      .select("id, conta_parcelada_id, valor, paga")
      .order("id", { ascending: true }));

    resumoParcelas = {};
    parcelas.forEach((p) => {
      const r = resumoParcelas[p.conta_parcelada_id] || (resumoParcelas[p.conta_parcelada_id] = { total: 0, pagas: 0, faltaCentavos: 0 });
      r.total += 1;
      if (p.paga) r.pagas += 1; else r.faltaCentavos += Math.round(Number(p.valor) * 100);
    });

    desenharLista(compras);
    /* Atualiza as parcelas das compras que estavam abertas. */
    for (const id of Array.from(abertas)) {
      if (!compras.find((c) => c.id === id)) { abertas.delete(id); continue; }
      await carregarParcelasDa(id);
    }
    desenharLista(compras);
  } catch (e) {
    mostrarErroLista(traduzirErro(e));
  }
}

async function alternarDetalhe(id) {
  if (abertas.has(id)) {
    abertas.delete(id);
    desenharLista(comprasAtuais);
    return;
  }
  abertas.add(id);
  desenharLista(comprasAtuais);
  try {
    await carregarParcelasDa(id);
    desenharLista(comprasAtuais);
  } catch (e) {
    abertas.delete(id);
    desenharLista(comprasAtuais);
    mostrarErroLista(traduzirErro(e));
  }
}

/* Marca a parcela como paga (ou desfaz). */
async function alternarParcela(compraId, parcelaId) {
  const parcela = (parcelasCache[compraId] || []).find((p) => p.id === parcelaId);
  if (!parcela) return;
  mostrarErroLista("");
  try {
    const sb = await obterSupabase();
    const mudanca = parcela.paga ? { paga: false, paga_em: null } : { paga: true, paga_em: hojeISO() };
    const { data, error } = await sb.from("parcelas").update(mudanca).eq("id", parcelaId).select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw { code: "42501", message: "permission denied" };
    mostrarMensagem(parcela.paga ? "Pagamento da parcela desfeito." : "Parcela marcada como paga.");
    await carregarLista();
  } catch (e) {
    mostrarErroLista(traduzirErro(e));
  }
}
/* ===== FIM: LISTA ===== */

/* ===== INÍCIO: FORMULÁRIO ===== */
/* Na edição só nome e observação mudam: os demais campos ficam bloqueados. */
function bloquearCamposDeValor(bloquear) {
  ["total", "parcelas", "valorparcela", "vencimento"].forEach((id) => {
    document.getElementById(id).disabled = bloquear;
  });
  document.getElementById("aviso-edicao").hidden = !bloquear;
}

function limparFormulario() {
  editandoId = null;
  parcelaEditadaPeloUsuario = false;
  document.getElementById("form-lancamento").reset();
  bloquearCamposDeValor(false);
  document.getElementById("vencimento").value = hojeISO();
  document.getElementById("titulo-form").textContent = "Nova compra parcelada";
  document.getElementById("btn-salvar").textContent = "Salvar";
  document.getElementById("btn-cancelar").hidden = true;
  document.getElementById("dica-parcela").textContent = "";
  mostrarErroForm("");
}

function iniciarEdicao(id) {
  const compra = comprasAtuais.find((c) => c.id === id);
  if (!compra) return;
  editandoId = id;
  document.getElementById("nome").value = compra.nome_compra;
  document.getElementById("total").value = compra.valor_total;
  document.getElementById("parcelas").value = compra.num_parcelas;
  document.getElementById("valorparcela").value = compra.valor_parcela;
  document.getElementById("vencimento").value = compra.primeiro_vencimento;
  document.getElementById("obs").value = compra.observacao || "";
  bloquearCamposDeValor(true);
  document.getElementById("dica-parcela").textContent = "";
  document.getElementById("titulo-form").textContent = "Editando compra parcelada";
  document.getElementById("btn-salvar").textContent = "Salvar alterações";
  document.getElementById("btn-cancelar").hidden = false;
  mostrarErroForm("");
  document.getElementById("area-form").scrollIntoView({ behavior: "smooth", block: "start" });
}

/* Confere os campos; devolve o texto do erro ou "" se estiver certo. */
function validarFormulario() {
  if (!document.getElementById("nome").value.trim()) return "Informe o nome da compra.";
  if (editandoId) return "";
  const total = parseFloat(document.getElementById("total").value);
  if (!(total > 0)) return "Informe o valor total maior que zero.";
  const n = parseInt(document.getElementById("parcelas").value, 10);
  if (!(n >= 1 && n <= 120)) return "Informe o número de parcelas, entre 1 e 120.";
  const parcela = parseFloat(document.getElementById("valorparcela").value);
  if (!(parcela > 0)) return "Informe o valor da parcela.";
  if (n > 1 && Math.round(parcela * 100) * (n - 1) >= Math.round(total * 100)) {
    return "O valor da parcela está alto demais: as parcelas somariam mais que o valor total.";
  }
  if (n === 1 && Math.round(parcela * 100) !== Math.round(total * 100)) {
    return "Com uma parcela só, o valor da parcela deve ser igual ao valor total.";
  }
  if (!document.getElementById("vencimento").value) return "Informe o vencimento da primeira parcela.";
  return "";
}

async function salvarCompra(evento) {
  evento.preventDefault();
  const problema = validarFormulario();
  if (problema) { mostrarErroForm(problema); return; }
  mostrarErroForm("");

  const nome = document.getElementById("nome").value.trim();
  const obs = document.getElementById("obs").value.trim() || null;

  const botao = document.getElementById("btn-salvar");
  const textoOriginal = botao.textContent;
  botao.disabled = true;
  botao.textContent = "Salvando...";
  try {
    const sb = await obterSupabase();
    let resposta;
    if (editandoId) {
      /* .select() devolve as linhas alteradas: se vier vazio, o banco não permitiu. */
      resposta = await sb.from(TABELA).update({ nome_compra: nome, observacao: obs }).eq("id", editandoId).select("id");
      if (!resposta.error && (!resposta.data || resposta.data.length === 0)) {
        throw { code: "42501", message: "permission denied" };
      }
    } else {
      resposta = await sb.from(TABELA).insert({
        nome_compra: nome,
        valor_total: Math.round(parseFloat(document.getElementById("total").value) * 100) / 100,
        num_parcelas: parseInt(document.getElementById("parcelas").value, 10),
        valor_parcela: Math.round(parseFloat(document.getElementById("valorparcela").value) * 100) / 100,
        primeiro_vencimento: document.getElementById("vencimento").value,
        observacao: obs
      }).select("id");
    }
    if (resposta.error) throw resposta.error;

    const estavaEditando = Boolean(editandoId);
    limparFormulario();
    mostrarMensagem(estavaEditando ? "Compra atualizada." : "Compra salva e parcelas criadas.");
    await carregarLista();
  } catch (e) {
    mostrarErroForm(traduzirErro(e));
    botao.textContent = textoOriginal;
  } finally {
    botao.disabled = false;
  }
}

async function excluirCompra(id) {
  const compra = comprasAtuais.find((c) => c.id === id);
  if (!compra) return;
  const pergunta = "Excluir a compra " + compra.nome_compra + " (" + formatarMoeda(compra.valor_total) +
    ") e todas as suas parcelas? Essa ação fica registrada no histórico.";
  if (!window.confirm(pergunta)) return;

  mostrarErroLista("");
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb.from(TABELA).delete().eq("id", id).select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw { code: "42501", message: "permission denied" };
    abertas.delete(id);
    if (editandoId === id) limparFormulario();
    mostrarMensagem("Compra excluída.");
    await carregarLista();
  } catch (e) {
    mostrarErroLista(traduzirErro(e));
  }
}
/* ===== FIM: FORMULÁRIO ===== */

/* ===== INÍCIO: INICIAR A TELA ===== */
function iniciarTela() {
  montarTopoEMenu(perfil, "parceladas");

  /* Quem não cadastra não vê o formulário. */
  if (!PODE_LANCAR.includes(perfil)) {
    document.getElementById("area-form").hidden = true;
  }
  /* A coluna de ações sempre existe: todos podem abrir as parcelas. */

  document.getElementById("total").addEventListener("input", sugerirParcela);
  document.getElementById("parcelas").addEventListener("input", sugerirParcela);
  document.getElementById("valorparcela").addEventListener("input", () => {
    parcelaEditadaPeloUsuario = true;
    atualizarDica();
  });
  document.getElementById("form-lancamento").addEventListener("submit", salvarCompra);
  document.getElementById("btn-cancelar").addEventListener("click", limparFormulario);

  limparFormulario();
  carregarLista();
}

if (perfil) iniciarTela();
/* ===== FIM: INICIAR A TELA ===== */

/* FIM DO ARQUIVO: app/telas/contas-parceladas.js */