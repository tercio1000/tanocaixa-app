/* ============================================================
   ARQUIVO: app/telas/relatorios.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica do Relatório mensal, ligada ao Supabase. Monta na tela um
           relatório para o contador (resumo do mês, recebimentos,
           pagamentos, notas fiscais e histórico resumido) e abre a
           impressão do navegador, de onde se salva como PDF.
   PERMISSÕES (valem no banco): só o Gestor gera. O banco já impede que
           os outros perfis leiam o histórico.
   OBS: o resumo vem da função resumo_mensal do banco (os mesmos números
        da tela inicial); as tabelas detalham os lançamentos do mês.
============================================================ */

/* ===== INÍCIO: CONFIGURAÇÃO ===== */
const perfil = exigirLogin("relatorios");
const NOMES_ACAO = { criou: "Criou", editou: "Editou", excluiu: "Excluiu" };
const TITULO_ORIGINAL = document.title;
/* ===== FIM: CONFIGURAÇÃO ===== */

/* ===== INÍCIO: FORMATAÇÃO ===== */
function doisDigitos(n) { return String(n).padStart(2, "0"); }

function hojeISO() {
  const d = new Date();
  return d.getFullYear() + "-" + doisDigitos(d.getMonth() + 1) + "-" + doisDigitos(d.getDate());
}

function dataBR(iso) {
  const [a, m, d] = String(iso).slice(0, 10).split("-");
  return d + "/" + m + "/" + a;
}

function dataHoraAgora() {
  const d = new Date();
  return doisDigitos(d.getDate()) + "/" + doisDigitos(d.getMonth() + 1) + "/" + d.getFullYear() +
    " às " + doisDigitos(d.getHours()) + ":" + doisDigitos(d.getMinutes());
}

const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function nomeDoMes(aaaaMm) {
  const [ano, mes] = aaaaMm.split("-").map(Number);
  return NOMES_MES[mes - 1] + " de " + ano;
}

/* "2026-12" -> limites em datas (para colunas do tipo date) e em instantes (para criado_em). */
function limitesDoMes(aaaaMm) {
  const [ano, mes] = aaaaMm.split("-").map(Number);
  const proxAno = mes === 12 ? ano + 1 : ano;
  const proxMes = mes === 12 ? 1 : mes + 1;
  return {
    iniData: ano + "-" + doisDigitos(mes) + "-01",
    fimData: proxAno + "-" + doisDigitos(proxMes) + "-01",
    iniHora: new Date(ano, mes - 1, 1).toISOString(),
    fimHora: new Date(ano, mes, 1).toISOString()
  };
}

function formatarCnpj(cnpj) {
  const d = String(cnpj || "").replace(/\D/g, "");
  if (d.length !== 14) return d;
  return d.slice(0, 2) + "." + d.slice(2, 5) + "." + d.slice(5, 8) + "/" + d.slice(8, 12) + "-" + d.slice(12);
}

function traduzirErro(erro) {
  const codigo = erro && erro.code;
  if (codigo === "42501") return "Só o Gestor pode gerar o relatório.";
  return "Não foi possível gerar o relatório. Confira sua internet e tente de novo.";
}
/* ===== FIM: FORMATAÇÃO ===== */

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

async function buscarDadosDoMes(aaaaMm) {
  const sb = await obterSupabase();
  const { iniData, fimData, iniHora, fimHora } = limitesDoMes(aaaaMm);

  const resumoResp = await sb.rpc("resumo_mensal", { p_mes: iniData });
  if (resumoResp.error) throw resumoResp.error;
  const resumo = Array.isArray(resumoResp.data) ? resumoResp.data[0] : resumoResp.data;

  const [recebimentos, pagamentos, notas, historico] = await Promise.all([
    buscarTudo(() => sb.from("recebimentos").select("id, data, cliente, forma, valor")
      .gte("data", iniData).lt("data", fimData).order("data", { ascending: true }).order("id", { ascending: true })),
    buscarTudo(() => sb.from("pagamentos").select("id, data, fornecedor, categoria, valor")
      .gte("data", iniData).lt("data", fimData).order("data", { ascending: true }).order("id", { ascending: true })),
    buscarTudo(() => sb.from("notas_fiscais").select("id, data_emissao, numero, valor, percentual_imposto, valor_imposto, valor_liquido")
      .gte("data_emissao", iniData).lt("data_emissao", fimData).order("data_emissao", { ascending: true }).order("id", { ascending: true })),
    buscarTudo(() => sb.from("historico").select("id, usuario_nome, acao")
      .gte("criado_em", iniHora).lt("criado_em", fimHora).order("id", { ascending: true }))
  ]);

  /* Dados da empresa (nome e CNPJ); se falhar, usa o nome guardado no login. */
  let empresa = { nome: obterEmpresa(), cnpj: "" };
  try {
    const resp = await sb.from("empresas").select("nome, cnpj").limit(1);
    if (!resp.error && resp.data && resp.data[0]) empresa = resp.data[0];
  } catch (e) { /* segue com o nome guardado */ }

  return { resumo, recebimentos, pagamentos, notas, historico, empresa };
}
/* ===== FIM: BUSCAS NO BANCO ===== */

/* ===== INÍCIO: MONTAGEM DO RELATÓRIO ===== */
function el(tag, texto, classe) {
  const e = document.createElement(tag);
  if (texto !== undefined && texto !== null) e.textContent = texto;
  if (classe) e.className = classe;
  return e;
}

function caixaResumo(rotulo, valor) {
  const caixa = el("div", null, "caixa-resumo");
  caixa.append(el("span", rotulo), el("strong", valor));
  return caixa;
}

/* Monta uma tabela com cabeçalho, linhas e (opcional) linha de total. */
function montarTabela(colunas, linhas, rodape) {
  const embrulho = el("div", null, "tabela-rolavel");
  const tabela = document.createElement("table");

  const cabeca = document.createElement("thead");
  const trCab = document.createElement("tr");
  colunas.forEach((c) => trCab.appendChild(el("th", c.titulo, c.direita ? "direita" : "")));
  cabeca.appendChild(trCab);
  tabela.appendChild(cabeca);

  const corpo = document.createElement("tbody");
  linhas.forEach((linha) => {
    const tr = document.createElement("tr");
    linha.forEach((valor, i) => tr.appendChild(el("td", valor, colunas[i].direita ? "direita" : "")));
    corpo.appendChild(tr);
  });
  tabela.appendChild(corpo);

  if (rodape) {
    const pe = document.createElement("tfoot");
    const trPe = document.createElement("tr");
    rodape.forEach((valor, i) => trPe.appendChild(el("td", valor, colunas[i].direita ? "direita" : "")));
    pe.appendChild(trPe);
    tabela.appendChild(pe);
  }
  embrulho.appendChild(tabela);
  return embrulho;
}

function secao(folha, titulo, conteudo, vazio) {
  folha.appendChild(el("h3", titulo));
  folha.appendChild(conteudo || el("p", vazio, "descricao"));
}

function somaCentavos(linhas, campo) {
  return linhas.reduce((s, l) => s + Math.round(Number(l[campo]) * 100), 0);
}

function agruparSomando(linhas, campoGrupo, campoValor) {
  const mapa = {};
  linhas.forEach((l) => {
    mapa[l[campoGrupo]] = (mapa[l[campoGrupo]] || 0) + Math.round(Number(l[campoValor]) * 100);
  });
  return Object.keys(mapa).sort((a, b) => mapa[b] - mapa[a]).map((g) => [g, mapa[g]]);
}

function montarRelatorio(aaaaMm, dados) {
  const folha = document.getElementById("folha");
  folha.innerHTML = "";
  const { resumo, recebimentos, pagamentos, notas, historico, empresa } = dados;

  /* Cabeçalho */
  const cab = el("div", null, "cabecalho-folha");
  const marca = document.createElement("img");
  marca.src = "../icones/icone-192.png";
  marca.alt = "Tanocaixa";
  marca.style.cssText = "width:42px;height:42px;border-radius:10px;float:right;margin-left:0.8rem;";
  cab.appendChild(marca);
  cab.appendChild(el("h1", "Relatório mensal: " + nomeDoMes(aaaaMm)));
  const quem = empresa.nome + (empresa.cnpj ? " · CNPJ " + formatarCnpj(empresa.cnpj) : "");
  cab.appendChild(el("div", quem, "sub"));
  folha.appendChild(cab);

  /* Resumo do mês (números do banco, os mesmos da tela inicial) */
  const grade = el("div", null, "grade-resumo");
  const r = resumo || {};
  grade.append(
    caixaResumo("Total recebido", formatarMoeda(r.total_recebido || 0)),
    caixaResumo("Total pago", formatarMoeda(r.total_pago || 0)),
    caixaResumo("Saldo final", formatarMoeda(r.saldo_final || 0)),
    caixaResumo("Notas fiscais emitidas", String(r.qtd_notas || 0) + " (" + formatarMoeda(r.total_notas || 0) + ")"),
    caixaResumo("Impostos provisionados", formatarMoeda(r.impostos_provisionados || 0))
  );
  folha.appendChild(el("h3", "Resumo do mês"));
  folha.appendChild(grade);

  /* Recebimentos */
  secao(folha, "Recebimentos",
    recebimentos.length ? montarTabela(
      [{ titulo: "Data" }, { titulo: "Cliente" }, { titulo: "Forma" }, { titulo: "Valor", direita: true }],
      recebimentos.map((l) => [dataBR(l.data), l.cliente, l.forma, formatarMoeda(l.valor)]),
      ["", "Total (" + recebimentos.length + ")", "", formatarMoeda(somaCentavos(recebimentos, "valor") / 100)]
    ) : null,
    "Nenhum recebimento neste mês.");

  /* Pagamentos + por categoria */
  secao(folha, "Pagamentos",
    pagamentos.length ? montarTabela(
      [{ titulo: "Data" }, { titulo: "Fornecedor" }, { titulo: "Categoria" }, { titulo: "Valor", direita: true }],
      pagamentos.map((l) => [dataBR(l.data), l.fornecedor, l.categoria, formatarMoeda(l.valor)]),
      ["", "Total (" + pagamentos.length + ")", "", formatarMoeda(somaCentavos(pagamentos, "valor") / 100)]
    ) : null,
    "Nenhum pagamento neste mês.");
  if (pagamentos.length) {
    folha.appendChild(el("h3", "Pagamentos por categoria"));
    folha.appendChild(montarTabela(
      [{ titulo: "Categoria" }, { titulo: "Total", direita: true }],
      agruparSomando(pagamentos, "categoria", "valor").map(([g, c]) => [g, formatarMoeda(c / 100)])
    ));
  }

  /* Notas fiscais */
  secao(folha, "Notas fiscais",
    notas.length ? montarTabela(
      [{ titulo: "Emissão" }, { titulo: "Nota" }, { titulo: "Valor", direita: true }, { titulo: "Imposto", direita: true }, { titulo: "Valor do imposto", direita: true }, { titulo: "Líquido", direita: true }],
      notas.map((l) => [dataBR(l.data_emissao), "Nº " + l.numero, formatarMoeda(l.valor),
        Number(l.percentual_imposto).toLocaleString("pt-BR") + "%", formatarMoeda(l.valor_imposto), formatarMoeda(l.valor_liquido)]),
      ["", "Total (" + notas.length + ")", formatarMoeda(somaCentavos(notas, "valor") / 100), "",
        formatarMoeda(somaCentavos(notas, "valor_imposto") / 100), formatarMoeda(somaCentavos(notas, "valor_liquido") / 100)]
    ) : null,
    "Nenhuma nota fiscal emitida neste mês.");

  /* Histórico resumido: quantas ações cada usuário fez */
  const porUsuario = {};
  historico.forEach((h) => {
    const u = porUsuario[h.usuario_nome] || (porUsuario[h.usuario_nome] = { criou: 0, editou: 0, excluiu: 0 });
    if (u[h.acao] !== undefined) u[h.acao] += 1;
  });
  const nomes = Object.keys(porUsuario).sort();
  secao(folha, "Histórico resumido (ações no sistema)",
    nomes.length ? montarTabela(
      [{ titulo: "Usuário" }, { titulo: NOMES_ACAO.criou + " (lançamentos)", direita: true }, { titulo: "Editou", direita: true }, { titulo: "Excluiu", direita: true }],
      nomes.map((n) => [n, String(porUsuario[n].criou), String(porUsuario[n].editou), String(porUsuario[n].excluiu)]),
      ["Total", String(nomes.reduce((s, n) => s + porUsuario[n].criou, 0)),
        String(nomes.reduce((s, n) => s + porUsuario[n].editou, 0)),
        String(nomes.reduce((s, n) => s + porUsuario[n].excluiu, 0))]
    ) : null,
    "Nenhuma ação registrada neste mês.");

  /* Rodapé */
  folha.appendChild(el("p", "Gerado pelo Tanocaixa App em " + dataHoraAgora() + (obterNome() ? " por " + obterNome() : "") + ".", "rodape-folha"));
}
/* ===== FIM: MONTAGEM DO RELATÓRIO ===== */

/* ===== INÍCIO: AÇÕES DA TELA ===== */
async function gerarRelatorio(evento) {
  evento.preventDefault();
  const erro = document.getElementById("erro-relatorio");
  erro.hidden = true;
  const mes = document.getElementById("mes").value;
  if (!mes) { erro.textContent = "Escolha o mês do relatório."; erro.hidden = false; return; }

  const botao = document.getElementById("btn-gerar");
  botao.disabled = true;
  botao.textContent = "Gerando...";
  try {
    const dados = await buscarDadosDoMes(mes);
    montarRelatorio(mes, dados);
    document.getElementById("area-relatorio").hidden = false;
    /* O nome do arquivo PDF sugerido pelo navegador vem do título da página. */
    document.title = "Relatorio-Tanocaixa-" + mes;
    document.getElementById("area-relatorio").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (e) {
    erro.textContent = traduzirErro(e);
    erro.hidden = false;
  } finally {
    botao.disabled = false;
    botao.textContent = "Gerar relatório";
  }
}

function imprimir() {
  window.print();
}
/* ===== FIM: AÇÕES DA TELA ===== */

/* ===== INÍCIO: INICIAR A TELA ===== */
if (perfil) {
  montarTopoEMenu(perfil, "relatorios");
  /* Sugere o mês anterior: é o que o contador costuma pedir. */
  const hoje = new Date();
  const anterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
  document.getElementById("mes").value = anterior.getFullYear() + "-" + doisDigitos(anterior.getMonth() + 1);

  document.getElementById("form-lancamento").addEventListener("submit", gerarRelatorio);
  document.getElementById("btn-imprimir").addEventListener("click", imprimir);
  window.addEventListener("afterprint", () => { document.title = TITULO_ORIGINAL; });
}
/* ===== FIM: INICIAR A TELA ===== */

/* FIM DO ARQUIVO: app/telas/relatorios.js */