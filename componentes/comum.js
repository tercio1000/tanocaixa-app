/* ============================================================
   ARQUIVO: app/componentes/comum.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Código compartilhado por todas as telas: perfis, lista de telas,
           conexão com o Supabase, sessão (login real), topo, menu e formatação.
   USO: cada tela carrega este arquivo antes do seu próprio script.
   SEGURANÇA: o que a tela mostra por perfil é só conforto. Quem de fato
              barra o acesso aos dados são as permissões do banco (Supabase).
============================================================ */

/* ===== INÍCIO: CAMINHOS ===== */
/* Pasta deste arquivo e raiz do app, seja qual for a tela que o carregou. */
const PASTA_COMUM = new URL("./", document.currentScript.src);
const RAIZ_COMUM = new URL("../", document.currentScript.src);
/* ===== FIM: CAMINHOS ===== */

/* ===== INÍCIO: PERFIS ===== */
const TODOS = ["gestor", "ajudante", "colaborador1", "colaborador2"];

const NOMES_PERFIL = {
  gestor: "Gestor",
  ajudante: "Ajudante",
  colaborador1: "Colaborador 1",
  colaborador2: "Colaborador 2"
};
/* ===== FIM: PERFIS ===== */

/* ===== INÍCIO: LISTA DE TELAS DO MENU ===== */
/* arquivo = nome do .html dentro de app/telas/ */
const TELAS = [
  { id: "inicio",       nome: "Início",            arquivo: "inicio.html",       perfis: TODOS },
  { id: "recebimentos", nome: "Recebimentos",      arquivo: "recebimentos.html", perfis: TODOS },
  { id: "pagamentos",   nome: "Pagamentos",        arquivo: "pagamentos.html",   perfis: TODOS },
  { id: "fixas",        nome: "Contas fixas",      arquivo: "contas-fixas.html", perfis: TODOS },
  { id: "parceladas",   nome: "Contas parceladas", arquivo: "contas-parceladas.html", perfis: TODOS },
  { id: "notas",        nome: "Notas fiscais",     arquivo: "notas-fiscais.html", perfis: TODOS },
  { id: "agenda",       nome: "Agenda",            arquivo: "agenda.html",       perfis: TODOS },
  { id: "historico",    nome: "Histórico",         arquivo: "historico.html",    perfis: ["gestor"] },
  { id: "relatorios",   nome: "Relatório PDF",     arquivo: "relatorios.html",   perfis: ["gestor"] },
  { id: "usuarios",     nome: "Usuários",          arquivo: "usuarios.html",     perfis: ["gestor"] },
  { id: "assinatura",   nome: "Assinatura",        arquivo: "assinatura.html",   perfis: ["gestor"] }
];
/* ===== FIM: LISTA DE TELAS DO MENU ===== */

/* ===== INÍCIO: CONEXÃO COM O SUPABASE ===== */
/* obterSupabase() devolve (uma promessa do) cliente já pronto.
   config.js e a biblioteca só são carregados na primeira vez que alguém pede. */
let _clienteSb = null;
let _promessaSb = null;

function carregarScript(endereco) {
  return new Promise((resolver, rejeitar) => {
    const script = document.createElement("script");
    script.src = endereco;
    script.onload = resolver;
    script.onerror = () => rejeitar(new Error("Não foi possível carregar " + endereco));
    document.head.appendChild(script);
  });
}

function obterSupabase() {
  if (_clienteSb) return Promise.resolve(_clienteSb);
  if (!_promessaSb) {
    _promessaSb = carregarScript(new URL("config.js", PASTA_COMUM).href)
      .then(() => carregarScript(new URL("vendor/supabase.js", PASTA_COMUM).href))
      .then(() => {
        _clienteSb = window.supabase.createClient(
          window.TANOCAIXA_CONFIG.url,
          window.TANOCAIXA_CONFIG.chave,
          { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
        );
        return _clienteSb;
      })
      .catch((erro) => { _promessaSb = null; throw erro; });
  }
  return _promessaSb;
}
/* ===== FIM: CONEXÃO COM O SUPABASE ===== */

/* ===== INÍCIO: SESSÃO ===== */
/* O login de verdade fica guardado pelo Supabase. Aqui só guardamos uma cópia
   do perfil na aba, para a tela montar o menu rápido. A cada tela aberta, a cópia
   é conferida de novo com o servidor (validarSessao). */
function salvarSessao(papel, nome, empresa) {
  try {
    sessionStorage.setItem("tanocaixa_perfil", papel);
    sessionStorage.setItem("tanocaixa_nome", nome || "");
    sessionStorage.setItem("tanocaixa_empresa", empresa || "");
  } catch (e) { /* sem armazenamento */ }
}

function obterPerfil() {
  try { return sessionStorage.getItem("tanocaixa_perfil"); } catch (e) { return null; }
}

function obterNome() {
  try { return sessionStorage.getItem("tanocaixa_nome") || ""; } catch (e) { return ""; }
}

function obterEmpresa() {
  try { return sessionStorage.getItem("tanocaixa_empresa") || ""; } catch (e) { return ""; }
}

function limparSessao() {
  try {
    sessionStorage.removeItem("tanocaixa_perfil");
    sessionStorage.removeItem("tanocaixa_nome");
    sessionStorage.removeItem("tanocaixa_empresa");
  } catch (e) { /* sem armazenamento */ }
}

function irParaLogin(motivo) {
  const destino = new URL("entrar.html", RAIZ_COMUM);
  if (motivo) destino.searchParams.set("motivo", motivo);
  window.location.replace(destino.href);
}

/* Confere com o servidor se o login ainda vale e se o perfil mudou.
   Sem internet, mantém o que está guardado (o app abre offline). */
async function validarSessao() {
  try {
    const sb = await obterSupabase();
    const { data } = await sb.auth.getSession();
    if (!data.session) { limparSessao(); irParaLogin("expirou"); return; }

    const { data: linhas, error } = await sb.rpc("meu_perfil");
    if (error) return;
    const p = Array.isArray(linhas) ? linhas[0] : linhas;

    if (!p || !p.ativo) {
      await sb.auth.signOut();
      limparSessao();
      irParaLogin("desativado");
      return;
    }
    if (p.papel !== obterPerfil()) {
      salvarSessao(p.papel, p.nome, p.empresa_nome);
      window.location.reload();
    }
  } catch (e) { /* sem internet: segue com o que está guardado */ }
}

/* Chame no início de cada tela: volta ao login se não houver sessão ou permissão. */
function exigirLogin(idTela) {
  const perfil = obterPerfil();
  const tela = TELAS.find((t) => t.id === idTela);
  if (!perfil || !NOMES_PERFIL[perfil]) {
    irParaLogin();
    return null;
  }
  if (tela && !tela.perfis.includes(perfil)) {
    window.location.replace("inicio.html");
    return null;
  }
  validarSessao();
  return perfil;
}

async function sairDoApp() {
  try {
    const sb = await obterSupabase();
    await sb.auth.signOut();
  } catch (e) { /* mesmo sem internet, a sessão local é apagada abaixo */ }
  limparSessao();
  irParaLogin();
}
/* ===== FIM: SESSÃO ===== */

/* ===== INÍCIO: TOPO E MENU ===== */
/* Monta a barra superior e o menu dentro de #topo e #menu da página. */
function montarTopoEMenu(perfil, idAtivo) {
  const topo = document.getElementById("topo");
  topo.innerHTML =
    '<h1 class="logo logo-pequeno">Tanocaixa <span>App</span></h1>' +
    '<div class="usuario">' +
    '<span class="etiqueta" id="etiqueta-perfil"></span>' +
    '<button type="button" class="botao botao-link" id="btn-sair">Sair</button>' +
    "</div>";

  const etiqueta = document.getElementById("etiqueta-perfil");
  etiqueta.textContent = NOMES_PERFIL[perfil];
  const nome = obterNome();
  const empresa = obterEmpresa();
  if (nome || empresa) etiqueta.title = [nome, empresa].filter(Boolean).join(" · ");

  document.getElementById("btn-sair").addEventListener("click", sairDoApp);

  const menu = document.getElementById("menu");
  menu.innerHTML = "";
  TELAS.filter((t) => t.perfis.includes(perfil)).forEach((t) => {
    const link = document.createElement("a");
    link.href = t.arquivo;
    link.textContent = t.nome;
    if (t.id === idAtivo) link.className = "ativo";
    menu.appendChild(link);
  });
}
/* ===== FIM: TOPO E MENU ===== */

/* ===== INÍCIO: FORMATAÇÃO ===== */
function formatarMoeda(valor) {
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
/* ===== FIM: FORMATAÇÃO ===== */

/* ===== INÍCIO: CARREGAR PWA ===== */
/* Carrega o pwa.js (app instalável) em toda tela que usa este arquivo. */
(function () {
  const script = document.createElement("script");
  script.src = new URL("pwa.js", PASTA_COMUM).href;
  document.head.appendChild(script);

  /* Botão "Ativar avisos no celular" (notificações de vencimento). */
  const avisos = document.createElement("script");
  avisos.src = new URL("push.js", PASTA_COMUM).href;
  document.head.appendChild(avisos);

  /* Versão dos Termos e tela de aceite para quem ainda não aceitou. */
  const termos = document.createElement("script");
  termos.src = new URL("termos-aviso.js", PASTA_COMUM).href;
  document.head.appendChild(termos);

  /* Aviso de teste grátis / assinatura / modo só leitura. */
  const assinatura = document.createElement("script");
  assinatura.src = new URL("assinatura-aviso.js", PASTA_COMUM).href;
  document.head.appendChild(assinatura);
})();
/* ===== FIM: CARREGAR PWA ===== */

/* FIM DO ARQUIVO: app/componentes/comum.js */