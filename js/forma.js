import{el,rel,nbr}from"./util.js";
import{P,ritmo5}from"./dados.js";
import{analisar,alvoTxt}from"./leitura.js";
import{nomePasso}from"./workout.js";

/* ---------- desenho do treino ---------- */
function medir(r,p){const r5=ritmo5(p),out=[];
  const add=(s,tipo)=>{const pc=s.alvo?.t==="pace"?(s.alvo.a+s.alvo.b)/2:s.alvo?.t==="zona"?r5*[1.4,1.27,1.14,1.05,.97][s.alvo.z-1]:s.rec?r5*1.5:tipo?r5*1.3:r5*1.1;
    const q=pc/r5,d=s.dur,t=d.t==="tempo"?d.v:d.t==="km"?d.v*pc:d.t==="m"?d.v/1000*pc:300,km=d.t==="km"?d.v:d.t==="m"?d.v/1000:t/pc;
    out.push({t,km,n:s.rec?0:q>1.2?1:q>1.1?2:q>1.02?3:q>.98?4:5})};
  if(r.aq)add(r.aq,1);r.blocos.forEach(b=>{for(let i=0;i<b.vezes;i++)b.passos.forEach(s=>add(s))});if(r.des)add(r.des,1);return out}
function forma(r,p){const m=medir(r,p),tot=m.reduce((s,x)=>s+x.t,0),ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
  svg.setAttribute("viewBox","0 0 1000 60");svg.setAttribute("preserveAspectRatio","none");svg.setAttribute("class","forma");svg.setAttribute("aria-hidden","true");let x=0;
  for(const s of m){const w=s.t/tot*1000,h=[12,24,33,42,51,60][s.n],e=document.createElementNS(ns,"rect");e.setAttribute("x",x);e.setAttribute("y",60-h);e.setAttribute("width",Math.max(1,w-3));e.setAttribute("height",h);e.style.fill=`var(--i${s.n})`;svg.append(e);x+=w}return svg}
const resumo=(r,p)=>{const m=medir(r,p);return`cerca de ${nbr(Math.round(m.reduce((s,x)=>s+x.km,0)*10)/10)} km, ${Math.round(m.reduce((s,x)=>s+x.t,0)/60)} min`};
const durTxt=d=>d.t==="livre"?"livre":d.t==="tempo"?rel(d.v):`${nbr(d.v)} ${d.t}`;
function previa(txt,comKmh=false){const a=analisar(txt),b=el("div",{className:"previa"});if(a.erro){b.append(el("span",{className:txt.trim()?"err":"nota"},txt.trim()?a.erro:"A prévia aparece aqui enquanto você escreve."));return b}
  const li=(n,s,c)=>el("li",{className:c||""},el("span",{},`${n} ${durTxt(s.dur)}`),el("span",{},alvoTxt(s.alvo))),ol=el("ol");
  if(a.ok.aq)ol.append(li(nomePasso(a.ok.aq,"aq",comKmh)||"Aquecimento",a.ok.aq));
  a.ok.blocos.forEach(k=>{if(k.vezes>1)ol.append(el("li",{},el("strong",{},`Repetir ${k.vezes} vezes`)));k.passos.forEach(s=>ol.append(li(nomePasso(s,"",comKmh)||(s.rec?"Recuperação":"Corrida"),s,k.vezes>1?"in":"")))});
  if(a.ok.des)ol.append(li(nomePasso(a.ok.des,"des",comKmh)||"Desaquecimento",a.ok.des));
  b.append(el("strong",{},resumo(a.ok,P())),forma(a.ok,P()),ol);return b}

export{forma,resumo,previa};
