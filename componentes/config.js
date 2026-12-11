/* ============================================================
   ARQUIVO: app/componentes/config.js
   PROJETO: Tanocaixa App
   FUNÇÃO: Endereço e chaves PÚBLICAS do projeto (Supabase e push).
   ATENÇÃO: aqui só pode entrar a chave "publishable" (sb_publishable_...).
            NUNCA coloque a chave "secret" ou "service_role" neste arquivo
            nem em qualquer arquivo do GitHub.
============================================================ */

/* ===== INÍCIO: CONFIGURAÇÃO DO SUPABASE ===== */
window.TANOCAIXA_CONFIG = {
  url: "https://rswoiluugulfklnrdukx.supabase.co",
  chave: "sb_publishable_mVBc-3pelvQaKGRVKkVo4A_Uta5GHe6",
  /* Chave PÚBLICA do push (avisos no celular). A chave privada fica só no Supabase. */
  vapidPublica: "BGrzbjJHWkxp79WNDSjhmAK3rnX2GTpK6HXeLhPn09If_m81j-kYKB99aOzOll7_LFFgAnHO9F5-_KhbBQeMVXw"
};
/* ===== FIM: CONFIGURAÇÃO DO SUPABASE ===== */

/* FIM DO ARQUIVO: app/componentes/config.js */