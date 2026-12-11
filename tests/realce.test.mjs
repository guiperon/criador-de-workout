// Testes da divisão do texto em comentários e etiquetas (js/realce.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { marcar } from "../js/realce.js";
import { perfilNovo } from "../js/dados.js";

const tags = perfilNovo("T").tags; // Leve / easy, Moderado, Limiar, R10 / ritmo de 10 km, Forte, Intervalado, Rápido, Trote / float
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
