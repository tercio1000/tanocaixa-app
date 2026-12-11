/* ============================================================
   ARQUIVO: app/componentes/push.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Botão "Ativar avisos" no topo: pede permissão ao celular
           e guarda o aparelho no banco para receber as notificações
           de vencimento mesmo com o app fechado.
   REQUER: chave pública VAPID em config.js (vapidPublica).
   OBS: se o aparelho não suporta push, ou a pessoa já bloqueou,
        o botão simplesmente não aparece.
============================================================ */

/* ===== INÍCIO: APOIO ===== */
/* Converte a chave pública (texto) para o formato que o navegador pede. */
function chaveParaBytes(texto) {
  const base64 = (texto + "=".repeat((4 - (texto.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const bruto = atob(base64);
  return Uint8Array.from(bruto, (c) => c.charCodeAt(0));
}
function bytesParaTexto(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function aparelhoSuportaPush() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}
/* ===== FIM: APOIO ===== */

/* ===== INÍCIO: GUARDAR APARELHO NO BANCO ===== */
async function guardarInscricao(inscricao) {
  const sb = await obterSupabase();
  const json = inscricao.toJSON();
  const { error } = await sb.rpc("registrar_push", {
    p_endpoint: json.endpoint,
    p_p256dh: json.keys.p256dh,
    p_auth: json.keys.auth
  });
  if (error) throw error;
}
/* ===== FIM: GUARDAR APARELHO NO BANCO ===== */

/* ===== INÍCIO: ATIVAR AVISOS ===== */
async function ativarAvisos(botao) {
  botao.disabled = true;
  try {
    const permissao = await Notification.requestPermission();
    if (permissao !== "granted") { botao.remove(); return; }
    const registro = await navigator.serviceWorker.ready;
    const chave = window.TANOCAIXA_CONFIG.vapidPublica;
    const inscricao = (await registro.pushManager.getSubscription()) ||
      (await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(chave) }));
    await guardarInscricao(inscricao);
    botao.textContent = "Avisos ativados ✓";
    setTimeout(() => botao.remove(), 3000);
  } catch (erro) {
    botao.disabled = false;
    botao.textContent = "Não deu certo. Tentar de novo";
  }
}
/* ===== FIM: ATIVAR AVISOS ===== */

/* ===== INÍCIO: INICIAR ===== */
async function iniciarAvisos() {
  if (!aparelhoSuportaPush() || Notification.permission === "denied") return;
  const area = document.querySelector("#topo .usuario");
  if (!area || document.getElementById("btn-avisos")) return;

  const sb = await obterSupabase();
  if (!window.TANOCAIXA_CONFIG.vapidPublica) return;
  const { data } = await sb.auth.getSession();
  if (!data || !data.session) return;                       /* só para quem está logado */

  const registro = await navigator.serviceWorker.ready;
  const inscricao = await registro.pushManager.getSubscription();
  if (inscricao && Notification.permission === "granted") {
    guardarInscricao(inscricao).catch(() => {});            /* mantém o cadastro em dia, em silêncio */
    return;
  }

  const botao = document.createElement("button");
  botao.type = "button";
  botao.id = "btn-avisos";
  botao.className = "botao botao-suave botao-pequeno";
  botao.textContent = "Ativar avisos no celular";
  botao.addEventListener("click", () => ativarAvisos(botao));
  area.prepend(botao);
}

if (location.protocol === "https:" || location.hostname === "localhost") {
  window.addEventListener("load", () => setTimeout(() => iniciarAvisos().catch(() => {}), 800));
}
/* ===== FIM: INICIAR ===== */

/* FIM DO ARQUIVO: app/componentes/push.js */