/* ============================================================
   ARQUIVO: app/telas/cadastro.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Valida o cadastro do gestor e mostra o aviso de confirmação.
   OBS: Ainda sem backend. A conferência de CNPJ e CPF é só pela
        quantidade de dígitos; o cálculo dos dígitos verificadores
        e o envio real da confirmação entram na etapa do backend.
============================================================ */

/* ===== INÍCIO: FUNÇÕES AUXILIARES ===== */
function soDigitos(texto) {
  return texto.replace(/\D/g, "");
}

function valor(id) {
  return document.getElementById(id).value.trim();
}
/* ===== FIM: FUNÇÕES AUXILIARES ===== */

/* ===== INÍCIO: VALIDAÇÃO ===== */
/* Devolve o texto do primeiro erro encontrado, ou "" se estiver tudo certo. */
function validarCadastro() {
  if (!valor("nome") || !valor("empresa")) return "Preencha seu nome e o nome da empresa.";
  if (soDigitos(valor("cnpj")).length !== 14) return "O CNPJ deve ter 14 números.";
  if (soDigitos(valor("cpf")).length !== 11) return "O CPF deve ter 11 números.";
  if (!/^\S+@\S+\.\S+$/.test(valor("email"))) return "Digite um e-mail válido.";
  if (soDigitos(valor("telefone")).length < 10) return "Digite o telefone com DDD.";
  if (document.getElementById("senha").value.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (document.getElementById("senha").value !== document.getElementById("senha2").value) return "A confirmação não é igual à senha.";
  return "";
}
/* ===== FIM: VALIDAÇÃO ===== */

/* ===== INÍCIO: ENVIO DO FORMULÁRIO ===== */
document.getElementById("form-cadastro").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const erro = document.getElementById("cadastro-erro");
  const ok = document.getElementById("cadastro-ok");
  const mensagemErro = validarCadastro();

  if (mensagemErro) {
    erro.textContent = mensagemErro;
    erro.hidden = false;
    ok.hidden = true;
    return;
  }

  const canal = document.getElementById("confirmar-por").value === "whatsapp" ? "WhatsApp" : "e-mail";
  erro.hidden = true;
  ok.textContent = "Quase lá! Vamos enviar a confirmação por " + canal + ". O acesso só é liberado depois que você confirmar. (Envio real em construção.)";
  ok.hidden = false;
});
/* ===== FIM: ENVIO DO FORMULÁRIO ===== */

/* FIM DO ARQUIVO: app/telas/cadastro.js */
