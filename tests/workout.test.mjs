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

const UUID = "abcdef01-2345-4678-89ab-cdef01234567";
function perfil(extra = {}) {
  const p = Object.assign(perfilNovo("Teste"), extra);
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
