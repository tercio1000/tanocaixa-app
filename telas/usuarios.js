/* ============================================================
   ARQUIVO: app/telas/usuarios.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Lógica da tela de Usuários e convites, ligada ao Supabase:
           criar convites (por e-mail), acompanhar e cancelar convites,
           e gerenciar o perfil e o acesso de cada usuário.
   COMO FUNCIONA: o Gestor cria o convite e envia o link (copiar ou
           WhatsApp). A pessoa abre o link, cria a senha com o MESMO
           e-mail e confirma pelo e-mail. O banco liga a conta à empresa.
   PERMISSÕES (valem no banco): só o Gestor vê e altera esta tela.
   REGRAS: o Gestor não altera o próprio perfil nem o próprio acesso;
           convites não são apagados, apenas cancelados.
============================================================ */

/* ===== INÍCIO: CONFIGURAÇÃO ===== */
const NOMES_PAPEL = {
  gestor: "Gestor",
  ajudante: "Ajudante",
  colaborador1: "Colaborador 1",
  colaborador2: "Colaborador 2"
};
const PAPEIS_CONVIDAVEIS = ["ajudante", "colaborador1", "colaborador2"];

const perfil = exigirLogin("usuarios");
let meuId = null;            /* id do gestor logado (não pode alterar a si mesmo) */
let ultimoConvite = null;    /* dados do convite recém-criado, para copiar/WhatsApp */
/* ===== FIM: CONFIGURAÇÃO ===== */

/* ===== INÍCIO: TEXTOS E MENSAGENS ===== */
function traduzirErro(erro) {
  const msg = String((erro && (erro.message || erro.details)) || "");
  const codigo = erro && erro.code;
  if (codigo === "23505" || /duplicate key|unique/i.test(msg)) return "Já existe um convite pendente para este e-mail. Cancele o anterior para criar outro.";
  if (codigo === "42501" || /permission denied|row-level security/i.test(msg)) return "Você não tem permissão para esta ação.";
  if (/check constraint|violates/i.test(msg)) return "Confira os dados: nome e e-mail válidos.";
  return "Não foi possível concluir. Confira sua internet e tente de novo.";
}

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

/* "2026-12-08T12:00:00+00:00" -> "08/12/2026" */
function dataBR(valor) {
  const d = new Date(valor);
  return doisDigitos(d.getDate()) + "/" + doisDigitos(d.getMonth() + 1) + "/" + d.getFullYear();
}
function doisDigitos(n) { return String(n).padStart(2, "0"); }
/* ===== FIM: TEXTOS E MENSAGENS ===== */

/* ===== INÍCIO: LINK E MENSAGEM DO CONVITE ===== */
function linkDoConvite(email) {
  const url = new URL("confirmar-convite.html", window.location.href);
  url.searchParams.set("email", email);
  return url.href;
}

function mensagemDoConvite(convite) {
  const empresa = obterEmpresa() || "uma empresa";
  return "Olá, " + convite.nome + "! Você foi convidado(a) para acessar o caixa de " + empresa +
    " no Tanocaixa App. Crie seu acesso usando este e-mail (" + convite.email + "): " + linkDoConvite(convite.email) +
    " . O convite vale por 7 dias.";
}

/* Número no formato do WhatsApp (55 + DDD + número); vazio se não houver telefone. */
function numeroWhatsApp(telefone) {
  const digitos = String(telefone || "").replace(/\D/g, "");
  if (digitos.length === 10 || digitos.length === 11) return "55" + digitos;
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith("55")) return digitos;
  return "";
}

function linkWhatsApp(convite) {
  const numero = numeroWhatsApp(convite.telefone);
  return "https://wa.me/" + numero + "?text=" + encodeURIComponent(mensagemDoConvite(convite));
}

async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch (e) {
    window.prompt("Copie a mensagem abaixo (Ctrl+C) e envie para a pessoa:", texto);
    return false;
  }
}

function mostrarAreaDoLink(convite) {
  ultimoConvite = convite;
  document.getElementById("texto-link").textContent =
    "Convite criado para " + convite.nome + ". Envie a mensagem para a pessoa: ela cria a senha e confirma o e-mail.";
  document.getElementById("btn-whatsapp").href = linkWhatsApp(convite);
  document.getElementById("area-link").hidden = false;
}
/* ===== FIM: LINK E MENSAGEM DO CONVITE ===== */

/* ===== INÍCIO: LISTAS ===== */
function celula(texto) {
  const td = document.createElement("td");
  td.textContent = texto;
  return td;
}

function botaoMini(texto, classeExtra, aoClicar) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "botao-mini" + (classeExtra ? " " + classeExtra : "");
  b.textContent = texto;
  b.addEventListener("click", aoClicar);
  return b;
}

function desenharUsuarios(usuarios) {
  const corpo = document.getElementById("lista-usuarios");
  corpo.innerHTML = "";
  document.getElementById("usuarios-vazio").hidden = usuarios.length > 0;

  usuarios.forEach((u) => {
    const tr = document.createElement("tr");
    if (!u.ativo) tr.style.opacity = "0.55";
    const ehEu = u.id === meuId;

    const tdNome = celula(u.nome + (ehEu ? " (você)" : ""));
    if (u.telefone) {
      const sub = document.createElement("div");
      sub.className = "sub";
      sub.textContent = u.telefone;
      tdNome.appendChild(sub);
    }

    const tdPerfil = document.createElement("td");
    if (ehEu || u.papel === "gestor") {
      tdPerfil.textContent = NOMES_PAPEL[u.papel] || u.papel;
    } else {
      const sel = document.createElement("select");
      sel.style.padding = "0.3rem 0.4rem";
      sel.style.fontSize = "0.85rem";
      PAPEIS_CONVIDAVEIS.forEach((p) => {
        const o = document.createElement("option");
        o.value = p;
        o.textContent = NOMES_PAPEL[p];
        if (p === u.papel) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener("change", () => alterarPapel(u, sel));
      tdPerfil.appendChild(sel);
    }

    const tdAcesso = celula(u.ativo ? "Ativo" : "Desativado");

    const tdAcoes = document.createElement("td");
    tdAcoes.className = "acoes";
    if (!ehEu && u.papel !== "gestor") {
      tdAcoes.appendChild(botaoMini(u.ativo ? "Desativar" : "Ativar", u.ativo ? "botao-mini-perigo" : "", () => alternarAcesso(u)));
    }

    tr.append(tdNome, tdPerfil, tdAcesso, tdAcoes);
    corpo.appendChild(tr);
  });
}

/* pendente vencido vira "Expirado" na tela. */
function situacaoDoConvite(c) {
  if (c.status === "pendente" && new Date(c.expira_em) < new Date()) return "Expirado";
  if (c.status === "pendente") return "Pendente até " + dataBR(c.expira_em);
  if (c.status === "aceito") return "Aceito";
  return "Cancelado";
}

function desenharConvites(convites) {
  const corpo = document.getElementById("lista-convites");
  corpo.innerHTML = "";
  document.getElementById("convites-vazio").hidden = convites.length > 0;

  convites.forEach((c) => {
    const tr = document.createElement("tr");
    const situacao = situacaoDoConvite(c);
    const pendenteValido = c.status === "pendente" && situacao !== "Expirado";
    if (!pendenteValido) tr.style.opacity = "0.6";

    const tdNome = celula(c.nome);
    const sub = document.createElement("div");
    sub.className = "sub";
    sub.textContent = c.email;
    tdNome.appendChild(sub);

    const tdAcoes = document.createElement("td");
    tdAcoes.className = "acoes";
    if (pendenteValido) {
      tdAcoes.appendChild(botaoMini("Copiar", "", async () => {
        const copiou = await copiarTexto(mensagemDoConvite(c));
        if (copiou) mostrarMensagem("Mensagem do convite copiada.");
      }));
      const zap = botaoMini("WhatsApp", "", () => window.open(linkWhatsApp(c), "_blank", "noopener"));
      tdAcoes.appendChild(zap);
    }
    if (c.status === "pendente") {
      tdAcoes.appendChild(botaoMini("Cancelar", "botao-mini-perigo", () => cancelarConvite(c)));
    }

    tr.append(tdNome, celula(NOMES_PAPEL[c.papel] || c.papel), celula(situacao), tdAcoes);
    corpo.appendChild(tr);
  });
}

async function carregarTudo() {
  mostrarErroLista("");
  try {
    const sb = await obterSupabase();
    const [usuarios, convites] = await Promise.all([
      sb.from("perfis").select("id, nome, telefone, papel, ativo").order("nome", { ascending: true }),
      sb.from("convites").select("id, nome, email, telefone, papel, status, expira_em, criado_em").order("criado_em", { ascending: false })
    ]);
    if (usuarios.error) throw usuarios.error;
    if (convites.error) throw convites.error;
    desenharUsuarios(usuarios.data || []);
    desenharConvites(convites.data || []);
  } catch (e) {
    mostrarErroLista(traduzirErro(e));
  }
}
/* ===== FIM: LISTAS ===== */

/* ===== INÍCIO: AÇÕES ===== */
async function criarConvite(evento) {
  evento.preventDefault();
  const nome = document.getElementById("nome").value.trim();
  const email = document.getElementById("email").value.trim().toLowerCase();
  const telefone = document.getElementById("telefone").value.trim();
  const papel = document.getElementById("papel").value;

  if (!nome) { mostrarErroForm("Informe o nome da pessoa."); return; }
  if (!/^\S+@\S+\.\S+$/.test(email)) { mostrarErroForm("Digite um e-mail válido."); return; }
  if (!PAPEIS_CONVIDAVEIS.includes(papel)) { mostrarErroForm("Escolha o perfil."); return; }
  mostrarErroForm("");

  const botao = document.getElementById("btn-salvar");
  botao.disabled = true;
  botao.textContent = "Criando...";
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb.from("convites")
      .insert({ nome: nome, email: email, telefone: telefone || null, papel: papel })
      .select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw { code: "42501", message: "permission denied" };

    document.getElementById("form-lancamento").reset();
    mostrarAreaDoLink({ nome: nome, email: email, telefone: telefone });
    await carregarTudo();
  } catch (e) {
    mostrarErroForm(traduzirErro(e));
  } finally {
    botao.disabled = false;
    botao.textContent = "Criar convite";
  }
}

async function cancelarConvite(convite) {
  if (!window.confirm("Cancelar o convite de " + convite.nome + " (" + convite.email + ")?")) return;
  mostrarErroLista("");
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb.from("convites").update({ status: "cancelado" }).eq("id", convite.id).select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw { code: "42501", message: "permission denied" };
    mostrarMensagem("Convite cancelado.");
    await carregarTudo();
  } catch (e) {
    mostrarErroLista(traduzirErro(e));
  }
}

async function alterarPapel(usuario, seletor) {
  const novo = seletor.value;
  mostrarErroLista("");
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb.from("perfis").update({ papel: novo }).eq("id", usuario.id).select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw { code: "42501", message: "permission denied" };
    mostrarMensagem("Perfil de " + usuario.nome + " alterado para " + NOMES_PAPEL[novo] + ".");
  } catch (e) {
    seletor.value = usuario.papel;
    mostrarErroLista(traduzirErro(e));
    return;
  }
  await carregarTudo();
}

async function alternarAcesso(usuario) {
  const desativando = usuario.ativo;
  const pergunta = desativando
    ? "Desativar o acesso de " + usuario.nome + "? Ela não conseguirá mais entrar no app."
    : "Reativar o acesso de " + usuario.nome + "?";
  if (!window.confirm(pergunta)) return;

  mostrarErroLista("");
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb.from("perfis").update({ ativo: !usuario.ativo }).eq("id", usuario.id).select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw { code: "42501", message: "permission denied" };
    mostrarMensagem(desativando ? "Acesso desativado." : "Acesso reativado.");
    await carregarTudo();
  } catch (e) {
    mostrarErroLista(traduzirErro(e));
  }
}
/* ===== FIM: AÇÕES ===== */

/* ===== INÍCIO: INICIAR A TELA ===== */
async function iniciarTela() {
  montarTopoEMenu(perfil, "usuarios");

  document.getElementById("form-lancamento").addEventListener("submit", criarConvite);
  document.getElementById("btn-copiar").addEventListener("click", async () => {
    if (!ultimoConvite) return;
    const copiou = await copiarTexto(mensagemDoConvite(ultimoConvite));
    if (copiou) mostrarMensagem("Mensagem do convite copiada.");
  });

  try {
    const sb = await obterSupabase();
    const { data } = await sb.auth.getSession();
    meuId = data.session ? data.session.user.id : null;
  } catch (e) { /* sem internet: a lista mostrará o erro */ }

  carregarTudo();
}

if (perfil) iniciarTela();
/* ===== FIM: INICIAR A TELA ===== */

/* FIM DO ARQUIVO: app/telas/usuarios.js */