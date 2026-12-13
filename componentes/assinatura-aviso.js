/* ============================================================
   ARQUIVO: app/componentes/assinatura-aviso.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Mostra, abaixo do menu, o aviso sobre o teste grátis e a
           assinatura:
             - teste terminando (7 dias ou menos);
             - pagamento em atraso (dentro da carência);
             - modo "só leitura" (teste ou assinatura terminou).
           No modo só leitura, esconde os formulários de lançamento e os
           botões de editar e excluir. A proteção de verdade está no banco; isto só evita
           confusão na tela.
============================================================ */

/* ===== INÍCIO: CONFIGURAÇÃO ===== */
const DIAS_AVISO_TESTE = 7;
/* Telas que continuam normais mesmo em modo só leitura. */
const TELAS_LIVRES = ["assinatura", "usuarios", "relatorios", "historico"];
/* ===== FIM: CONFIGURAÇÃO ===== */

/* ===== INÍCIO: MONTAR O AVISO ===== */
function criarFaixa(cor, texto, link) {
  const faixa = document.createElement("div");
  faixa.id = "faixa-assinatura";
  faixa.setAttribute("role", "status");
  faixa.style.cssText = "background:" + cor + ";padding:0.6rem 1rem;font-size:0.9rem;text-align:center;";
  faixa.appendChild(document.createTextNode(texto + " "));
  if (link) {
    const a = document.createElement("a");
    a.href = link.href;
    a.textContent = link.texto;
    a.style.cssText = "font-weight:600;color:inherit;";
    faixa.appendChild(a);
  }
  return faixa;
}

function aplicarModoSomenteLeitura() {
  const tela = location.pathname.split("/").pop().replace(".html", "");
  if (TELAS_LIVRES.includes(tela)) return;
  const estilo = document.createElement("style");
  estilo.textContent =
    "main form button[type=submit], main td .botao-mini, main .acoes button { display: none !important; }";
  document.head.appendChild(estilo);

  /* Esconde a janela inteira dos formulários de lançamento (os campos não servem de nada). */
  document.querySelectorAll("main form").forEach((form) => {
    if (!form.querySelector("button[type=submit]")) return;
    const janela = form.closest(".janela") || form;
    janela.style.display = "none";
  });
}

async function mostrarAvisoDeAssinatura() {
  const menu = document.getElementById("menu");
  if (!menu || document.getElementById("faixa-assinatura")) return;

  const sb = await obterSupabase();
  const { data: sessao } = await sb.auth.getSession();
  if (!sessao || !sessao.session) return;

  const { data, error } = await sb.rpc("situacao_assinatura");
  if (error || !data || !data[0]) return;
  const s = data[0];
  const ehGestor = obterPerfil() === "gestor";
  const link = ehGestor ? { href: "assinatura.html", texto: "Assinar agora" } : null;
  const dias = s.dias_restantes;

  let faixa = null;
  if (s.estado === "expirada") {
    faixa = criarFaixa("#fbe9ec",
      "Modo só leitura: seu teste ou assinatura terminou. Você vê tudo, mas não pode lançar nem editar." +
      (ehGestor ? "" : " Peça ao Gestor para assinar."), link);
    aplicarModoSomenteLeitura();
  } else if (s.estado === "teste" && dias <= DIAS_AVISO_TESTE) {
    faixa = criarFaixa("#fdf5dc",
      "Seu teste grátis termina em " + dias + (dias === 1 ? " dia." : " dias."), link);
  } else if (s.estado === "ativa" && s.valido_ate && new Date(s.valido_ate) < new Date()) {
    faixa = criarFaixa("#fdf5dc",
      "Pagamento em atraso. Regularize em até " + dias + (dias === 1 ? " dia" : " dias") +
      " para não perder o acesso.", ehGestor ? { href: "assinatura.html", texto: "Ver assinatura" } : null);
  }
  if (faixa) menu.insertAdjacentElement("afterend", faixa);
}
/* ===== FIM: MONTAR O AVISO ===== */

/* ===== INÍCIO: INICIAR ===== */
window.addEventListener("load", () => setTimeout(() => mostrarAvisoDeAssinatura().catch(() => {}), 600));
/* ===== FIM: INICIAR ===== */

/* FIM DO ARQUIVO: app/componentes/assinatura-aviso.js */