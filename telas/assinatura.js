/* ============================================================
   ARQUIVO: app/telas/assinatura.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Mostra a situação do teste/assinatura e leva o Gestor ao
           pagamento seguro do Asaas.
   COMO FUNCIONA: lê situacao_assinatura() e a tabela planos no banco.
           Ao clicar em "Assinar", chama a função "criar-assinatura" no
           servidor, que cria a assinatura no Asaas e devolve o link de
           pagamento. A liberação depois do pagamento é automática
           (webhook do Asaas).
============================================================ */

/* ===== INÍCIO: CONFIGURAÇÃO ===== */
const perfil = exigirLogin("assinatura");
const NOME_CICLO = { mensal: "mensal", anual: "anual" };
/* ===== FIM: CONFIGURAÇÃO ===== */

/* ===== INÍCIO: TEXTOS ===== */
function dataBR(valor) {
  return new Date(valor).toLocaleDateString("pt-BR");
}

function mostrarErro(texto) {
  const caixa = document.getElementById("erro-assinatura");
  caixa.textContent = texto || "";
  caixa.hidden = !texto;
}

function textoDoEstado(s) {
  const dias = s.dias_restantes + (s.dias_restantes === 1 ? " dia" : " dias");
  if (s.estado === "teste") return "Teste grátis: faltam " + dias + " (até " + dataBR(s.valido_ate) + ").";
  if (s.estado === "ativa") {
    const atrasada = s.valido_ate && new Date(s.valido_ate) < new Date();
    return atrasada
      ? "Pagamento em atraso. Regularize em até " + dias + " para não perder o acesso."
      : "Assinatura " + (NOME_CICLO[s.plano_ciclo] || "") + " ativa até " + dataBR(s.valido_ate) + ".";
  }
  return "Modo só leitura: seu teste ou assinatura terminou. Você vê tudo, mas não pode lançar. Assine para voltar.";
}
/* ===== FIM: TEXTOS ===== */

/* ===== INÍCIO: CARREGAR ===== */
async function carregar() {
  try {
    const sb = await obterSupabase();
    const [situacao, planos, numero] = await Promise.all([
      sb.rpc("situacao_assinatura"),
      sb.from("planos").select("ciclo,valor"),
      sb.rpc("numero_do_cliente")
    ]);
    if (situacao.error) throw situacao.error;
    if (planos.error) throw planos.error;

    /* Número do cliente (por empresa). Se ainda não existir no banco, só não mostra. */
    if (!numero.error && typeof numero.data === "string" && numero.data) {
      const caixaNumero = document.getElementById("numero-cliente");
      caixaNumero.textContent = "Número do cliente: " + numero.data + " (informe este número ao falar com o suporte)";
      caixaNumero.hidden = false;
    }

    const s = situacao.data && situacao.data[0];
    document.getElementById("estado-caixa").textContent = s ? textoDoEstado(s) : "Não foi possível ler a situação.";

    const valor = {};
    (planos.data || []).forEach((p) => { valor[p.ciclo] = Number(p.valor); });
    if (valor.mensal) document.getElementById("preco-mensal").textContent = formatarMoeda(valor.mensal) + " /mês";
    if (valor.anual) {
      document.getElementById("preco-anual").textContent = formatarMoeda(valor.anual) + " /ano";
      if (valor.mensal) {
        const economia = valor.mensal * 12 - valor.anual;
        document.getElementById("detalhe-anual").textContent =
          "Equivale a " + formatarMoeda(valor.anual / 12) + " por mês" +
          (economia > 0 ? " (você economiza " + formatarMoeda(economia) + ")." : ".");
      }
    }
    /* Quem já tem assinatura em dia não precisa escolher plano de novo. */
    const emDia = s && s.estado === "ativa" && s.valido_ate && new Date(s.valido_ate) >= new Date();
    document.getElementById("area-planos").hidden = !!emDia;
  } catch (e) {
    mostrarErro("Não foi possível carregar a assinatura. Confira sua internet e tente de novo.");
  }
}
/* ===== FIM: CARREGAR ===== */

/* ===== INÍCIO: ASSINAR ===== */
async function assinar(ciclo, botao) {
  mostrarErro("");
  const textoOriginal = botao.textContent;
  botao.disabled = true;
  botao.textContent = "Abrindo o pagamento…";
  try {
    const sb = await obterSupabase();
    const { data, error } = await sb.functions.invoke("criar-assinatura", { body: { ciclo } });
    if (error || !data || !data.url) throw error || new Error("sem link");
    window.location.href = data.url;
  } catch (e) {
    botao.disabled = false;
    botao.textContent = textoOriginal;
    mostrarErro("Não foi possível abrir o pagamento agora. Tente de novo em instantes.");
  }
}
/* ===== FIM: ASSINAR ===== */

/* ===== INÍCIO: INICIAR A TELA ===== */
if (perfil) {
  montarTopoEMenu(perfil, "assinatura");
  document.getElementById("btn-mensal").addEventListener("click", (e) => assinar("mensal", e.currentTarget));
  document.getElementById("btn-anual").addEventListener("click", (e) => assinar("anual", e.currentTarget));
  carregar();
}
/* ===== FIM: INICIAR A TELA ===== */

/* FIM DO ARQUIVO: app/telas/assinatura.js */