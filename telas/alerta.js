/* ============================================================
   ARQUIVO: app/componentes/alerta.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Janela de alerta de vencimento, com alerta sonoro e
           opção de soneca. Use: mostrarAlerta({ titulo, texto }).
   HORÁRIOS (serão agendados na etapa de alertas):
     - véspera às 16h00
     - dia do vencimento às 10h00 e às 20h00
============================================================ */

/* ===== INÍCIO: CONFIGURAÇÃO ===== */
const MINUTOS_SONECA = 10;
let contextoSom = null;
let temporizadorSom = null;
let temporizadorSoneca = null;
/* ===== FIM: CONFIGURAÇÃO ===== */

/* ===== INÍCIO: ALERTA SONORO ===== */
/* Toca dois bipes suaves, sem precisar de arquivo de áudio. */
function tocarBipes() {
  try {
    contextoSom = contextoSom || new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35].forEach((atraso) => {
      const osc = contextoSom.createOscillator();
      const ganho = contextoSom.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      ganho.gain.setValueAtTime(0.0001, contextoSom.currentTime + atraso);
      ganho.gain.exponentialRampToValueAtTime(0.25, contextoSom.currentTime + atraso + 0.03);
      ganho.gain.exponentialRampToValueAtTime(0.0001, contextoSom.currentTime + atraso + 0.28);
      osc.connect(ganho);
      ganho.connect(contextoSom.destination);
      osc.start(contextoSom.currentTime + atraso);
      osc.stop(contextoSom.currentTime + atraso + 0.3);
    });
  } catch (e) { /* navegador sem áudio ou bloqueado: o aviso visual continua */ }
}

function pararSom() {
  if (temporizadorSom) { clearInterval(temporizadorSom); temporizadorSom = null; }
}
/* ===== FIM: ALERTA SONORO ===== */

/* ===== INÍCIO: JANELA ===== */
function fecharAlerta() {
  pararSom();
  const fundo = document.getElementById("alerta-fundo");
  if (fundo) fundo.remove();
}

function mostrarAlerta(dados) {
  fecharAlerta();

  const fundo = document.createElement("div");
  fundo.id = "alerta-fundo";
  fundo.className = "alerta-fundo";

  const janela = document.createElement("div");
  janela.className = "janela alerta-janela";
  janela.setAttribute("role", "alertdialog");
  janela.setAttribute("aria-live", "assertive");

  const titulo = document.createElement("h2");
  titulo.textContent = dados.titulo || "Vencimento próximo";
  const texto = document.createElement("p");
  texto.textContent = dados.texto || "";

  const acoes = document.createElement("div");
  acoes.className = "alerta-acoes";

  const botaoSoneca = document.createElement("button");
  botaoSoneca.type = "button";
  botaoSoneca.className = "botao botao-suave";
  botaoSoneca.textContent = "Soneca de " + MINUTOS_SONECA + " min";
  botaoSoneca.addEventListener("click", () => {
    fecharAlerta();
    clearTimeout(temporizadorSoneca);
    temporizadorSoneca = setTimeout(() => mostrarAlerta(dados), MINUTOS_SONECA * 60 * 1000);
  });

  const botaoOk = document.createElement("button");
  botaoOk.type = "button";
  botaoOk.className = "botao botao-principal";
  botaoOk.textContent = "Entendi";
  botaoOk.addEventListener("click", () => {
    clearTimeout(temporizadorSoneca);
    fecharAlerta();
  });

  acoes.append(botaoSoneca, botaoOk);
  janela.append(titulo, texto, acoes);
  fundo.appendChild(janela);
  document.body.appendChild(fundo);

  tocarBipes();
  temporizadorSom = setInterval(tocarBipes, 4000); /* repete até o usuário responder */
  botaoOk.focus();
}
/* ===== FIM: JANELA ===== */

/* FIM DO ARQUIVO: app/componentes/alerta.js */