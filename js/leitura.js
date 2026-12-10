import{norm,rel}from"./util.js";
import{P,seg,ritmo5,margemSeg}from"./dados.js";

/* ---------- leitura do texto ---------- */
function lerAlvo(t,p){ // pace, % do pace de 5 km, zona ou bpm
  t=norm(t).replace(/[–—]/g,"-").replace(/^@\s*/,"");if(!t)return null;let m;
  const faixa=(a,b)=>{let lo=Math.min(a,b),hi=Math.max(a,b);if(lo<120||hi>1200)throw Error(`Pace fora do normal: ${t}`);
    if(lo===hi){const k=margemSeg(p,lo);lo-=k;hi+=k}return{t:"pace",a:lo,b:hi}};
  if(m=/^(?:zona|z)\s*([1-5])$/.exec(t))return{t:"zona",z:+m[1]};
  if(m=/^(\d{2,3})\s*-\s*(\d{2,3})\s*bpm$/.exec(t))return{t:"bpm",a:Math.min(m[1],m[2]),b:Math.max(m[1],m[2])};
  if(m=/^(\d+(?:[.,]\d+)?)\s*%?(?:\s*-\s*(\d+(?:[.,]\d+)?)\s*)?%$/.exec(t)){const f=x=>Math.round(ritmo5(p)*x.replace(",",".")/100/5)*5;return faixa(f(m[1]),f(m[2]||m[1]))}
  if(m=/^(\d{1,2}:\d\d)(?:\s*-\s*(\d{1,2}:\d\d))?\s*(?:\/\s*km)?$/.exec(t))return faixa(seg(m[1]),seg(m[2]||m[1]));
  throw Error(`Não entendi o alvo "${t}". Use 5:50/km, 5:40-6:00/km, Z2 ou 120-150bpm`)}
function alvoTag(g,p){if(g.tipo!=="freq")return lerAlvo(g.alvo,p);
  const a=lerAlvo(g.fc,p);if(a&&a.t==="pace")throw Error("Use uma faixa como 120-150");if(a&&a.t==="bpm"&&(a.a<40||a.b>230||a.a===a.b))throw Error("Use uma faixa entre 40 e 230 bpm");return a}
const alvoTxt=a=>!a?"sem alvo":a.t==="pace"?(a.a===a.b?rel(a.a):`${rel(a.a)}–${rel(a.b)}`)+"/km":a.t==="zona"?`zona ${a.z}`:`${a.a}–${a.b} bpm`;
const acharTag=(t,p)=>p.tags.find(g=>g.nome.split("/").some(n=>norm(n)&&norm(n)===t));
function lerDur(s){let m;
  if(m=/^(livre|open)\b\s*/.exec(s))return[{t:"livre"},s.slice(m[0].length)];
  if(m=/^(\d+):(\d\d)(?::(\d\d))?(?!\s*[-\/\d])\s*/.exec(s))return[{t:"tempo",v:seg(m[0].trim())},s.slice(m[0].length)];
  if(m=/^(\d+)\s*(?:min|')\s*(\d+)\s*(?:seg|sec|s|")?(?![a-z\d])\s*/.exec(s))return[{t:"tempo",v:m[1]*60+ +m[2]},s.slice(m[0].length)];
  if(m=/^(\d+(?:\.\d+)?)\s*(km|minutos?|min|segundos?|seg|sec|s|metros?|m|h|'|")(?![a-z\d])\s*/.exec(s)){const n=+m[1],u=m[2];
    const g=u==="km"?{t:"km",v:n}:/^(m|metros?)$/.test(u)?{t:"m",v:n}:{t:"tempo",v:u==="h"?n*3600:/^(min|')/.test(u)?n*60:n};
    if(!(g.v>0))throw Error("A duração precisa ser maior que zero");return[g,s.slice(m[0].length)]}
  return null}
const REC=/^(trote|float|rec|recuperacao|descanso|caminhada|caminhando)$/;
function lerPasso(s,p){const orig=s;s=s.trim().replace(/^\(|\)$/g,"").trim();let rec=false,m;
  if(!lerDur(s)){if(m=/^(run|corrida|correr|reteste|prova|longao|tiro)[:\s]+/.exec(s))s=s.slice(m[0].length);
    else if(m=/^(\S+)\s+/.exec(s)){if(REC.test(m[1])){rec=true;s=s.slice(m[0].length)}else if(acharTag(m[1],p))s=s.slice(m[0].length)+" "+m[1]}}
  const d=lerDur(s);if(!d)throw Error(`Falta a duração em "${orig.trim()}". Exemplos: 5km, 400m, 3 min, 1:30`);
  let[tag,...at]=d[1].split("@");tag=tag.trim().replace(/^(de|em|a)\s+/,"");let alvo=null,nomeado=false,nome="";
  if(tag){const g=acharTag(tag,p);
    if(g){alvo=alvoTag(g,p);rec=rec||!!g.rec;nomeado=true;nome=g.nome.split("/")[0].trim().slice(0,40)}
    else if(REC.test(tag))rec=true;
    else{try{alvo=lerAlvo(tag,p)}catch(e){throw Error(`Não conheço o ritmo "${tag}". Crie uma etiqueta com esse nome ou use @ 5:50/km`)}}}
  if(at.length)alvo=lerAlvo(at.join("@"),p);
  return{dur:d[0],alvo,rec,nomeado,nome}}
function lerTreino(txt,p){const r={aq:null,blocos:[],des:null};
  const ls=String(txt).split("\n").map(l=>l.replace(/#.*/,"")).join("\n").split(/[\n;|]/).map(l=>l.trim()).filter(Boolean);
  ls.forEach((bruta,i)=>{let l=norm(bruta).replace(/[’′‘]/g,"'").replace(/[”″“]/g,'"').replace(/''/g,'"').replace(/(\d),(\d)/g,"$1.$2"),m;
    if(m=/^(aquecimento|aquecer|warm ?up)[:\s]+(.+)/.exec(l)){if(i)throw Error("O aquecimento precisa ser a primeira linha");r.aq=lerPasso(m[2],p);return}
    if(m=/^(desaquecimento|desaquecer|cool ?down)[:\s]+(.+)/.exec(l)){if(i!==ls.length-1)throw Error("O desaquecimento precisa ser a última linha");r.des=lerPasso(m[2],p);return}
    let vezes=1;if(m=/^(\d+)\s*[x×]\s*(.+)/.exec(l)){vezes=+m[1];l=m[2].replace(/^\((.*)\)$/,"$1");if(vezes<1||vezes>99)throw Error("Use de 1 a 99 repetições")}
    const ps=l.split(/[,+]/).filter(x=>x.trim()).map(x=>lerPasso(x,p));
    if(m)ps.forEach((s,k)=>{if(k&&!s.alvo&&!s.nomeado)s.rec=true});
    if(m)r.blocos.push({vezes,passos:ps});else ps.forEach(s=>r.blocos.push({vezes:1,passos:[s]}))});
  if(!r.blocos.length)throw Error("Escreva pelo menos uma corrida ou repetição");return r}
function analisar(t,p=P()){try{return{ok:lerTreino(t,p)}}catch(e){return{erro:e.message}}}

export{lerAlvo,alvoTag,alvoTxt,acharTag,lerDur,lerPasso,lerTreino,analisar};
