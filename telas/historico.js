/* ============================================================
   ARQUIVO: app/telas/historico.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica do Histórico de ações, ligada ao Supabase: mostra quem
           criou, editou ou excluiu cada registro, com os valores antigos
           e novos. Filtra por mês e por tipo e carrega de 50 em 50.
   PERMISSÕES (valem no banco): só o Gestor lê o histórico. Ninguém edita
           nem apaga: o banco grava tudo sozinho.
============================================================ */

/* ===== INÍCIO: CONFIGURAÇÃO ===== */
const perfil = exigirLogin("historico");
const POR_PAGINA = 50;
let deslocamento = 0;   /* quantas linhas já foram carregadas */

const NOMES_REGISTRO = {
  recebimentos: "recebimento",
  pagamentos: "pagamento",
  contas_fixas: "conta fixa",
  contas_parceladas: "compra parcelada",
  notas_fiscais: "nota fiscal",
  parcelas: "parcela"
};
const NOMES_TIPO = { entrada: "Entrada", saida: "Saída", outro: "Outro" };

/* Campos mostrados de cada tabela: [chave, rótulo, tipo do valor]. */
const CAMPOS = {
  recebimentos: [["cliente", "Cliente", "texto"], ["valor", "Valor", "moeda"], ["data", "Data", "data"], ["forma", "Forma", "texto"], ["observacao", "Observação", "texto"]],
  pagamentos: [["fornecedor", "Fornecedor", "texto"], ["valor", "Valor", "moeda"], ["data", "Data", "data"], ["categoria", "Categoria", "texto"], ["observacao", "Observação", "texto"]],
  contas_fixas: [["nome", "Nome", "texto"], ["valor", "Valor", "moeda"], ["vencimento", "Vencimento", "data"], ["recorrencia", "Recorrência", "texto"], ["num_parcelas", "Parcelas", "texto"], ["ativa", "Ativa", "bool"], ["observacao", "Observação", "texto"]],
  contas_parceladas: [["nome_compra", "Compra", "texto"], ["valor_total", "Valor total", "moeda"], ["num_parcelas", "Parcelas", "texto"], ["valor_parcela", "Valor da parcela", "moeda"], ["primeiro_vencimento", "1º vencimento", "data"], ["observacao", "Observação", "texto"]],
  notas_fiscais: [["numero", "Nº", "texto"], ["valor", "Valor", "moeda"], ["percentual_imposto", "Imposto", "pct"], ["data_emissao", "Emissão", "data"], ["observacao", "Observação", "texto"]],
  parcelas: [["numero", "Parcela", "texto"], ["vencimento", "Vencimento", "data"], ["valor", "Valor", "moeda"], ["paga", "Paga", "bool"], ["paga_em", "Paga em", "data"]]
};
/* ===== FIM: CONFIGURAÇÃO ===== */

/* ===== INÍCIO: FORMATAÇÃO ===== */
function doisDigitos(n) { return String(n).padStart(2, "0"); }

function hojeISO() {
  const d = new Date();
  return d.getFullYear() + "-" + doisDigitos(d.getMonth() + 1) + "-" + doisDigitos(d.getDate());
}

/* Início e fim do mês no fuso do usuário, em formato que o banco entende. */
function limitesDoMes(aaaaMm) {
  const [ano, mes] = aaaaMm.split("-").map(Number);
  return {
    ini: new Date(ano, mes - 1, 1).toISOString(),
    fim: new Date(ano, mes, 1).toISOString()
  };
}

function dataHoraBR(valor) {
  const d = new Date(valor);
  return doisDigitos(d.getDate()) + "/" + doisDigitos(d.getMonth() + 1) + "/" + d.getFullYear() +
    " " + doisDigitos(d.getHours()) + ":" + doisDigitos(d.getMinutes());
}

function dataBR(iso) {
  const [a, m, d] = String(iso).slice(0, 10).split("-");
  return d + "/" + m + "/" + a;
}

function formatarValor(tipo, valor) {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (tipo === "moeda") return formatarMoeda(valor);
  if (tipo === "data") return dataBR(valor);
  if (tipo === "bool") return valor ? "Sim" : "Não";
  if (tipo === "pct") return Number(valor).toLocaleString("pt-BR") + "%";
  return String(valor);
}

function traduzirErro(erro) {
  const codigo = erro && erro.code;
  if (codigo === "42501") return "Só o Gestor pode ver o histórico.";
  return "Não foi possível carregar o histórico. Confira sua internet e tente de novo.";
}
/* ===== FIM: FORMATAÇÃO ===== */

/* ===== INÍCIO: TEXTO DE CADA AÇÃO ===== */
/* Nome do registro, para saber de qual item se trata. */
function identificacao(tabela, obj) {
  if (!obj) return "";
  if (tabela === "recebimentos") return obj.cliente;
  if (tabela === "pagamentos") return obj.fornecedor;
  if (tabela === "contas_fixas") return obj.nome;
  if (tabela === "contas_parceladas") return obj.nome_compra;
  if (tabela === "notas_fiscais") return "Nota nº " + obj.numero;
  if (tabela === "parcelas") return "Parcela " + obj.numero;
  return "";
}

/* Título curto da ação, ex.: "Criou recebimento". */
function tituloDaAcao(item) {
  const nome = NOMES_REGISTRO[item.tabela] || item.tabela;
  if (item.tabela === "parcelas" && item.acao === "editou" && item.valor_antigo && item.valor_novo &&
      item.valor_antigo.paga !== item.valor_novo.paga) {
    return item.valor_novo.paga ? "Marcou parcela como paga" : "Desfez o pagamento da parcela";
  }
  const verbo = { criou: "Criou", editou: "Editou", excluiu: "Excluiu" }[item.acao] || item.acao;
  return verbo + " " + nome;
}

/* Lista de linhas de detalhe: o que foi criado/excluído, ou o que mudou. */
function detalhesDaAcao(item) {
  const campos = CAMPOS[item.tabela] || [];
  const linhas = [];
  const base = item.acao === "excluiu" ? item.valor_antigo : item.valor_novo;
  const quem = identificacao(item.tabela, base);
  if (quem) linhas.push(quem);

  if (item.acao === "editou" && item.valor_antigo && item.valor_novo) {
    campos.forEach(([chave, rotulo, tipo]) => {
      const antes = item.valor_antigo[chave];
      const depois = item.valor_novo[chave];
      if (JSON.stringify(antes) !== JSON.stringify(depois)) {
        linhas.push(rotulo + ": " + formatarValor(tipo, antes) + " → " + formatarValor(tipo, depois));
      }
    });
    if (linhas.length === (quem ? 1 : 0)) linhas.push("Nenhum campo mostrado mudou.");
  } else if (base) {
    const partes = campos
      .filter(([chave]) => chave !== "observacao" && base[chave] !== null && base[chave] !== undefined && base[chave] !== "")
      .filter(([chave]) => !(item.tabela === "recebimentos" && chave === "cliente") && !(item.tabela === "pagamentos" && chave === "fornecedor"))
      .filter(([chave]) => !(item.tabela === "contas_fixas" && chave === "nome") && !(item.tabela === "contas_parceladas" && chave === "nome_compra"))
      .filter(([chave]) => !(item.tabela === "notas_fiscais" && chave === "numero") && !(item.tabela === "parcelas" && chave === "numero"))
      .map(([chave, rotulo, tipo]) => rotulo + ": " + formatarValor(tipo, base[chave]));
    if (partes.length) linhas.push(partes.join(" · "));
  }
  return linhas;
}
/* ===== FIM: TEXTO DE CADA AÇÃO ===== */

/* ===== INÍCIO: LISTA ===== */
function linhaDoHistorico(item) {
  const tr = document.createElement("tr");

  const tdQuando = document.createElement("td");
  tdQuando.textContent = dataHoraBR(item.criado_em);
  tdQuando.style.whiteSpace = "nowrap";

  const tdQuem = document.createElement("td");
  tdQuem.textContent = item.usuario_nome;

  const tdAcao = document.createElement("td");
  tdAcao.textContent = tituloDaAcao(item);
  const sub = document.createElement("div");
  sub.className = "sub";
  sub.textContent = NOMES_TIPO[item.tipo] || item.tipo;
  tdAcao.appendChild(sub);

  const tdDet = document.createElement("td");
  detalhesDaAcao(item).forEach((texto, i) => {
    const div = document.createElement("div");
    div.textContent = texto;
    if (i > 0) div.className = "sub";
    tdDet.appendChild(div);
  });

  tr.append(tdQuando, tdQuem, tdAcao, tdDet);
  return tr;
}

async function carregar(maisUma) {
  const erro = document.getElementById("erro-lista");
  erro.hidden = true;
  const mes = document.getElementById("mes").value;
  if (!mes) return;
  if (!maisUma) deslocamento = 0;

  const { ini, fim } = limitesDoMes(mes);
  const tipo = document.getElementById("tipo").value;
  try {
    const sb = await obterSupabase();
    let consulta = sb.from("historico")
      .select("id, usuario_nome, tipo, acao, tabela, valor_antigo, valor_novo, criado_em")
      .gte("criado_em", ini)
      .lt("criado_em", fim)
      .order("criado_em", { ascending: false })
      .order("id", { ascending: false })
      .range(deslocamento, deslocamento + POR_PAGINA - 1);
    if (tipo) consulta = consulta.eq("tipo", tipo);

    const { data, error } = await consulta;
    if (error) throw error;
    const itens = data || [];

    const corpo = document.getElementById("lista");
    if (!maisUma) corpo.innerHTML = "";
    itens.forEach((item) => corpo.appendChild(linhaDoHistorico(item)));
    deslocamento += itens.length;

    document.getElementById("lista-vazia").hidden = deslocamento > 0;
    document.getElementById("btn-mais").hidden = itens.length < POR_PAGINA;
    document.getElementById("total-lista").textContent = deslocamento
      ? deslocamento + (deslocamento === 1 ? " ação" : " ações") + " mostradas" + (itens.length < POR_PAGINA ? "" : " (há mais)")
      : "";
  } catch (e) {
    erro.textContent = traduzirErro(e);
    erro.hidden = false;
  }
}
/* ===== FIM: LISTA ===== */

/* ===== INÍCIO: INICIAR A TELA ===== */
if (perfil) {
  montarTopoEMenu(perfil, "historico");
  document.getElementById("mes").value = hojeISO().slice(0, 7);
  document.getElementById("mes").addEventListener("change", () => carregar(false));
  document.getElementById("tipo").addEventListener("change", () => carregar(false));
  document.getElementById("btn-mais").addEventListener("click", () => carregar(true));
  carregar(false);
}
/* ===== FIM: INICIAR A TELA ===== */

/* FIM DO ARQUIVO: app/telas/historico.js */