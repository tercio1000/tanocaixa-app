/* ============================================================
   ARQUIVO: app/telas/notas-fiscais.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica da tela de Notas fiscais, ligada ao Supabase:
           lançar, listar por mês de emissão, editar e excluir, com o
           cálculo do imposto (para provisionar o DAS) e do valor líquido.
   PERMISSÕES (valem no banco; aqui só escondemos o que não cabe ao perfil):
     - Só o Gestor lança, edita e exclui.
     - Os demais perfis apenas visualizam.
   CÁLCULO: o banco calcula o imposto e o líquido (arredondados em centavos).
            Na tela, os 4 cartões mostram o mesmo cálculo ao digitar.
============================================================ */

/* ===== INÍCIO: CONFIGURAÇÃO ===== */
const TABELA = "notas_fiscais";
const PODE_LANCAR = ["gestor"];
const PODE_EXCLUIR = ["gestor"];

const perfil = exigirLogin("notas");
let editandoId = null;      /* id da nota em edição (ou null) */
let linhasAtuais = [];      /* notas que estão na tela */
/* ===== FIM: CONFIGURAÇÃO ===== */

/* ===== INÍCIO: DATAS E TEXTOS ===== */
function doisDigitos(n) { return String(n).padStart(2, "0"); }

/* Data de hoje no fuso do usuário, no formato AAAA-MM-DD. */
function hojeISO() {
  const d = new Date();
  return d.getFullYear() + "-" + doisDigitos(d.getMonth() + 1) + "-" + doisDigitos(d.getDate());
}

/* "2026-11" -> { ini: "2026-11-01", fim: "2026-12-01" } */
function limitesDoMes(aaaaMm) {
  const [ano, mes] = aaaaMm.split("-").map(Number);
  const proximoAno = mes === 12 ? ano + 1 : ano;
  const proximoMes = mes === 12 ? 1 : mes + 1;
  return {
    ini: ano + "-" + doisDigitos(mes) + "-01",
    fim: proximoAno + "-" + doisDigitos(proximoMes) + "-01"
  };
}

/* "2026-11-10" -> "10/11/2026" (sem passar por fuso horário) */
function dataBR(iso) {
  const [a, m, d] = iso.split("-");
  return d + "/" + m + "/" + a;
}

function traduzirErro(erro) {
  const msg = String((erro && (erro.message || erro.details)) || "");
  const codigo = erro && erro.code;
  if (codigo === "23505" || /duplicate key|unique/i.test(msg)) return "Já existe uma nota com este número na sua empresa.";
  if (codigo === "42501" || /permission denied|row-level security/i.test(msg)) return "Você não tem permissão para esta ação.";
  if (/check constraint|violates/i.test(msg)) return "Confira os dados: o valor precisa ser maior que zero e o imposto fica entre 0% e 100%.";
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

/* ===== INÍCIO: CÁLCULOS DA NOTA (4 cartões) ===== */
/* imposto = valor x percentual | líquido = valor - imposto (em centavos, como no banco) */
function calcularNota() {
  const valor = parseFloat(document.getElementById("valor").value) || 0;
  const percentual = parseFloat(document.getElementById("percentual").value) || 0;
  const impostoCentavos = Math.round(valor * percentual);   /* valor x % / 100, em centavos */
  const imposto = impostoCentavos / 100;
  const liquido = Math.round(valor * 100 - impostoCentavos) / 100;
  document.getElementById("calc-nota").textContent = formatarMoeda(valor);
  document.getElementById("calc-imposto").textContent = formatarMoeda(imposto);
  document.getElementById("calc-produto").textContent = formatarMoeda(imposto);
  document.getElementById("calc-liquido").textContent = formatarMoeda(liquido);
}
/* ===== FIM: CÁLCULOS DA NOTA ===== */

/* ===== INÍCIO: LISTA ===== */
function celula(texto, classe) {
  const td = document.createElement("td");
  td.textContent = texto;
  if (classe) td.className = classe;
  return td;
}

function desenharLista(linhas) {
  linhasAtuais = linhas;
  const corpo = document.getElementById("lista");
  corpo.innerHTML = "";
  document.getElementById("lista-vazia").hidden = linhas.length > 0;

  let somaValor = 0, somaImposto = 0, somaLiquido = 0;
  linhas.forEach((linha) => {
    somaValor += Math.round(Number(linha.valor) * 100);
    somaImposto += Math.round(Number(linha.valor_imposto) * 100);
    somaLiquido += Math.round(Number(linha.valor_liquido) * 100);

    const tr = document.createElement("tr");

    const tdNota = celula("Nº " + linha.numero);
    const detalhe = [Number(linha.percentual_imposto).toLocaleString("pt-BR") + "% de imposto", linha.observacao]
      .filter(Boolean).join(" · ");
    const sub = document.createElement("div");
    sub.className = "sub";
    sub.textContent = detalhe;
    tdNota.appendChild(sub);

    const tdAcoes = document.createElement("td");
    tdAcoes.className = "acoes";
    if (PODE_LANCAR.includes(perfil)) {
      const editar = document.createElement("button");
      editar.type = "button";
      editar.className = "botao-mini";
      editar.textContent = "Editar";
      editar.addEventListener("click", () => iniciarEdicao(linha.id));
      tdAcoes.appendChild(editar);
    }
    if (PODE_EXCLUIR.includes(perfil)) {
      const excluir = document.createElement("button");
      excluir.type = "button";
      excluir.className = "botao-mini botao-mini-perigo";
      excluir.textContent = "Excluir";
      excluir.addEventListener("click", () => excluirNota(linha.id));
      tdAcoes.appendChild(excluir);
    }

    tr.append(
      celula(dataBR(linha.data_emissao)),
      tdNota,
      celula(formatarMoeda(linha.valor), "direita"),
      celula(formatarMoeda(linha.valor_imposto), "direita"),
      celula(formatarMoeda(linha.valor_liquido), "direita"),
      tdAcoes
    );
    corpo.appendChild(tr);
  });

  document.getElementById("total-mes").textContent = linhas.length
    ? linhas.length + (linhas.length === 1 ? " nota" : " notas") +
      " · Valor " + formatarMoeda(somaValor / 100) +
      " · Imposto a provisionar " + formatarMoeda(somaImposto / 100) +
      " · Líquido " + formatarMoeda(somaLiquido / 100)
    : "";
}

async function carregarLista() {
  mostrarErroLista("");
  const mes = document.getElementById("mes").value;
  if (!mes) return;
  const { ini, fim } = limitesDoMes(mes);
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb
      .from(TABELA)
      .select("id, numero, valor, percentual_imposto, valor_imposto, valor_liquido, data_emissao, observacao")
      .gte("data_emissao", ini)
      .lt("data_emissao", fim)
      .order("data_emissao", { ascending: false })
      .order("criado_em", { ascending: false });
    if (error) throw error;
    desenharLista(data || []);
  } catch (e) {
    mostrarErroLista(traduzirErro(e));
  }
}
/* ===== FIM: LISTA ===== */

/* ===== INÍCIO: FORMULÁRIO ===== */
function limparFormulario() {
  editandoId = null;
  document.getElementById("form-lancamento").reset();
  document.getElementById("emissao").value = hojeISO();
  document.getElementById("titulo-form").textContent = "Nova nota fiscal";
  document.getElementById("btn-salvar").textContent = "Salvar";
  document.getElementById("btn-cancelar").hidden = true;
  mostrarErroForm("");
  calcularNota();
}

function iniciarEdicao(id) {
  const linha = linhasAtuais.find((l) => l.id === id);
  if (!linha) return;
  editandoId = id;
  document.getElementById("numero").value = linha.numero;
  document.getElementById("valor").value = linha.valor;
  document.getElementById("percentual").value = linha.percentual_imposto;
  document.getElementById("emissao").value = linha.data_emissao;
  document.getElementById("obs").value = linha.observacao || "";
  document.getElementById("titulo-form").textContent = "Editando nota fiscal";
  document.getElementById("btn-salvar").textContent = "Salvar alterações";
  document.getElementById("btn-cancelar").hidden = false;
  mostrarErroForm("");
  calcularNota();
  document.getElementById("area-form").scrollIntoView({ behavior: "smooth", block: "start" });
}

/* Confere os campos; devolve o texto do erro ou "" se estiver certo. */
function validarFormulario() {
  if (!document.getElementById("numero").value.trim()) return "Informe o número da nota.";
  const valor = parseFloat(document.getElementById("valor").value);
  if (!(valor > 0)) return "Informe um valor maior que zero.";
  const percentual = parseFloat(document.getElementById("percentual").value);
  if (isNaN(percentual) || percentual < 0 || percentual > 100) return "Informe o percentual de imposto, entre 0 e 100.";
  if (!document.getElementById("emissao").value) return "Informe a data de emissão.";
  return "";
}

async function salvarNota(evento) {
  evento.preventDefault();
  const problema = validarFormulario();
  if (problema) { mostrarErroForm(problema); return; }
  mostrarErroForm("");

  const registro = {
    numero: document.getElementById("numero").value.trim(),
    valor: Math.round(parseFloat(document.getElementById("valor").value) * 100) / 100,
    percentual_imposto: Math.round(parseFloat(document.getElementById("percentual").value) * 100) / 100,
    data_emissao: document.getElementById("emissao").value,
    observacao: document.getElementById("obs").value.trim() || null
  };

  const botao = document.getElementById("btn-salvar");
  const textoOriginal = botao.textContent;
  botao.disabled = true;
  botao.textContent = "Salvando...";
  try {
    const sb = await obterSupabase();
    let resposta;
    if (editandoId) {
      /* .select() devolve as linhas alteradas: se vier vazio, o banco não permitiu. */
      resposta = await sb.from(TABELA).update(registro).eq("id", editandoId).select("id");
      if (!resposta.error && (!resposta.data || resposta.data.length === 0)) {
        throw { code: "42501", message: "permission denied" };
      }
    } else {
      resposta = await sb.from(TABELA).insert(registro).select("id");
    }
    if (resposta.error) throw resposta.error;

    const estavaEditando = Boolean(editandoId);
    /* Mostra o mês da nota salva, para a pessoa ver o resultado. */
    document.getElementById("mes").value = registro.data_emissao.slice(0, 7);
    limparFormulario();
    mostrarMensagem(estavaEditando ? "Nota fiscal atualizada." : "Nota fiscal salva.");
    await carregarLista();
  } catch (e) {
    mostrarErroForm(traduzirErro(e));
    botao.textContent = textoOriginal;
  } finally {
    botao.disabled = false;
  }
}

async function excluirNota(id) {
  const linha = linhasAtuais.find((l) => l.id === id);
  if (!linha) return;
  const pergunta = "Excluir a nota nº " + linha.numero + " (" + formatarMoeda(linha.valor) + ")? Essa ação fica registrada no histórico.";
  if (!window.confirm(pergunta)) return;

  mostrarErroLista("");
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb.from(TABELA).delete().eq("id", id).select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw { code: "42501", message: "permission denied" };
    if (editandoId === id) limparFormulario();
    mostrarMensagem("Nota fiscal excluída.");
    await carregarLista();
  } catch (e) {
    mostrarErroLista(traduzirErro(e));
  }
}
/* ===== FIM: FORMULÁRIO ===== */

/* ===== INÍCIO: INICIAR A TELA ===== */
function iniciarTela() {
  montarTopoEMenu(perfil, "notas");

  /* Quem não lança não vê o formulário nem a coluna de ações. */
  if (!PODE_LANCAR.includes(perfil)) {
    document.getElementById("area-form").hidden = true;
  }
  if (!PODE_LANCAR.includes(perfil) && !PODE_EXCLUIR.includes(perfil)) {
    document.getElementById("th-acoes").hidden = true;
  }

  const campoMes = document.getElementById("mes");
  campoMes.value = hojeISO().slice(0, 7);
  campoMes.addEventListener("change", carregarLista);

  document.getElementById("valor").addEventListener("input", calcularNota);
  document.getElementById("percentual").addEventListener("input", calcularNota);
  document.getElementById("form-lancamento").addEventListener("submit", salvarNota);
  document.getElementById("btn-cancelar").addEventListener("click", limparFormulario);

  limparFormulario();
  carregarLista();
}

if (perfil) iniciarTela();
/* ===== FIM: INICIAR A TELA ===== */

/* FIM DO ARQUIVO: app/telas/notas-fiscais.js */