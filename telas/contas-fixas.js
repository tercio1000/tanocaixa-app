/* ============================================================
   ARQUIVO: app/telas/contas-fixas.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica da tela de Contas fixas, ligada ao Supabase:
           cadastrar, listar, editar, ativar/desativar e excluir.
           Mostra o próximo vencimento de cada conta e, se a conta tem prazo
           (quantidade de parcelas), em que parcela ela está.
   PERMISSÕES (valem no banco; aqui só escondemos o que não cabe ao perfil):
     - Só o Gestor cadastra, edita e exclui.
     - Os demais perfis apenas visualizam.
   OBS: as contas ativas aparecem sozinhas na Agenda de vencimentos.
============================================================ */

/* ===== INÍCIO: CONFIGURAÇÃO ===== */
const TABELA = "contas_fixas";
const PODE_LANCAR = ["gestor"];
const PODE_EXCLUIR = ["gestor"];
const MESES_POR_RECORRENCIA = { Mensal: 1, Bimestral: 2, Trimestral: 3, Semestral: 6, Anual: 12 };

const perfil = exigirLogin("fixas");
let editandoId = null;      /* id da conta em edição (ou null) */
let linhasAtuais = [];      /* contas que estão na tela */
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

/* Soma meses a uma data AAAA-MM-DD, sem passar do último dia do mês
   (ex.: 31/01 + 1 mês = 28/02), igual ao que o banco faz na Agenda. */
function somarMeses(iso, meses) {
  const [a, m, d] = iso.split("-").map(Number);
  const total = (a * 12 + (m - 1)) + meses;
  const ano = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimoDia = new Date(ano, mes, 0).getDate();
  return ano + "-" + doisDigitos(mes) + "-" + doisDigitos(Math.min(d, ultimoDia));
}

/* Primeiro vencimento que cai hoje ou depois de hoje.
   Devolve a data e o número da parcela (1, 2, 3...).
   Se a conta tem quantidade de parcelas e todas já passaram, devolve encerrada. */
function proximoVencimento(primeiro, recorrencia, totalParcelas) {
  const passo = MESES_POR_RECORRENCIA[recorrencia] || 1;
  const hoje = hojeISO();
  let n = 0;
  let data = primeiro;
  while (data < hoje && n < 1200) {
    n += 1;
    data = somarMeses(primeiro, n * passo);
  }
  const encerrada = Boolean(totalParcelas) && n >= totalParcelas;
  return { data: data, parcela: n + 1, encerrada: encerrada };
}

function traduzirErro(erro) {
  const msg = String((erro && (erro.message || erro.details)) || "");
  const codigo = erro && erro.code;
  if (codigo === "42501" || /permission denied|row-level security/i.test(msg)) return "Você não tem permissão para esta ação.";
  if (erro && erro.code === "42703" || /num_parcelas/i.test(msg) && /column/i.test(msg)) return "O banco ainda não foi atualizado para a quantidade de parcelas. Avise o suporte.";
  if (/check constraint|violates/i.test(msg)) return "Confira os dados informados (valor maior que zero e parcelas entre 1 e 600).";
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
function botaoMini(texto, classeExtra, aoClicar) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "botao-mini" + (classeExtra ? " " + classeExtra : "");
  b.textContent = texto;
  b.addEventListener("click", aoClicar);
  return b;
}

function desenharLista(linhas) {
  linhasAtuais = linhas;
  const corpo = document.getElementById("lista");
  corpo.innerHTML = "";
  document.getElementById("lista-vazia").hidden = linhas.length > 0;

  let porMesCentavos = 0;
  let qtdAtivas = 0;
  linhas.forEach((linha) => {
    const prox = proximoVencimento(linha.vencimento, linha.recorrencia, linha.num_parcelas);
    const emAndamento = linha.ativa && !prox.encerrada;
    if (emAndamento) {
      qtdAtivas += 1;
      porMesCentavos += Math.round(Number(linha.valor) * 100) / (MESES_POR_RECORRENCIA[linha.recorrencia] || 1);
    }

    const tr = document.createElement("tr");
    if (!emAndamento) tr.style.opacity = "0.55";

    const tdData = document.createElement("td");
    tdData.textContent = emAndamento ? dataBR(prox.data) : "—";

    const tdNome = document.createElement("td");
    tdNome.textContent = linha.nome;
    let textoParcela = "";
    if (linha.num_parcelas) {
      textoParcela = prox.encerrada
        ? "Encerrada (" + linha.num_parcelas + " parcelas)"
        : "Parcela " + prox.parcela + " de " + linha.num_parcelas;
    }
    const detalhes = [linha.ativa ? "" : "Inativa", textoParcela, linha.observacao].filter(Boolean).join(" · ");
    if (detalhes) {
      const sub = document.createElement("div");
      sub.className = "sub";
      sub.textContent = detalhes;
      tdNome.appendChild(sub);
    }

    const tdRec = document.createElement("td");
    tdRec.textContent = linha.recorrencia;

    const tdValor = document.createElement("td");
    tdValor.className = "direita";
    tdValor.textContent = formatarMoeda(linha.valor);

    const tdAcoes = document.createElement("td");
    tdAcoes.className = "acoes";
    if (PODE_LANCAR.includes(perfil)) {
      tdAcoes.appendChild(botaoMini("Editar", "", () => iniciarEdicao(linha.id)));
      tdAcoes.appendChild(botaoMini(linha.ativa ? "Desativar" : "Ativar", "", () => alternarSituacao(linha.id)));
    }
    if (PODE_EXCLUIR.includes(perfil)) {
      tdAcoes.appendChild(botaoMini("Excluir", "botao-mini-perigo", () => excluirConta(linha.id)));
    }

    tr.append(tdData, tdNome, tdRec, tdValor, tdAcoes);
    corpo.appendChild(tr);
  });

  document.getElementById("total-mes").textContent = qtdAtivas
    ? qtdAtivas + (qtdAtivas === 1 ? " conta ativa" : " contas ativas") +
      " · Média por mês " + formatarMoeda(Math.round(porMesCentavos) / 100)
    : "";
}

async function carregarLista() {
  mostrarErroLista("");
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb
      .from(TABELA)
      .select("id, nome, valor, vencimento, recorrencia, ativa, observacao, num_parcelas")
      .order("ativa", { ascending: false })
      .order("nome", { ascending: true });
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
  document.getElementById("vencimento").value = hojeISO();
  document.getElementById("titulo-form").textContent = "Nova conta fixa";
  document.getElementById("btn-salvar").textContent = "Salvar";
  document.getElementById("btn-cancelar").hidden = true;
  mostrarErroForm("");
}

function iniciarEdicao(id) {
  const linha = linhasAtuais.find((l) => l.id === id);
  if (!linha) return;
  editandoId = id;
  document.getElementById("nome").value = linha.nome;
  document.getElementById("valor").value = linha.valor;
  document.getElementById("vencimento").value = linha.vencimento;
  document.getElementById("recorrencia").value = linha.recorrencia;
  document.getElementById("parcelas").value = linha.num_parcelas || "";
  document.getElementById("situacao").value = linha.ativa ? "ativa" : "inativa";
  document.getElementById("obs").value = linha.observacao || "";
  document.getElementById("titulo-form").textContent = "Editando conta fixa";
  document.getElementById("btn-salvar").textContent = "Salvar alterações";
  document.getElementById("btn-cancelar").hidden = false;
  mostrarErroForm("");
  document.getElementById("area-form").scrollIntoView({ behavior: "smooth", block: "start" });
}

function validarFormulario() {
  if (!document.getElementById("nome").value.trim()) return "Informe o nome da conta.";
  const valor = parseFloat(document.getElementById("valor").value);
  if (!(valor > 0)) return "Informe um valor maior que zero.";
  if (!document.getElementById("vencimento").value) return "Informe a data do primeiro vencimento.";
  const textoParcelas = document.getElementById("parcelas").value.trim();
  if (textoParcelas) {
    const q = Number(textoParcelas);
    if (!Number.isInteger(q) || q < 1 || q > 600) return "A quantidade de parcelas deve ser um número inteiro entre 1 e 600, ou fique em branco.";
  }
  return "";
}

async function salvarConta(evento) {
  evento.preventDefault();
  const problema = validarFormulario();
  if (problema) { mostrarErroForm(problema); return; }
  mostrarErroForm("");

  const registro = {
    nome: document.getElementById("nome").value.trim(),
    valor: Math.round(parseFloat(document.getElementById("valor").value) * 100) / 100,
    vencimento: document.getElementById("vencimento").value,
    recorrencia: document.getElementById("recorrencia").value,
    num_parcelas: document.getElementById("parcelas").value.trim() ? parseInt(document.getElementById("parcelas").value, 10) : null,
    ativa: document.getElementById("situacao").value === "ativa",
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
    limparFormulario();
    mostrarMensagem(estavaEditando ? "Conta fixa atualizada." : "Conta fixa salva.");
    await carregarLista();
  } catch (e) {
    mostrarErroForm(traduzirErro(e));
    botao.textContent = textoOriginal;
  } finally {
    botao.disabled = false;
  }
}

async function alternarSituacao(id) {
  const linha = linhasAtuais.find((l) => l.id === id);
  if (!linha) return;
  mostrarErroLista("");
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb.from(TABELA).update({ ativa: !linha.ativa }).eq("id", id).select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw { code: "42501", message: "permission denied" };
    mostrarMensagem(linha.ativa ? "Conta desativada." : "Conta ativada.");
    await carregarLista();
  } catch (e) {
    mostrarErroLista(traduzirErro(e));
  }
}

async function excluirConta(id) {
  const linha = linhasAtuais.find((l) => l.id === id);
  if (!linha) return;
  const pergunta = "Excluir a conta fixa " + linha.nome + " (" + formatarMoeda(linha.valor) + ")? Essa ação fica registrada no histórico.";
  if (!window.confirm(pergunta)) return;

  mostrarErroLista("");
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb.from(TABELA).delete().eq("id", id).select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw { code: "42501", message: "permission denied" };
    if (editandoId === id) limparFormulario();
    mostrarMensagem("Conta fixa excluída.");
    await carregarLista();
  } catch (e) {
    mostrarErroLista(traduzirErro(e));
  }
}
/* ===== FIM: FORMULÁRIO ===== */

/* ===== INÍCIO: INICIAR A TELA ===== */
function iniciarTela() {
  montarTopoEMenu(perfil, "fixas");

  /* Quem não cadastra não vê o formulário nem a coluna de ações. */
  if (!PODE_LANCAR.includes(perfil)) {
    document.getElementById("area-form").hidden = true;
  }
  if (!PODE_LANCAR.includes(perfil) && !PODE_EXCLUIR.includes(perfil)) {
    document.getElementById("th-acoes").hidden = true;
  }

  document.getElementById("form-lancamento").addEventListener("submit", salvarConta);
  document.getElementById("btn-cancelar").addEventListener("click", limparFormulario);

  limparFormulario();
  carregarLista();
}

if (perfil) iniciarTela();
/* ===== FIM: INICIAR A TELA ===== */

/* FIM DO ARQUIVO: app/telas/contas-fixas.js */