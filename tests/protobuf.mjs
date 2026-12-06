// Decodificador protobuf mínimo, só para os testes: transforma os bytes num
// mapa { campo: [valores] }. Mensagens aninhadas ficam como Uint8Array e são
// abertas com dec() de novo, porque o formato não diz o que é mensagem e o que é string.
export function dec(b) {
  const out = {};
  let i = 0;
  const varint = () => {
    let n = 0, mul = 1, x;
    do { x = b[i++]; if (x === undefined) throw Error("varint truncado"); n += (x & 127) * mul; mul *= 128 } while (x & 128);
    return n;
  };
  while (i < b.length) {
    const chave = varint(), campo = Math.floor(chave / 8), tipo = chave & 7;
    let v;
    if (tipo === 0) v = varint();
    else if (tipo === 1) { v = new DataView(b.buffer, b.byteOffset + i, 8).getFloat64(0, true); i += 8 }
    else if (tipo === 2) { const n = varint(); v = b.subarray(i, i + n); i += n; if (i > b.length) throw Error("tamanho além do fim") }
    else throw Error(`tipo de fio ${tipo} não esperado no campo ${campo}`);
    (out[campo] ??= []).push(v);
  }
  return out;
}

// Atalhos: um(m, 5) pega o único valor do campo 5; msg(m, 5) decodifica a submensagem.
export const um = (m, f) => {
  if (!m[f]) return undefined;
  if (m[f].length !== 1) throw Error(`campo ${f} repetido`);
  return m[f][0];
};
export const msg = (m, f) => { const v = um(m, f); return v === undefined ? undefined : dec(v) };
export const txt = (m, f) => new TextDecoder().decode(um(m, f));
