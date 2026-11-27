// Conexão com o banco de dados do FeiraFácil
const SUPABASE_URL =
  "https://c--d8a7b667-43bf-4359-9569-3ac44d8f7c98-prod.lovable.cloud";
const SUPABASE_KEY = "sb_publishable_1lOk890-Q-wIOlsPTOSeeQ_BbZiTAzn";
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  global: {
    fetch: (input, init = {}) => {
      const headers = new Headers(init.headers);
      if (headers.get("Authorization") === "Bearer " + SUPABASE_KEY)
        headers.delete("Authorization");
      headers.set("apikey", SUPABASE_KEY);
      return fetch(input, { ...init, headers });
    },
  },
});
const brl = (n) =>
  Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dayKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
