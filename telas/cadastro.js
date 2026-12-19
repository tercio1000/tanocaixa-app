/* ============================================================
   ARQUIVO: app/telas/cadastro.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Valida o cadastro do gestor (inclusive os dígitos de CPF e CNPJ)
           e cria a conta no Supabase. O acesso só vale depois que o
           e-mail for confirmado.
============================================================ */

/* ===== INÍCIO: FUNÇÕES AUXILIARES ===== */
function soDigitos(texto) {
  return texto.replace(/\D/g, "");
}

function valor(id) {
  return document.getElementById(id).value.trim();
}

/* Confere os dígitos verificadores do CPF (11 números). */
function cpfValido(cpf) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  for (const tamanho of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < tamanho; i++) soma += Number(cpf[i]) * (tamanho + 1 - i);
    const digito = ((soma * 10) % 11) % 10;
    if (digito !== Number(cpf[tamanho])) return false;
  }
  return true;
}

/* Confere os dígitos verificadores do CNPJ (14 números). */
function cnpjValido(cnpj) {
  if (!/^\d{14}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false;
  for (const tamanho of [12, 13]) {
    const pesos = tamanho === 12 ? [5,4,3,2,9,8,7,6,5,4,3,2] : [6,5,4,3,2,9,8,7,6,5,4,3,2];
    let soma = 0;
    for (let i = 0; i < tamanho; i++) soma += Number(cnpj[i]) * pesos[i];
    const resto = soma % 11;
    const digito = resto < 2 ? 0 : 11 - resto;
    if (digito !== Number(cnpj[tamanho])) return false;
  }
  return true;
}
/* ===== FIM: FUNÇÕES AUXILIARES ===== */

/* ===== INÍCIO: VALIDAÇÃO ===== */
/* Devolve o texto do primeiro erro encontrado, ou "" se estiver tudo certo. */
function validarCadastro() {
  if (!valor("nome") || !valor("empresa")) return "Preencha seu nome e o nome da empresa.";
  if (!cnpjValido(soDigitos(valor("cnpj")))) return "O CNPJ não é válido. Confira os 14 números.";
  if (!cpfValido(soDigitos(valor("cpf")))) return "O CPF não é válido. Confira os 11 números.";
  if (!/^\S+@\S+\.\S+$/.test(valor("email"))) return "Digite um e-mail válido.";
  if (soDigitos(valor("telefone")).length < 10) return "Digite o telefone com DDD.";
  if (document.getElementById("senha").value.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (document.getElementById("senha").value !== document.getElementById("senha2").value) return "A confirmação não é igual à senha.";
  if (typeof VERSAO_TERMOS === "undefined") return "A página ainda está carregando. Aguarde um instante e tente de novo.";
  if (!document.getElementById("aceite").checked) return "Para criar a conta, marque que leu e aceita os Termos de Uso e a Política de Privacidade.";
  return "";
}

/* Traduz os erros do Supabase para mensagens claras. */
function traduzirErroCadastro(erro) {
  const msg = String((erro && erro.message) || "");
  if (/rate limit|too many|security purposes/i.test(msg)) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  if (/database error|saving new user/i.test(msg)) return "Não foi possível criar a conta. Confira os dados da empresa. Se o CNPJ já estiver cadastrado, peça um convite ao gestor da empresa.";
  if (/password/i.test(msg)) return "A senha não foi aceita. Use pelo menos 8 caracteres.";
  return "Não foi possível criar a conta agora. Confira sua internet e tente de novo.";
}
/* ===== FIM: VALIDAÇÃO ===== */

/* ===== INÍCIO: ENVIO DO FORMULÁRIO ===== */
document.getElementById("form-cadastro").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const erro = document.getElementById("cadastro-erro");
  const ok = document.getElementById("cadastro-ok");
  const botao = evento.target.querySelector("button[type=submit]");
  const mensagemErro = validarCadastro();

  ok.hidden = true;
  if (mensagemErro) {
    erro.textContent = mensagemErro;
    erro.hidden = false;
    return;
  }
  erro.hidden = true;

  botao.disabled = true;
  botao.textContent = "Criando conta...";
  try {
    const sb = await obterSupabase();
    const email = valor("email");
    const { error } = await sb.auth.signUp({
      email: email,
      password: document.getElementById("senha").value,
      options: {
        /* Depois de confirmar, a pessoa volta para a tela de entrada. */
        emailRedirectTo: new URL("../entrar.html", window.location.href).href,
        data: {
          nome: valor("nome"),
          empresa: valor("empresa"),
          cnpj: soDigitos(valor("cnpj")),
          cpf: soDigitos(valor("cpf")),
          telefone: valor("telefone"),
          termos_versao: VERSAO_TERMOS
        }
      }
    });

    if (error) {
      erro.textContent = traduzirErroCadastro(error);
      erro.hidden = false;
      return;
    }
    ok.textContent = "Quase lá! Enviamos uma mensagem de confirmação para " + email +
      ". Abra o e-mail (olhe também o spam) e clique no link para liberar o acesso.";
    ok.hidden = false;
    evento.target.reset();
  } catch (e) {
    erro.textContent = "Não foi possível criar a conta agora. Confira sua internet e tente de novo.";
    erro.hidden = false;
  } finally {
    botao.disabled = false;
    botao.textContent = "Criar conta";
  }
});
/* ===== FIM: ENVIO DO FORMULÁRIO ===== */

/* FIM DO ARQUIVO: app/telas/cadastro.js */