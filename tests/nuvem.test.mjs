// Testes da sincronização (js/nuvem.js) com um Supabase falso em memória.
// Simula este aparelho e, mexendo direto no "servidor", outro aparelho da mesma conta.
import { test } from "node:test";
import assert from "node:assert/strict";

const armazenado = new Map();
globalThis.localStorage = {
  getItem: k => armazenado.has(k) ? armazenado.get(k) : null,
  setItem: (k, v) => armazenado.set(k, String(v)),
  removeItem: k => armazenado.delete(k),
};
const dados = await import("../js/dados.js");
const nuvem = await import("../js/nuvem.js");

// ---- Supabase falso: tabela passada_dados + auth ----
const tabela = new Map(); // user_id -> { dados, versao }
let sessao = null, aoMudarAuth = null, falharRede = false;
function consulta() {
  const q = { filtros: [], op: "select" };
  const exec = () => {
    if (falharRede) return { data: null, error: { message: "Failed to fetch" } };
    const casa = r => q.filtros.every(([k, v]) => (k === "user_id" ? r.uid : r[k]) === v);
    const linhas = [...tabela].map(([uid, r]) => ({ uid, ...r }));
    if (q.op === "insert") {
      if (q.linha.user_id !== sessao?.user.id) return { error: { code: "42501", message: "RLS" } };
      if (tabela.has(q.linha.user_id)) return { error: { code: "23505", message: "duplicate key" } };
      tabela.set(q.linha.user_id, { dados: structuredClone(q.linha.dados), versao: q.linha.versao });
      return { error: null };
    }
    const minhas = linhas.filter(r => r.uid === sessao?.user.id && casa(r)); // RLS: só a própria linha
    if (q.op === "update") {
      for (const r of minhas) tabela.set(r.uid, { dados: structuredClone(q.valores.dados), versao: q.valores.versao });
      return { data: minhas.map(() => ({ versao: q.valores.versao })), error: null };
    }
    const r = minhas[0];
    return { data: r ? { dados: structuredClone(r.dados), versao: r.versao } : null, error: null };
  };
  const b = {
    select() { return b }, eq(k, v) { q.filtros.push([k, v]); return b },
    insert(linha) { q.op = "insert"; q.linha = linha; return b },
    update(valores) { q.op = "update"; q.valores = valores; return b },
    maybeSingle() { return Promise.resolve(exec()) },
    then(ok, erro) { return Promise.resolve(exec()).then(ok, erro) },
  };
  return b;
}
const cliente = {
  from: () => consulta(),
  auth: {
    onAuthStateChange(cb) { aoMudarAuth = cb },
    async signInWithOtp() { return { error: null } },
    async verifyOtp({ email }) { sessao = { user: { id: "uid-" + email, email } }; aoMudarAuth("SIGNED_IN", sessao); return { error: null } },
    async signOut() { sessao = null; aoMudarAuth("SIGNED_OUT", null); return { error: null } },
  },
};

// ---- utilidades ----
let respostas = [], perguntas = [], trocas = 0;
nuvem.iniciar(cliente, { espera: 0, escolher: async tipo => { perguntas.push(tipo); return respostas.shift() ?? null }, aoTrocar: () => trocas++ });
const pausa = (ms = 5) => new Promise(r => setTimeout(r, ms));
async function estabilizar() { await pausa(); await nuvem.sincronizar(); await pausa(); await nuvem.sincronizar() }
const meta = () => JSON.parse(localStorage.getItem("passada.nuvem") || "{}");
const local = () => JSON.parse(localStorage.getItem("passada.v1"));
const treinos = d => d.perfis[0].treinos.map(t => t.nome);
function novoTreino(nome) { dados.P().treinos.push({ id: nome, nome, data: "", texto: "Corrida 5km Leve", rotulo: "" }); dados.salvar() }
function outroAparelho(uid, muda) { const r = tabela.get(uid); muda(r.dados); r.versao++ }
const A = "uid-a@x.com", B = "uid-b@x.com";

test("antes de entrar, nada vai para a nuvem e os dados ficam na chave de sempre", async () => {
  novoTreino("feito antes do login");
  await pausa();
  assert.equal(tabela.size, 0);
  assert.deepEqual(treinos(local()), ["feito antes do login"]);
  assert.equal(nuvem.estadoNuvem().fase, "saida");
});

test("primeiro login com a nuvem vazia envia os treinos deste aparelho", async () => {
  await cliente.auth.verifyOtp({ email: "a@x.com" });
  await estabilizar();
  assert.equal(nuvem.conta(), "a@x.com");
  assert.deepEqual(treinos(tabela.get(A).dados), ["feito antes do login"]);
  assert.deepEqual(meta(), { dono: A, versao: 1, pendente: false });
  assert.equal(nuvem.estadoNuvem().fase, "ok");
});

test("cada mudança local sobe para a nuvem com versão nova", async () => {
  novoTreino("segundo");
  await estabilizar();
  assert.equal(tabela.get(A).versao, 2);
  assert.deepEqual(treinos(tabela.get(A).dados), ["feito antes do login", "segundo"]);
  assert.equal(meta().pendente, false);
});

test("mudança feita em outro aparelho chega aqui", async () => {
  const antes = trocas;
  outroAparelho(A, d => d.perfis[0].treinos.push({ id: "c", nome: "do celular", texto: "livre", data: "", rotulo: "" }));
  await estabilizar();
  assert.deepEqual(treinos(local()), ["feito antes do login", "segundo", "do celular"]);
  assert.equal(meta().versao, 3);
  assert.equal(trocas, antes + 1, "a tela é redesenhada");
  assert.deepEqual(perguntas, []);
});

test("sem internet a mudança fica pendente e sobe depois", async () => {
  falharRede = true;
  novoTreino("offline");
  await estabilizar();
  assert.equal(meta().pendente, true);
  assert.equal(tabela.get(A).versao, 3);
  falharRede = false;
  await estabilizar();
  assert.equal(meta().pendente, false);
  assert.equal(tabela.get(A).versao, 4);
  assert.ok(treinos(tabela.get(A).dados).includes("offline"));
});

test("conflito: os dois lados mudaram, a pessoa escolhe manter este aparelho", async () => {
  falharRede = true; novoTreino("daqui"); await estabilizar(); falharRede = false;
  outroAparelho(A, d => { d.perfis[0].treinos = [] });
  respostas = ["aparelho"];
  await estabilizar();
  assert.deepEqual(perguntas, ["conflito"]);
  assert.ok(treinos(tabela.get(A).dados).includes("daqui"));
  assert.equal(tabela.get(A).versao, 6);
  assert.equal(meta().versao, 6);
});

test("conflito: escolher a nuvem descarta a mudança local", async () => {
  perguntas = [];
  falharRede = true; novoTreino("vai sumir"); await estabilizar(); falharRede = false;
  outroAparelho(A, d => { d.perfis[0].treinos = [] });
  respostas = ["nuvem"];
  await estabilizar();
  assert.deepEqual(perguntas, ["conflito"]);
  assert.deepEqual(treinos(local()), []);
  assert.deepEqual(meta(), { dono: A, versao: 7, pendente: false });
});

test("conflito: fechar sem escolher não muda nada e pergunta de novo depois", async () => {
  perguntas = [];
  falharRede = true; novoTreino("em espera"); await estabilizar(); falharRede = false;
  outroAparelho(A, d => { d.perfis[0].nome = "outro nome" });
  respostas = [null];
  await estabilizar();
  assert.equal(perguntas[0], "conflito");
  assert.deepEqual(treinos(local()), ["em espera"]);
  assert.equal(tabela.get(A).dados.perfis[0].nome, "outro nome");
  assert.equal(meta().pendente, true);
  assert.equal(nuvem.estadoNuvem().fase, "pendente");
  respostas = ["aparelho", "aparelho"];
  await estabilizar();
  assert.deepEqual(treinos(tabela.get(A).dados), ["em espera"]);
  assert.equal(meta().pendente, false);
});

test("sair apaga os dados deste aparelho, que continuam na nuvem", async () => {
  const r = await nuvem.sair();
  assert.equal(r, "ok");
  assert.equal(nuvem.conta(), null);
  assert.deepEqual(treinos(local()), []);
  assert.deepEqual(meta(), {});
  assert.deepEqual(treinos(tabela.get(A).dados), ["em espera"]);
});

test("outra pessoa entra no mesmo aparelho e começa do zero, sem ver os dados de A", async () => {
  perguntas = [];
  await cliente.auth.verifyOtp({ email: "b@x.com" });
  await estabilizar();
  assert.deepEqual(treinos(local()), []);
  assert.ok(tabela.has(B));
  assert.equal(meta().dono, B);
  assert.deepEqual(perguntas, []);
  await nuvem.sair();
});

test("entrar de novo traz os dados da nuvem", async () => {
  await cliente.auth.verifyOtp({ email: "a@x.com" });
  await estabilizar();
  assert.deepEqual(treinos(local()), ["em espera"]);
  assert.equal(meta().dono, A);
  await nuvem.sair();
});

test("login num aparelho com treinos próprios e a conta já com outros: pergunta qual manter", async () => {
  perguntas = [];
  novoTreino("deste aparelho");
  respostas = ["nuvem"];
  await cliente.auth.verifyOtp({ email: "a@x.com" });
  await estabilizar();
  assert.deepEqual(perguntas, ["primeiro"]);
  assert.deepEqual(treinos(local()), ["em espera"]);
});

test("sair com mudança que não chegou à nuvem pede confirmação", async () => {
  falharRede = true;
  novoTreino("não enviado");
  await estabilizar();
  assert.equal(await nuvem.sair(), "pendente");
  assert.equal(nuvem.conta(), "a@x.com");
  falharRede = false;
  assert.equal(await nuvem.sair(), "ok", "com a rede de volta, envia e sai");
  assert.ok(treinos(tabela.get(A).dados).includes("não enviado"));
});

test("dados inválidos na nuvem não substituem os do aparelho", async () => {
  await cliente.auth.verifyOtp({ email: "a@x.com" });
  await estabilizar();
  const antes = local();
  tabela.get(A).dados = { lixo: true }; tabela.get(A).versao++;
  await estabilizar();
  assert.deepEqual(local(), antes);
  assert.equal(nuvem.estadoNuvem().fase, "erro");
});
