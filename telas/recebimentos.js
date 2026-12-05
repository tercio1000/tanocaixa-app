/* ============================================================
   ARQUIVO: app/telas/recebimentos.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica da tela de Recebimentos, ligada ao Supabase:
           lançar, listar por mês, editar e excluir.
   PERMISSÕES (valem no banco; aqui só escondemos o que não cabe ao perfil):
     - Gestor e Ajudante: lançam e editam.
     - Só o Gestor exclui.
     - Colaboradores: apenas visualizam.
   OBS: a empresa e o autor de cada lançamento são preenchidos pelo banco,
        e o histórico (valor antigo e novo) também é registrado por ele.
============================================================ */

/* ===== INÍCIO: CONFIGURAÇÃO ===== */
const TABELA = "recebimentos";
const PODE_LANCAR = ["gestor", "ajudante"];
const PODE_EXCLUIR = ["gestor"];

const perfil = exigirLogin("recebimentos");
let editandoId = null;      /* id do lançamento em edição (ou null) */
let linhasAtuais = [];      /* lançamentos que estão na tela */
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
  if (codigo === "42501" || /permission denied|row-level security/i.test(msg)) return "Você não tem permissão para esta ação.";
  if (/check constraint|violates/i.test(msg)) return "Confira os dados informados (o valor precisa ser maior que zero).";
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

/* ===== INÍCIO: LISTA ===== */
function desenharLista(linhas) {
  linhasAtuais = linhas;
  const corpo = document.getElementById("lista");
  corpo.innerHTML = "";
  document.getElementById("lista-vazia").hidden = linhas.length > 0;

  let totalCentavos = 0;
  linhas.forEach((linha) => {
    totalCentavos += Math.round(Number(linha.valor) * 100);

    const tr = document.createElement("tr");

    const tdData = document.createElement("td");
    tdData.textContent = dataBR(linha.data);

    const tdCliente = document.createElement("td");
    tdCliente.textContent = linha.cliente;
    if (linha.observacao) {
      const obs = document.createElement("div");
      obs.className = "sub";
      obs.textContent = linha.observacao;
      tdCliente.appendChild(obs);
    }

    const tdForma = document.createElement("td");
    tdForma.textContent = linha.forma;

    const tdValor = document.createElement("td");
    tdValor.className = "direita";
    tdValor.textContent = formatarMoeda(linha.valor);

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
      excluir.addEventListener("click", () => excluirLancamento(linha.id));
      tdAcoes.appendChild(excluir);
    }

    tr.append(tdData, tdCliente, tdForma, tdValor, tdAcoes);
    corpo.appendChild(tr);
  });

  document.getElementById("total-mes").textContent =
    linhas.length ? "Total do mês: " + formatarMoeda(totalCentavos / 100) : "";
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
      .select("id, cliente, data, valor, forma, observacao")
      .gte("data", ini)
      .lt("data", fim)
      .order("data", { ascending: false })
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
  document.getElementById("data").value = hojeISO();
  document.getElementById("titulo-form").textContent = "Novo recebimento";
  document.getElementById("btn-salvar").textContent = "Salvar";
  document.getElementById("btn-cancelar").hidden = true;
  mostrarErroForm("");
}

function iniciarEdicao(id) {
  const linha = linhasAtuais.find((l) => l.id === id);
  if (!linha) return;
  editandoId = id;
  document.getElementById("cliente").value = linha.cliente;
  document.getElementById("data").value = linha.data;
  document.getElementById("valor").value = linha.valor;
  document.getElementById("forma").value = linha.forma;
  document.getElementById("obs").value = linha.observacao || "";
  document.getElementById("titulo-form").textContent = "Editando recebimento";
  document.getElementById("btn-salvar").textContent = "Salvar alterações";
  document.getElementById("btn-cancelar").hidden = false;
  mostrarErroForm("");
  document.getElementById("area-form").scrollIntoView({ behavior: "smooth", block: "start" });
}

/* Confere os campos; devolve o texto do erro ou "" se estiver certo. */
function validarFormulario() {
  if (!document.getElementById("cliente").value.trim()) return "Informe o cliente.";
  if (!document.getElementById("data").value) return "Informe a data do recebimento.";
  const valor = parseFloat(document.getElementById("valor").value);
  if (!(valor > 0)) return "Informe um valor maior que zero.";
  return "";
}

async function salvarLancamento(evento) {
  evento.preventDefault();
  const problema = validarFormulario();
  if (problema) { mostrarErroForm(problema); return; }
  mostrarErroForm("");

  const registro = {
    cliente: document.getElementById("cliente").value.trim(),
    data: document.getElementById("data").value,
    valor: Math.round(parseFloat(document.getElementById("valor").value) * 100) / 100,
    forma: document.getElementById("forma").value,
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
    /* Mostra o mês do lançamento salvo, para a pessoa ver o resultado. */
    document.getElementById("mes").value = registro.data.slice(0, 7);
    limparFormulario();
    mostrarMensagem(estavaEditando ? "Recebimento atualizado." : "Recebimento salvo.");
    await carregarLista();
  } catch (e) {
    mostrarErroForm(traduzirErro(e));
    botao.textContent = textoOriginal;
  } finally {
    botao.disabled = false;
  }
}

async function excluirLancamento(id) {
  const linha = linhasAtuais.find((l) => l.id === id);
  if (!linha) return;
  const pergunta = "Excluir o recebimento de " + linha.cliente + " (" + formatarMoeda(linha.valor) + ")? Essa ação fica registrada no histórico.";
  if (!window.confirm(pergunta)) return;

  mostrarErroLista("");
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb.from(TABELA).delete().eq("id", id).select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw { code: "42501", message: "permission denied" };
    if (editandoId === id) limparFormulario();
    mostrarMensagem("Recebimento excluído.");
    await carregarLista();
  } catch (e) {
    mostrarErroLista(traduzirErro(e));
  }
}
/* ===== FIM: FORMULÁRIO ===== */

/* ===== INÍCIO: INICIAR A TELA ===== */
function iniciarTela() {
  montarTopoEMenu(perfil, "recebimentos");

  /* Quem não lança (Colaboradores) não vê o formulário nem a coluna de ações. */
  if (!PODE_LANCAR.includes(perfil)) {
    document.getElementById("area-form").hidden = true;
  }
  if (!PODE_LANCAR.includes(perfil) && !PODE_EXCLUIR.includes(perfil)) {
    document.getElementById("th-acoes").hidden = true;
  }

  const campoMes = document.getElementById("mes");
  campoMes.value = hojeISO().slice(0, 7);
  campoMes.addEventListener("change", carregarLista);

  document.getElementById("form-lancamento").addEventListener("submit", salvarLancamento);
  document.getElementById("btn-cancelar").addEventListener("click", limparFormulario);

  limparFormulario();
  carregarLista();
}

if (perfil) iniciarTela();
/* ===== FIM: INICIAR A TELA ===== */

/* FIM DO ARQUIVO: app/telas/recebimentos.js */