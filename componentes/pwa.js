/* ============================================================
   ARQUIVO: app/componentes/pwa.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Transforma o site em aplicativo instalável (PWA):
           liga o manifesto, registra o service worker e mostra o
           botão "Instalar app" quando o navegador permite.
   OBS: só funciona em endereço seguro (https) ou localhost.
        Abrindo o arquivo direto do computador (file://), não faz nada.
        No iPhone não existe botão automático: use Compartilhar >
        Adicionar à Tela de Início.
============================================================ */

/* ===== INÍCIO: CAMINHOS ===== */
/* Raiz do app = pasta acima de "componentes", seja qual for a tela. */
const RAIZ_APP = new URL("../", document.currentScript.src);
/* ===== FIM: CAMINHOS ===== */

/* ===== INÍCIO: MANIFESTO E ÍCONE ===== */
function ligarManifesto() {
  const manifesto = document.createElement("link");
  manifesto.rel = "manifest";
  manifesto.href = new URL("manifest.webmanifest", RAIZ_APP).href;
  document.head.appendChild(manifesto);

  const iconeIphone = document.createElement("link");
  iconeIphone.rel = "apple-touch-icon";
  iconeIphone.href = new URL("icones/icone-192.png", RAIZ_APP).href;
  document.head.appendChild(iconeIphone);
}
/* ===== FIM: MANIFESTO E ÍCONE ===== */

/* ===== INÍCIO: SERVICE WORKER ===== */
function registrarServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .register(new URL("sw.js", RAIZ_APP).href, { scope: RAIZ_APP.pathname })
    .catch(() => { /* sem service worker o app continua funcionando como site */ });
}
/* ===== FIM: SERVICE WORKER ===== */

/* ===== INÍCIO: BOTÃO INSTALAR APP ===== */
let pedidoInstalacao = null;

function mostrarBotaoInstalar() {
  const area = document.querySelector("#topo .usuario");
  if (!pedidoInstalacao || !area || document.getElementById("btn-instalar")) return;

  const botao = document.createElement("button");
  botao.type = "button";
  botao.id = "btn-instalar";
  botao.className = "botao botao-suave botao-pequeno";
  botao.textContent = "Instalar app";
  botao.addEventListener("click", () => {
    pedidoInstalacao.prompt();
    pedidoInstalacao = null;
    botao.remove();
  });
  area.prepend(botao);
}

window.addEventListener("beforeinstallprompt", (evento) => {
  evento.preventDefault();
  pedidoInstalacao = evento;
  mostrarBotaoInstalar();
});
window.addEventListener("load", mostrarBotaoInstalar);
window.addEventListener("appinstalled", () => {
  const botao = document.getElementById("btn-instalar");
  if (botao) botao.remove();
});
/* ===== FIM: BOTÃO INSTALAR APP ===== */

/* ===== INÍCIO: INICIAR ===== */
if (location.protocol === "https:" || location.hostname === "localhost") {
  ligarManifesto();
  registrarServiceWorker();
}
/* ===== FIM: INICIAR ===== */

/* FIM DO ARQUIVO: app/componentes/pwa.js */