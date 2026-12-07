import{novoId}from"./util.js";

/* ---------- arquivo .workout (protobuf do WorkoutKit) ---------- */
const vi=n=>{const o=[];while(n>127){o.push(n&127|128);n>>>=7}o.push(n);return o};
const num=(f,n)=>[...vi(f<<3),...vi(n)];
const dbl=(f,x)=>{const d=new DataView(new ArrayBuffer(8));d.setFloat64(0,x,true);return[...vi(f<<3|1),...new Uint8Array(d.buffer)]};
const msg=(f,b)=>[...vi(f<<3|2),...vi(b.length),...b];
const str=(f,s)=>msg(f,[...new TextEncoder().encode(s)]);
const qtd=(u,v)=>[...num(1,u),...dbl(2,v)];
const meta=d=>d.t==="livre"?num(1,4):d.t==="tempo"?[...num(1,1),...msg(2,qtd(1,d.v))]:[...num(1,3),...msg(4,qtd(d.t==="km"?2:1,d.v))];
function alerta(a,atual){
  if(a.t==="zona")return[...num(1,5),...num(2,3),...msg(7,msg(1,num(1,a.z)))];
  if(a.t==="bpm")return[...num(1,5),...num(2,2),...msg(7,msg(2,[...msg(1,dbl(1,a.a)),...msg(2,dbl(1,a.b))]))];
  const v=x=>[...msg(1,qtd(1,1000/x)),...msg(2,qtd(1,1))];
  return a.a===a.b?[...num(1,atual?2:1),...num(2,1),...msg(4,msg(1,v(a.a)))]
    :[...num(1,atual?2:1),...num(2,2),...msg(4,msg(2,[...msg(1,v(a.b)),...msg(2,v(a.a))]))]}
// Velocidade do alvo de pace, para ajustar a esteira, com uma casa decimal. Numa faixa a ordem
// se inverte: o pace mais lento (a.b) dá a menor velocidade. 5:40–6:00/km = 10,0–10,6 km/h.
const vel=s=>(3600/s).toFixed(1).replace(".",",");
const kmh=a=>{if(a?.t!=="pace")return"";const lo=vel(a.b),hi=vel(a.a);return(lo===hi?lo:`${lo}–${hi}`)+" km/h"};
// Nome do passo no relógio. Nos blocos, é o nome da etiqueta; aquecimento e desaquecimento ficam
// sem nome (o relógio mostra os rótulos dele), a não ser que a velocidade em km/h seja pedida.
// tipo: "aq", "des" ou "" para os passos dos blocos.
function nomePasso(s,tipo,comKmh){const v=comKmh?kmh(s.alvo):"";
  const base=tipo==="aq"?(v&&"Aquecimento"):tipo==="des"?(v&&"Desaquecimento"):s.nome;
  return[base,v].filter(Boolean).join(" ").slice(0,60)}
// campo 3 do passo = nome mostrado no relógio
const passoPb=(s,atual,nome)=>[...msg(1,meta(s.dur)),...(s.alvo?msg(2,alerta(s.alvo,atual)):[]),...(nome?str(3,nome):[])];
// local: 2 = interna, 3 = externa (HKWorkoutSessionLocationType)
function codificar(nome,r,interna=false,uuid=novoId(),comKmh=false){
  const w=[...num(1,37),...num(2,interna?2:3),...str(3,nome),...(r.aq?msg(4,passoPb(r.aq,false,nomePasso(r.aq,"aq",comKmh))):[]),
    ...r.blocos.flatMap(b=>msg(5,[...b.passos.flatMap(s=>msg(1,[...num(1,s.rec?2:1),...msg(2,passoPb(s,b.vezes>1,nomePasso(s,"",comKmh)))])),...num(2,b.vezes)])),
    ...(r.des?msg(6,passoPb(r.des,false,nomePasso(r.des,"des",comKmh))):[])];
  return new Uint8Array([...str(9,uuid.toUpperCase()),...msg(11,w),...num(1000,1),...num(1002,5)])}

export{codificar,nomePasso};
