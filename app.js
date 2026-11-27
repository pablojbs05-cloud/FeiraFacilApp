"use strict";

let user,
  txs = [],
  goal = 0,
  kind = null,
  chS,
  chA;
const today = new Date(),
  tKey = dayKey(today),
  year = today.getFullYear();
const $ = (id) => document.getElementById(id);
const num = (s) => {
  const value = String(s ?? "")
    .trim()
    .replace(/\s/g, "")
    .replace(/R\$/gi, "");
  if (!value) return NaN;
  // Accept Brazilian formats (1.234,56) and simple decimal formats (1234.56).
  const normalized = value.includes(",")
    ? value.replace(/\./g, "").replace(",", ".")
    : value;
  return Number(normalized);
};
const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

(async function init() {
  try {
    const { data, error } = await db.auth.getUser();
    if (error || !data?.user) {
      location.href = "auth.html";
      return;
    }
    user = data.user;
    $("hoje").textContent = today.toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    await load();
  } catch (err) {
    showError("Não foi possível iniciar o painel. Verifique sua conexão.");
    console.error(err);
  }
})();

async function load() {
  try {
    const since = new Date(year, 0, 1);
    since.setDate(since.getDate() - 7);
    const { data, error } = await db
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .gte("occurred_at", since.toISOString())
      .order("occurred_at", { ascending: false })
      .limit(5000);
    if (error) throw error;
    txs = data || [];
    const g = await db
      .from("daily_goals")
      .select("amount")
      .eq("user_id", user.id)
      .eq("goal_date", tKey)
      .maybeSingle();
    if (g.error) throw g.error;
    goal = Number(g.data?.amount || 0);
    render();
  } catch (err) {
    showError(
      "Erro ao carregar os dados. Verifique a conexão e as permissões do banco.",
    );
    console.error(err);
  }
}

function showError(message) {
  alert(message);
}
function totals(list) {
  let r = 0,
    d = 0;
  list.forEach((t) =>
    t.kind === "receita" ? (r += Number(t.amount)) : (d += Number(t.amount)),
  );
  return { r, d, s: r - d };
}

function render() {
  const hj = txs.filter((t) => dayKey(new Date(t.occurred_at)) === tKey),
    t = totals(hj);
  $("saldo").textContent = brl(t.s);
  $("rec").textContent = brl(t.r);
  $("des").textContent = brl(t.d);
  const p = goal > 0 ? Math.min(100, Math.round((t.r / goal) * 100)) : 0;
  $("meta").textContent = goal > 0 ? brl(goal) : "Definir meta";
  $("prog").style.width = p + "%";
  $("falta").textContent =
    goal > 0
      ? `${p}% — faltam ${brl(Math.max(0, goal - t.r))}`
      : "Toque para definir";
  const lista = $("lista");
  lista.replaceChildren();
  if (!hj.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.style.cssText = "text-align:center;padding:30px";
    empty.textContent = "Nenhum lançamento hoje. Use os botões abaixo.";
    lista.append(empty);
  }
  hj.forEach((x) => {
    const inc = x.kind === "receita",
      li = document.createElement("li");
    li.innerHTML = `<b class="${inc ? "ti" : "te"}">${inc ? "+" : "−"}</b><div class="d"><div></div><div class="muted"></div></div><b class="${inc ? "ti" : "te"}">${inc ? "+" : "−"}${brl(x.amount)}</b><button class="btn ghost" title="Apagar" type="button">🗑</button>`;
    li.querySelector(".d div").textContent =
      x.description || (inc ? "Venda" : "Despesa");
    li.querySelector(".d .muted").textContent =
      new Date(x.occurred_at).toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      }) +
      " · " +
      (x.payment_method || "não informado") +
      (x.category ? " · " + x.category : "");
    li.querySelector("button").onclick = async () => {
      if (!confirm("Apagar lançamento?")) return;
      const { error } = await db
        .from("transactions")
        .delete()
        .eq("id", x.id)
        .eq("user_id", user.id);
      if (error) {
        showError("Não foi possível apagar o lançamento.");
        console.error(error);
      } else await load();
    };
    lista.append(li);
  });
  const dias = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    dias.push({
      k: dayKey(d),
      l: d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", ""),
      r: 0,
      d: 0,
    });
  }
  txs.forEach((x) => {
    const d = dias.find((z) => z.k === dayKey(new Date(x.occurred_at)));
    if (d)
      x.kind === "receita"
        ? (d.r += Number(x.amount))
        : (d.d += Number(x.amount));
  });
  const sr = dias.reduce((a, d) => a + d.r, 0),
    sd = dias.reduce((a, d) => a + d.d, 0);
  $("semRes").textContent = "";
  $("semRes").append(
    "Entradas ",
    makeBold(brl(sr), "ti"),
    " · Saídas ",
    makeBold(brl(sd), "te"),
    " · Caixa ",
    makeBold(brl(sr - sd)),
  );
  chS?.destroy();
  chS = new Chart($("cSem"), {
    type: "bar",
    data: {
      labels: dias.map((d) => d.l),
      datasets: [
        {
          label: "Receita",
          data: dias.map((d) => d.r),
          backgroundColor: "#2e8b57",
        },
        {
          label: "Despesa",
          data: dias.map((d) => d.d),
          backgroundColor: "#c8463d",
        },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false },
  });
  const M = [
      "Jan",
      "Fev",
      "Mar",
      "Abr",
      "Mai",
      "Jun",
      "Jul",
      "Ago",
      "Set",
      "Out",
      "Nov",
      "Dez",
    ],
    v = Array(12).fill(0);
  txs.forEach((x) => {
    const d = new Date(x.occurred_at);
    if (x.kind === "receita" && d.getFullYear() === year)
      v[d.getMonth()] += Number(x.amount);
  });
  $("anoRes").textContent =
    `Total vendido em ${year}: ${brl(v.reduce((a, b) => a + b, 0))}`;
  chA?.destroy();
  chA = new Chart($("cAno"), {
    type: "bar",
    data: {
      labels: M,
      datasets: [{ label: "Vendas", data: v, backgroundColor: "#1f5c3a" }],
    },
    options: { responsive: true, maintainAspectRatio: false },
  });
}
function makeBold(value, className = "") {
  const el = document.createElement("b");
  if (className) el.className = className;
  el.textContent = value;
  return el;
}

document.querySelectorAll(".tabs button").forEach(
  (b) =>
    (b.onclick = () => {
      document
        .querySelectorAll(".tabs button")
        .forEach((x) => x.classList.toggle("on", x === b));
      document
        .querySelectorAll(".tab")
        .forEach((t) => (t.hidden = t.id !== b.dataset.t));
      requestAnimationFrame(() => {
        chS?.resize();
        chA?.resize();
      });
    }),
);

function openTx(k) {
  kind = k;
  const inc = k === "receita";
  $("fTx").reset();
  $("vWhen").value = nowLocal();
  $("dTit").textContent = inc ? "Nova receita" : "Nova despesa";
  $("lDesc").textContent = inc ? "O que vendeu" : "Descrição";
  $("lCat").textContent = inc ? "Categoria (opcional)" : "Motivo do custo";
  $("vDesc").placeholder = inc
    ? "Ex.: 2kg de tomate"
    : "Ex.: Caixas de papelão";
  $("vCat").placeholder = inc
    ? "Ex.: Hortaliças"
    : "Ex.: Transporte, mercadoria";
  $("sTx").className = "btn full " + (inc ? "inc" : "exp");
  $("dTx").showModal();
  $("vAmt").focus();
}
$("bR").onclick = () => openTx("receita");
$("bD").onclick = () => openTx("despesa");
$("fTx").onsubmit = async (e) => {
  e.preventDefault();
  const v = num($("vAmt").value);
  const dateValue = $("vWhen").value;
  if (!(v > 0) || !Number.isFinite(v))
    return showError("Informe um valor válido, maior que zero.");
  if (!dateValue || Number.isNaN(new Date(dateValue).getTime()))
    return showError("Informe uma data e hora válidas.");
  const { error } = await db
    .from("transactions")
    .insert({
      user_id: user.id,
      kind,
      amount: v,
      description: $("vDesc").value.trim(),
      payment_method: $("vPay").value,
      category: $("vCat").value.trim(),
      occurred_at: new Date(dateValue).toISOString(),
    });
  if (error) {
    showError("Não foi possível salvar. Confira o banco e tente novamente.");
    console.error(error);
    return;
  }
  $("dTx").close();
  await load();
};
$("metaCard").onclick = () => {
  $("vMeta").value = goal || "";
  $("dMeta").showModal();
};
$("fMeta").onsubmit = async (e) => {
  e.preventDefault();
  const a = num($("vMeta").value);
  if (!(a >= 0) || !Number.isFinite(a))
    return showError("Informe uma meta válida (zero ou maior).");
  const { error } = await db
    .from("daily_goals")
    .upsert(
      { user_id: user.id, goal_date: tKey, amount: a },
      { onConflict: "user_id,goal_date" },
    );
  if (error) {
    showError(
      "Não foi possível salvar a meta. Confira a tabela e tente novamente.",
    );
    console.error(error);
    return;
  }
  $("dMeta").close();
  await load();
};
$("out").onclick = async () => {
  const { error } = await db.auth.signOut();
  if (error) showError("Erro ao sair da conta.");
  else location.href = "auth.html";
};
