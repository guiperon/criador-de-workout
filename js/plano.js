/* ---------- plano de 10 km ---------- */
// 20 semanas, de 08/12/2026 a 25/04/2027: leve na terça, qualidade na quinta, longão no domingo.
// Os treinos usam os marcadores progressivos padrão (P1 a P7, Teste e Trote; veja perfilNovo em dados.js).
function plano10(){
  const q=(n,s)=>[n,`Aquecimento 1,5km P1\n${s}\nDesaquecimento 1km P1`,"Qualidade"];
  const lv=k=>["Leve",`Corrida ${k}km P1`,"Leve"];
  const rt=["Reteste 5 km","Aquecimento 2km P1\nCorrida 5km Teste\nDesaquecimento 10 min P1","Reteste"];
  // [km do treino leve, treino de quinta, km do longão (0 = prova)]
  const W=[
    [5,q("6×1' forte","6 x 1 min P6, 2 min Trote"),6],
    [5,q("8×1' forte","8 x 1 min P6, 2 min Trote"),7],
    [6,q("3×5' moderado","3 x 5 min P2, 2 min Trote"),8],
    [5,lv(5),6],
    [6,q("6×400 m rápido","6 x 400m P7, 200m Trote"),9],
    [6,q("3×8' limiar","3 x 8 min P3, 2 min Trote"),10],
    [6,q("5×3' intervalado","5 x 3 min P6, 2 min Trote"),10],
    [6,rt,9],
    [5,lv(5),7],
    [7,q("5×1 km forte","5 x 1km P5, 2 min Trote"),11],
    [7,q("2×12' limiar","2 x 12 min P3, 3 min Trote"),12],
    [7,q("8×400 m rápido","8 x 400m P7, 200m Trote"),12],
    [7,q("3×2 km ritmo de 10 km","3 x 2km P4, 3 min Trote"),13],
    [7,rt,10],
    [7,q("6×1 km forte","6 x 1km P5, 2 min Trote"),13],
    [8,q("2×3 km ritmo de 10 km","2 x 3km P4, 3 min Trote"),14],
    [6,lv(6),10],
    [7,rt,12],
    [6,q("5×1 km ritmo de 10 km","5 x 1km P4, 2 min Trote"),9],
    [5,["Leve + 4 soltos","Corrida 3km P1\n4 x 20 seg P7, 1 min Trote\nCorrida 0,5km P1","Leve"],0],
  ];
  const out=[];W.forEach(([t,qd,d],i)=>{const add=(dia,[n,x,r])=>out.push({nome:`S${i+1} ${n}`,data:new Date(Date.UTC(2026,11,7+7*i+dia)).toISOString().slice(0,10),texto:x,rot:r});
    add(1,[`Leve ${t} km`,`Corrida ${t}km P1`,"Leve"]);add(3,qd);
    add(6,d?[`Longão ${d} km`,i===15?"Corrida 11km P1\nCorrida 3km P4":`Corrida ${d}km P1`,"Longão"]:["Prova 10 km","Corrida 10km P4","Prova"])});return out}

export{plano10};
