// Testes do codificador .workout. Rode com: node --test tests/
//
// O formato foi conferido contra arquivos gerados pelo WorkoutPlan.dataRepresentation
// do WorkoutKit (amostras do projeto github.com/bibixx/workoutkit, samples/from-swift-cli)
// e contra a descrição dos alertas em artifacts/alerts-wire-format.md do mesmo projeto.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dec, um, msg, txt } from "./protobuf.mjs";
import { lerTreino } from "../js/leitura.js";
import { codificar } from "../js/workout.js";
import { perfilNovo, migrar } from "../js/dados.js";
import { ETIQUETAS_ANTIGAS } from "./etiquetas.mjs";

const UUID = "abcdef01-2345-4678-89ab-cdef01234567";
function perfil(extra = {}) {
  const p = Object.assign(perfilNovo("Teste"), { tags: ETIQUETAS_ANTIGAS() }, extra);
  migrar({ perfis: [p] });
  return p;
}
function gerar(texto, { interna = false, p = perfil(), nome = "Treino" } = {}) {
  const raiz = dec(codificar(nome, lerTreino(texto, p), interna, UUID));
  return { raiz, w: msg(raiz, 11) };
}
// Passos de um bloco: [{ proposito, passo }]
const passos = bloco => bloco[1].map(b => { const m = dec(b); return { proposito: um(m, 1), passo: msg(m, 2) } });
const blocos = w => (w[5] || []).map(dec);

// Enums do formato
const ATIV_CORRIDA = 37, INTERNA = 2, EXTERNA = 3;
const META = { tempo: 1, distancia: 3, livre: 4 };
const UNID = { segundos: 1, metros: 1, km: 2 };
const ALVO = { velMedia: 1, velAtual: 2, fcAtual: 5 };
const FORMA = { valor: 1, faixa: 2, zona: 3 };

// Velocidade = { distância, tempo } -> m/s
function velocidade(v) {
  const d = msg(v, 1), t = msg(v, 2);
  assert.equal(um(d, 1), UNID.metros);
  assert.equal(um(t, 1), UNID.segundos);
  return um(d, 2) / um(t, 2);
}

test("cabeçalho igual ao do WorkoutKit", () => {
  const { raiz, w } = gerar("Corrida 5km Leve");
  assert.equal(txt(raiz, 9), UUID.toUpperCase());
  assert.equal(um(raiz, 1000), 1);
  assert.equal(um(raiz, 1002), 5);
  assert.equal(um(w, 1), ATIV_CORRIDA);
  assert.equal(txt(w, 3), "Treino");
});

test("corrida externa e interna", () => {
  assert.equal(um(gerar("Corrida 5km Leve").w, 2), EXTERNA);
  assert.equal(um(gerar("Corrida 5km Leve", { interna: true }).w, 2), INTERNA);
});

test("metas: distância em km e m, tempo em segundos, livre", () => {
  const { w } = gerar("Corrida 5km\nCorrida 400m\nCorrida 3 min\nlivre");
  const metas = blocos(w).map(b => msg(passos(b)[0].passo, 1));
  assert.deepEqual(metas.map(m => um(m, 1)), [META.distancia, META.distancia, META.tempo, META.livre]);
  assert.deepEqual([um(msg(metas[0], 4), 1), um(msg(metas[0], 4), 2)], [UNID.km, 5]);
  assert.deepEqual([um(msg(metas[1], 4), 1), um(msg(metas[1], 4), 2)], [UNID.metros, 400]);
  assert.deepEqual([um(msg(metas[2], 2), 1), um(msg(metas[2], 2), 2)], [UNID.segundos, 180]);
});

test("aquecimento, repetição com recuperação e desaquecimento", () => {
  const { w } = gerar("Aquecimento 1,5km Leve\n6 x 1 min Intervalado, 2 min Trote\nDesaquecimento 1km Leve");
  assert.ok(w[4] && w[6], "aquecimento no campo 4 e desaquecimento no 6");
  const [b] = blocos(w);
  assert.equal(um(b, 2), 6);
  assert.deepEqual(passos(b).map(x => x.proposito), [1, 2], "trabalho = 1, recuperação = 2");
});

test("pace com margem vira faixa de velocidade (mín = pace mais lento)", () => {
  const { w } = gerar("Corrida 5km @ 5:50/km"); // margem padrão de 10 s/km
  const a = msg(passos(blocos(w)[0])[0].passo, 2);
  assert.equal(um(a, 1), ALVO.velMedia);
  assert.equal(um(a, 2), FORMA.faixa);
  const faixa = msg(msg(a, 4), 2);
  assert.ok(Math.abs(velocidade(msg(faixa, 1)) - 1000 / 360) < 1e-9);
  assert.ok(Math.abs(velocidade(msg(faixa, 2)) - 1000 / 340) < 1e-9);
});

test("pace sem margem vira valor único; dentro de repetição usa velocidade atual", () => {
  const { w } = gerar("4 x 400m @ 4:30/km, 200m Trote", { p: perfil({ margem: 0 }) });
  const a = msg(passos(blocos(w)[0])[0].passo, 2);
  assert.equal(um(a, 1), ALVO.velAtual);
  assert.equal(um(a, 2), FORMA.valor);
  assert.ok(Math.abs(velocidade(msg(msg(a, 4), 1)) - 1000 / 270) < 1e-9);
});

test("alerta de zona de frequência cardíaca", () => {
  for (const [texto, z] of [["Corrida 30 min @ Z2", 2], ["Corrida 30 min @ zona 4", 4]]) {
    const a = msg(passos(blocos(gerar(texto).w)[0])[0].passo, 2);
    assert.equal(um(a, 1), ALVO.fcAtual);
    assert.equal(um(a, 2), FORMA.zona);
    assert.equal(a[4], undefined, "sem alerta de velocidade junto");
    assert.equal(um(msg(msg(a, 7), 1), 1), z);
  }
});

test("alerta de faixa de bpm grava o bpm direto como double", () => {
  const a = msg(passos(blocos(gerar("Corrida 20 min @ 150-120bpm").w)[0])[0].passo, 2);
  assert.equal(um(a, 1), ALVO.fcAtual);
  assert.equal(um(a, 2), FORMA.faixa);
  const faixa = msg(msg(a, 7), 2);
  assert.equal(um(msg(faixa, 1), 1), 120);
  assert.equal(um(msg(faixa, 2), 1), 150);
});

test("etiqueta configurada para frequência usa o alerta de FC", () => {
  const p = perfil({ tags: [{ nome: "Leve", tipo: "freq", alvo: "", fc: "Z2" }] });
  const a = msg(passos(blocos(gerar("Corrida 40 min Leve", { p }).w)[0])[0].passo, 2);
  assert.equal(um(a, 1), ALVO.fcAtual);
  assert.equal(um(msg(msg(a, 7), 1), 1), 2);
});

test("recuperação sem alvo não leva alerta", () => {
  const b = blocos(gerar("6 x 1 min Intervalado, 2 min Trote").w)[0];
  assert.equal(passos(b)[1].passo[2], undefined);
});

test("cada passo leva o nome da etiqueta (campo 3), como no WorkoutKit", () => {
  const { w } = gerar("Aquecimento 1,5km Leve\n6 x 1 min Intervalado, 2 min Trote\nCorrida 3km R10\nCorrida 2km @ 5:00/km\nDesaquecimento 1km Leve");
  const [rep, r10, semEtiqueta] = blocos(w);
  assert.deepEqual(passos(rep).map(x => txt(x.passo, 3)), ["Intervalado", "Trote"], "usa o primeiro nome de \"Trote / float\"");
  assert.equal(txt(passos(r10)[0].passo, 3), "R10");
  assert.equal(passos(semEtiqueta)[0].passo[3], undefined, "alvo escrito à mão: sem nome");
  assert.equal(dec(um(w, 4))[3], undefined, "aquecimento sem nome");
  assert.equal(dec(um(w, 6))[3], undefined, "desaquecimento sem nome");
});

test("nome com acento é gravado em UTF-8", () => {
  const { w } = gerar("4 x 400m Rápido, 200m Trote");
  assert.equal(txt(passos(blocos(w)[0])[0].passo, 3), "Rápido");
});

test("com km/h, os passos com pace levam a velocidade no nome", () => {
  const p = perfil();
  const r = lerTreino("Aquecimento 1,5km @ 7:30/km\n6 x 1 min @ 5:40-6:00/km, 2 min Trote\n3 x 2 min Forte, 1 min Trote\nCorrida 10 min @ Z2\nDesaquecimento 1km Leve", p);
  const w = msg(dec(codificar("T", r, true, UUID, true)), 11);
  const [rep, forte, fc] = blocos(w);
  assert.equal(txt(dec(um(w, 4)), 3), "Aquecimento 7,8–8,2 km/h", "7:30 com margem de 10 s = 7:20–7:40/km");
  assert.deepEqual(passos(rep).map(x => x.passo[3] && txt(x.passo, 3)), ["10,0–10,6 km/h", "Trote"], "sem etiqueta: só a velocidade; recuperação sem alvo: só o nome");
  assert.match(txt(passos(forte)[0].passo, 3), /^Forte \d+,\d–\d+,\d km\/h$/);
  assert.equal(passos(fc)[0].passo[3], undefined, "alerta de FC não tem velocidade");
  assert.match(txt(dec(um(w, 6)), 3), /^Desaquecimento \d+,\d–\d+,\d km\/h$/);
});

test("pace sem margem vira um valor só em km/h", () => {
  const r = lerTreino("Corrida 2km @ 5:00/km", perfil({ margem: 0 }));
  const w = msg(dec(codificar("T", r, true, UUID, true)), 11);
  assert.equal(txt(passos(blocos(w)[0])[0].passo, 3), "12,0 km/h");
});

test("sem km/h, o arquivo fica igual ao de antes", () => {
  const p = perfil(), r = lerTreino("Aquecimento 1,5km Leve\n6 x 1 min Intervalado, 2 min Trote\nDesaquecimento 1km Leve", p);
  assert.deepEqual(codificar("T", r, true, UUID), codificar("T", r, true, UUID, false));
  assert.equal(dec(um(msg(dec(codificar("T", r, true, UUID)), 11), 4))[3], undefined);
});

test("os treinos de exemplo são lidos sem erro com as etiquetas padrão", async () => {
  const { exemplos } = await import("../js/exemplos.js");
  const lista = exemplos();
  assert.ok(lista.length >= 5);
  for (const e of lista) {
    assert.ok(e.texto.includes("#"), `${e.nome} tem comentários`);
    assert.doesNotThrow(() => codificar(e.nome, lerTreino(e.texto, novo()), e.local === "interna"), e.nome);
  }
});

// Perfil novo, com os marcadores progressivos padrão
function novo() { const p = perfilNovo("Novo"); migrar({ perfis: [p] }); return p; }

test("perfil novo traz P1 a P7, Teste e Trote com as faixas de um 5 km em 30:00", () => {
  const p = novo();
  assert.deepEqual(p.tags.map(g => g.nome), ["P1", "P2", "P3", "P4", "P5", "P6", "P7", "Teste", "Trote / float"]);
  const faixa = c => { const r = lerTreino(`Corrida 1km ${c}`, p).blocos[0].passos[0].alvo; return [r.a, r.b] };
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const esperado = { P1: "7:20–8:00", P2: "6:45–6:55", P3: "6:15–6:25", P4: "6:10–6:20", P5: "5:55–6:05", P6: "5:40–6:00", P7: "5:25–5:45" };
  for (const [c, f] of Object.entries(esperado)) assert.equal(faixa(c).map(mmss).join("–"), f, c);
  assert.equal(lerTreino("Corrida 5km Teste", p).blocos[0].passos[0].alvo, null);
  assert.equal(p.tags.find(g => g.nome.startsWith("Trote")).rec, true);
  assert.deepEqual(p.tags.slice(0, 7).map(g => g.fc), ["Z2", "Z3", "Z4", "Z4", "Z5", "Z5", "Z5"]);
});

test("o plano de 10 km é lido sem erro com as etiquetas padrão", async () => {
  const { plano10 } = await import("../js/plano.js");
  const lista = plano10();
  assert.equal(lista.length, 60);
  for (const t of lista) assert.doesNotThrow(() => codificar(t.nome, lerTreino(t.texto, novo())), t.nome);
});

test("comentário pode conter ; e | sem virar passo", () => {
  const r = lerTreino("# aquecer; depois | tiros\nCorrida 5km Leve # fim; ok | sim", perfil());
  assert.equal(r.blocos.length, 1);
});

test("Usar marcadores P1 a P7: perfil antigo vira P1–P7 sem quebrar treinos escritos", async () => {
  const { paraProgressivos } = await import("../js/dados.js");
  const p = perfil({ tags: [...ETIQUETAS_ANTIGAS(), { nome: "Prova", alvo: "5:40/km", rec: false }] });
  p.tags[1].tipo = "freq"; p.tags[1].fc = "Z3"; p.tags[1].alvo = "";
  const antes = JSON.stringify(p.tags);
  assert.ok(paraProgressivos(p, false).length > 0);
  assert.equal(JSON.stringify(p.tags), antes, "sem aplicar não muda nada");
  const m = paraProgressivos(p);
  assert.ok(m.includes("Leve → P1") && m.includes("Rápido → P7") && m.includes("nova etiqueta Teste"));
  assert.deepEqual(p.tags.map(g => g.nome), ["P1 / Leve / easy", "P2 / Moderado", "P3 / Limiar", "P4 / R10 / ritmo de 10 km", "P5 / Forte", "P6 / Intervalado", "P7 / Rápido", "Teste", "Trote / float", "Prova"]);
  assert.equal(p.tags[0].alvo, "122-133%");
  assert.equal(p.tags[1].tipo, "freq"); assert.equal(p.tags[1].fc, "Z3");
  // treinos antigos e novos funcionam
  for (const t of ["Corrida 5km Leve", "6 x 1 min Intervalado, 2 min Trote", "Corrida 5km P1", "Corrida 5km Teste", "Corrida 3km ritmo de 10 km"])
    assert.doesNotThrow(() => lerTreino(t, p), t);
  assert.deepEqual(paraProgressivos(p), [], "rodar de novo não muda nada");
  const n = perfilNovo("N"); assert.deepEqual(paraProgressivos(n), [], "perfil novo já está pronto");
});
