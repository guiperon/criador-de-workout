// Testes da divisão do texto em comentários e etiquetas (js/realce.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { marcar } from "../js/realce.js";
import { perfilNovo } from "../js/dados.js";
import { ETIQUETAS_ANTIGAS } from "./etiquetas.mjs";

const tags = ETIQUETAS_ANTIGAS(); // Leve / easy, Moderado, Limiar, R10 / ritmo de 10 km, Forte, Intervalado, Rápido, Trote / float
const so = (texto, tipo) => marcar(texto, tags).filter(([t]) => t === tipo).map(([, s]) => s);

test("o texto volta inteiro, na mesma ordem", () => {
  const t = "Aquecimento 1,5km Leve\n6 x 1 min Intervalado, 2 min Trote # recuperação\n\n# só comentário";
  assert.equal(marcar(t, tags).map(([, s]) => s).join(""), t);
});

test("comentário vai do # até o fim da linha", () => {
  assert.deepEqual(so("Corrida 5km Leve # devagar; ok\n# outra linha", "comentario"), ["# devagar; ok", "# outra linha"]);
});

test("etiquetas, com e sem acento ou maiúscula, e os dois nomes de uma etiqueta", () => {
  assert.deepEqual(so("4 x 400m RAPIDO, 200m trote\nCorrida 3km easy\n2 x 1km rápido, 1 min Float", "etiqueta"),
    ["RAPIDO", "trote", "easy", "rápido", "Float"]);
});

test("etiqueta com várias palavras ganha da mais curta", () => {
  assert.deepEqual(so("Corrida 3km ritmo de 10 km", "etiqueta"), ["ritmo de 10 km"]);
});

test("só palavra inteira: 'Levemente' e 'Trotes' não são etiquetas", () => {
  assert.deepEqual(so("Corrida 5km Levemente, Trotes", "etiqueta"), []);
});

test("etiqueta dentro de comentário fica como comentário", () => {
  assert.deepEqual(so("# Leve e Forte", "etiqueta"), []);
});

test("pace em destaque: @ com mm:ss, faixa, /km e %", () => {
  const t = "Aquecimento 1,5km @ 6:30/km\n5 x 1km @ 5:00-5:15/km, 2 min Trote\nCorrida 2km @5:30\nCorrida 3km @ 90%\nCorrida 1km @ 95-100%\nCorrida 2km 4:50/km";
  assert.deepEqual(so(t, "alvo"), ["@ 6:30/km", "@ 5:00-5:15/km", "@5:30", "@ 90%", "@ 95-100%", "4:50/km"]);
});

test("alvos de frequência cardíaca também: zona e faixa de bpm", () => {
  const t = "Corrida 30 min @ Z2\n3 x 5 min @ zona 4, 2 min Trote\n4 x 3 min @ 150-165bpm, 2 min Trote\nCorrida 10 min @120 - 140 BPM";
  assert.deepEqual(so(t, "alvo"), ["@ Z2", "@ zona 4", "@ 150-165bpm", "@120 - 140 BPM"]);
});

test("durações, palavras parecidas e comentários não são alvo", () => {
  const t = "Corrida 1:30:00 Leve\nCorrida 1:30 Leve # @ 5:00/km @ Z2\nCorrida 5km @ Z9\nCorrida 5km @ Zonas";
  assert.deepEqual(so(t, "alvo"), []);
});

test("durações em distância e tempo", () => {
  const t = "Aquecimento 1,5km Leve\n6 x 400m Rápido, 200m Trote\n6x1km Forte, 90 seg Trote\nCorrida 3 min Leve\nCorrida 1:30 Leve\nCorrida 1:30:00 Leve\n4 x 1 min 30 seg Forte, 8' Trote\nCorrida 2h Leve\nlivre";
  assert.deepEqual(so(t, "duracao"), ["1,5km", "400m", "200m", "1km", "90 seg", "3 min", "1:30", "1:30:00", "1 min 30 seg", "8'", "2h", "livre"]);
});

test("número de repetições, alvos, etiquetas e comentários não são duração", () => {
  const t = "6 x 1 min Forte # 3 min\nCorrida 5km @ 5:30/km\nCorrida 3km ritmo de 10 km\nCorrida 2km Levemente";
  assert.deepEqual(so(t, "duracao"), ["1 min", "5km", "3km", "2km"]);
  assert.deepEqual(so(t, "alvo"), ["@ 5:30/km"]);
  assert.deepEqual(so(t, "etiqueta"), ["Forte", "ritmo de 10 km"]);
});

test("marcadores progressivos do perfil novo: P1 a P7 e Teste são etiquetas, não durações", () => {
  const novas = perfilNovo("T").tags;
  const t = "Aquecimento 2km P1\n6 x 1 min P6, 2 min Trote\nCorrida 5km Teste";
  assert.deepEqual(marcar(t, novas).filter(([k]) => k === "etiqueta").map(([, s]) => s), ["P1", "P6", "Trote", "Teste"]);
  assert.deepEqual(marcar(t, novas).filter(([k]) => k === "duracao").map(([, s]) => s), ["2km", "1 min", "2 min", "5km"]);
});
