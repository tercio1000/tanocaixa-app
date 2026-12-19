/* ============================================================
   ARQUIVO: app/sw.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Service worker do PWA. Guarda as páginas e os estilos para
           o app abrir rápido e mostrar as telas mesmo sem internet.
   REGRAS: - só guarda arquivos do próprio app (mesmo domínio);
           - NUNCA guarda dados financeiros: pedidos à API (/api/) e
             qualquer pedido que não seja GET passam direto pela rede.
   VERSÃO: mude o número em VERSAO_CACHE a cada publicação, para
           os usuários receberem os arquivos novos.
============================================================ */

/* ===== INÍCIO: CONFIGURAÇÃO ===== */
const VERSAO_CACHE = "tanocaixa-v17";

const ARQUIVOS = [
  "index.html",
  "entrar.html",
  "principal.js",
  "manifest.webmanifest",
  "estilos/base.css",
  "estilos/venda.css",
  "componentes/comum.js",
  "componentes/alerta.js",
  "componentes/pwa.js",
  "componentes/push.js",
  "componentes/assinatura-aviso.js",
  "componentes/termos-aviso.js",
  "componentes/config.js",
  "componentes/vendor/supabase.js",
  "icones/icone-192.png",
  "icones/icone-512.png",
  "telas/inicio.html", "telas/inicio.js",
  "telas/recebimentos.html", "telas/recebimentos.js",
  "telas/pagamentos.html", "telas/pagamentos.js",
  "telas/contas-fixas.html", "telas/contas-fixas.js",
  "telas/contas-parceladas.html", "telas/contas-parceladas.js",
  "telas/notas-fiscais.html", "telas/notas-fiscais.js",
  "telas/agenda.html", "telas/agenda.js",
  "telas/historico.html", "telas/historico.js",
  "telas/relatorios.html", "telas/relatorios.js",
  "telas/usuarios.html", "telas/usuarios.js",
  "telas/assinatura.html", "telas/assinatura.js",
  "telas/termos.html", "telas/privacidade.html",
  "telas/aceitar-termos.html", "telas/aceitar-termos.js",
  "telas/cadastro.html", "telas/cadastro.js",
  "telas/recuperar-senha.html", "telas/recuperar-senha.js",
  "telas/redefinir-senha.html", "telas/redefinir-senha.js",
  "telas/confirmar-convite.html", "telas/confirmar-convite.js"
];
/* ===== FIM: CONFIGURAÇÃO ===== */

/* ===== INÍCIO: INSTALAÇÃO ===== */
/* Guarda cada arquivo separadamente: se um faltar, os outros continuam. */
self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(VERSAO_CACHE).then((cache) =>
      Promise.all(ARQUIVOS.map((arq) => cache.add(arq).catch(() => null)))
    ).then(() => self.skipWaiting())
  );
});
/* ===== FIM: INSTALAÇÃO ===== */

/* ===== INÍCIO: ATIVAÇÃO ===== */
/* Apaga caches de versões antigas. */
self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO_CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});
/* ===== FIM: ATIVAÇÃO ===== */

/* ===== INÍCIO: RESPOSTA AOS PEDIDOS ===== */
/* Primeiro tenta a internet (arquivos sempre atualizados); sem internet, usa o guardado. */
self.addEventListener("fetch", (evento) => {
  const pedido = evento.request;
  const url = new URL(pedido.url);

  if (pedido.method !== "GET") return;                 /* envios (salvar, editar) nunca são guardados */
  if (url.origin !== self.location.origin) return;     /* só arquivos do próprio app */
  if (url.pathname.includes("/api/")) return;          /* dados financeiros nunca são guardados */

  evento.respondWith(
    fetch(pedido)
      .then((resposta) => {
        if (resposta && resposta.ok) {
          const copia = resposta.clone();
          caches.open(VERSAO_CACHE).then((cache) => cache.put(pedido, copia));
        }
        return resposta;
      })
      .catch(() => caches.match(pedido, { ignoreSearch: true }))
  );
});
/* ===== FIM: RESPOSTA AOS PEDIDOS ===== */

/* ===== INÍCIO: NOTIFICAÇÕES (PUSH) ===== */
/* Mostra o aviso de vencimento mesmo com o app fechado. */
self.addEventListener("push", (evento) => {
  let dados = {};
  try { dados = evento.data ? evento.data.json() : {}; } catch (e) { dados = {}; }
  const titulo = dados.titulo || "Tanocaixa App";
  evento.waitUntil(
    self.registration.showNotification(titulo, {
      body: dados.texto || "Você tem contas perto do vencimento.",
      icon: "icones/icone-192.png",
      badge: "icones/icone-192.png",
      tag: dados.tag || "vencimentos",
      renotify: true,
      data: { url: dados.url || "telas/agenda.html" }
    })
  );
});

/* Ao tocar no aviso, abre (ou traz para frente) a agenda. */
self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  const destino = new URL((evento.notification.data && evento.notification.data.url) || "telas/agenda.html", self.registration.scope).href;
  evento.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((janelas) => {
      for (const j of janelas) {
        if (j.url.startsWith(self.registration.scope) && "focus" in j) { j.navigate(destino); return j.focus(); }
      }
      return self.clients.openWindow(destino);
    })
  );
});
/* ===== FIM: NOTIFICAÇÕES (PUSH) ===== */

/* FIM DO ARQUIVO: app/sw.js */