/* ============================================================
   ARQUIVO: app/componentes/comum.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Código compartilhado por todas as telas: lista de telas,
           perfis e permissões, sessão, topo, menu e formatação.
   USO: cada tela em app/telas/ carrega este arquivo antes do seu.
============================================================ */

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
  { id: "usuarios",     nome: "Usuários",          arquivo: "usuarios.html",     perfis: ["gestor"] }
];
/* ===== FIM: LISTA DE TELAS DO MENU ===== */

/* ===== INÍCIO: SESSÃO ===== */
/* DEMONSTRAÇÃO: guarda só o perfil no navegador. Será trocada pela API real. */
function salvarSessao(perfil) {
  try { sessionStorage.setItem("tanocaixa_perfil", perfil); } catch (e) { /* sem armazenamento */ }
}

function obterPerfil() {
  try { return sessionStorage.getItem("tanocaixa_perfil"); } catch (e) { return null; }
}

function limparSessao() {
  try { sessionStorage.removeItem("tanocaixa_perfil"); } catch (e) { /* sem armazenamento */ }
}

/* Chame no início de cada tela: volta ao login se não houver sessão ou permissão. */
function exigirLogin(idTela) {
  const perfil = obterPerfil();
  const tela = TELAS.find((t) => t.id === idTela);
  if (!perfil || !NOMES_PERFIL[perfil]) {
    window.location.replace("../index.html");
    return null;
  }
  if (tela && !tela.perfis.includes(perfil)) {
    window.location.replace("inicio.html");
    return null;
  }
  return perfil;
}
/* ===== FIM: SESSÃO ===== */

/* ===== INÍCIO: TOPO E MENU ===== */
/* Monta a barra superior e o menu dentro de #topo e #menu da página. */
function montarTopoEMenu(perfil, idAtivo) {
  const topo = document.getElementById("topo");
  topo.innerHTML =
    '<h1 class="logo logo-pequeno">Tanocaixa <span>App</span></h1>' +
    '<div class="usuario">' +
    '<span class="etiqueta">' + NOMES_PERFIL[perfil] + "</span>" +
    '<button type="button" class="botao botao-link" id="btn-sair">Sair</button>' +
    "</div>";

  document.getElementById("btn-sair").addEventListener("click", () => {
    limparSessao();
    window.location.href = "../index.html";
  });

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
  script.src = new URL("pwa.js", document.currentScript.src).href;
  document.head.appendChild(script);
})();
/* ===== FIM: CARREGAR PWA ===== */

/* FIM DO ARQUIVO: app/componentes/comum.js */