import{norm,novoId,nbr}from"./util.js";
import{P,salvar}from"./dados.js";
import{acharTag}from"./leitura.js";

/* ---------- zip: escrever (sem compressão) e ler (xlsx) ---------- */
function crc(b){let c=~0;for(const x of b){c^=x;for(let k=0;k<8;k++)c=c>>>1^(c&1?0xEDB88320:0)}return~c>>>0}
function zipar(arqs){const partes=[],dir=[];let pos=0;
  for(const[nome,b]of arqs){const n=new TextEncoder().encode(nome),c=crc(b);
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,33,true);h.setUint32(14,c,true);h.setUint32(18,b.length,true);h.setUint32(22,b.length,true);h.setUint16(26,n.length,true);
    const d=new DataView(new ArrayBuffer(46));d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint16(14,33,true);d.setUint32(16,c,true);d.setUint32(20,b.length,true);d.setUint32(24,b.length,true);d.setUint16(28,n.length,true);d.setUint32(42,pos,true);
    partes.push(h.buffer,n,b);dir.push(d.buffer,n);pos+=30+n.length+b.length}
  const tam=dir.reduce((s,x)=>s+x.byteLength,0),f=new DataView(new ArrayBuffer(22));f.setUint32(0,0x06054b50,true);f.setUint16(8,arqs.length,true);f.setUint16(10,arqs.length,true);f.setUint32(12,tam,true);f.setUint32(16,pos,true);
  return new Blob([...partes,...dir,f.buffer],{type:"application/zip"})}
async function deszipar(buf){const v=new DataView(buf),out={};let e=buf.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw Error("Este arquivo não é um .xlsx válido");
  let n=v.getUint16(e+10,true),o=v.getUint32(e+16,true);
  while(n--){const met=v.getUint16(o+10,true),cs=v.getUint32(o+20,true),nl=v.getUint16(o+28,true),xl=v.getUint16(o+30,true),cl=v.getUint16(o+32,true),lo=v.getUint32(o+42,true);
    const nome=new TextDecoder().decode(new Uint8Array(buf,o+46,nl));o+=46+nl+xl+cl;
    if(!/^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(nome))continue;
    const ini=lo+30+v.getUint16(lo+26,true)+v.getUint16(lo+28,true),raw=new Blob([new Uint8Array(buf,ini,cs)]);
    out[nome]=met?await new Response(raw.stream().pipeThrough(new DecompressionStream("deflate-raw"))).text():await raw.text()}
  return out}
async function lerXlsx(buf){const z=await deszipar(buf),xml=s=>new DOMParser().parseFromString(s,"text/xml"),tx=e=>[...e.getElementsByTagNameNS("*","t")].map(t=>t.textContent).join("");
  const ss=z["xl/sharedStrings.xml"]?[...xml(z["xl/sharedStrings.xml"]).getElementsByTagNameNS("*","si")].map(tx):[];
  return Object.keys(z).filter(k=>/sheet\d+\.xml$/.test(k)).sort((a,b)=>parseInt(a.match(/\d+/))-parseInt(b.match(/\d+/))).map(k=>[...xml(z[k]).getElementsByTagNameNS("*","row")].map(r=>{const linha=[];
    for(const c of r.getElementsByTagNameNS("*","c")){let i=0;const ref=(c.getAttribute("r")||"").match(/[A-Z]+/);if(ref){for(const ch of ref[0])i=i*26+ch.charCodeAt(0)-64;i--}else i=linha.length;
      const t=c.getAttribute("t"),val=c.getElementsByTagNameNS("*","v")[0]?.textContent??"";linha[i]=t==="s"?ss[+val]??"":t==="inlineStr"?tx(c):val}
    return Array.from(linha,x=>x??"")}))}
function lerCsv(t){t=t.replace(/^﻿/,"");const l1=t.split("\n")[0],d=l1.includes("\t")?"\t":l1.includes(";")?";":",";
  const rows=[[""]];let q=false;for(let i=0;i<t.length;i++){const c=t[i],r=rows[rows.length-1];
    if(q){if(c==='"'){if(t[i+1]==='"'){r[r.length-1]+='"';i++}else q=false}else r[r.length-1]+=c}
    else if(c==='"'&&r[r.length-1]==="")q=true;else if(c===d)r.push("");else if(c==="\n")rows.push([""]);else if(c!=="\r")r[r.length-1]+=c}
  return rows}
function lerData(s){s=String(s??"").trim();let m;
  if(/^\d{5}(\.\d+)?$/.test(s))return new Date(Date.UTC(1899,11,30)+Math.floor(+s)*864e5).toISOString().slice(0,10);
  if(m=/^(\d{4})-(\d\d)-(\d\d)/.exec(s))return m[0];
  if(m=/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/.exec(s)){let y=m[3]?+m[3]:0;if(y&&y<100)y+=2000;
    if(!y){const h=new Date();y=h.getFullYear();if((h-new Date(y,m[2]-1,m[1]))/864e5>180)y++}
    if(+m[2]<1||+m[2]>12||+m[1]<1||+m[1]>31)return"";
    return`${y}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`}return""}
const COL={data:/^(data|date)$/,nome:/^(nome|titulo|name)$/,texto:/^(treino|texto|descricao|passos|workout)$/,rotulo:/^(rotulo|tipo|categoria|label)$/,km:/^(km|distancia.*)$/,local:/^(local|corrida|ambiente)$/};
function tabela(rows,p,aq){let hi=-1,c={};
  for(let i=0;i<Math.min(15,rows.length)&&hi<0;i++){const x={};rows[i].forEach((v,j)=>{for(const k in COL)if(x[k]==null&&COL[k].test(norm(v)))x[k]=j});if(x.texto!=null){hi=i;c=x}}
  if(hi<0)return null;
  // etiqueta leve do perfil: P1 nos perfis novos, Leve nos antigos; senão a primeira que não é de recuperação
  const um=g=>g.nome.split("/")[0].trim(),leve=um(p.tags.find(g=>norm(um(g))==="p1")||p.tags.find(g=>norm(um(g))==="leve")||p.tags.find(g=>!g.rec)||{nome:"Leve"});
  return rows.slice(hi+1).map(r=>{const g=k=>c[k]==null?"":String(r[c[k]]??"").trim();let texto=g("texto");if(!texto)return null;
    const base=texto,km=parseFloat(g("km").replace(",",".")),n=norm(texto);
    if(km>0&&!/\d/.test(n)){const longo=/^longao/.test(n),t=longo?"":n;if(longo||acharTag(t,p))texto=`Corrida ${nbr(km)}km ${longo?leve:base}`}
    if(aq&&/^\s*([2-9]|\d{2,})\s*[x×]/i.test(texto)&&!/aquec|warm|cool/i.test(texto))texto=`Aquecimento 1,5km ${leve}\n${texto}\nDesaquecimento 1km ${leve}`;
    texto=texto.split(/\s*[;|\n]\s*/).join("\n");
    let rot=g("rotulo");if(!rot)rot=/^longao/.test(n)?"Longão":/^prova/.test(n)?"Prova":/^reteste/.test(n)?"Reteste":/[x×]\s*\d/.test(n)?"Qualidade":/^(leve|p1)\b/.test(n)?"Leve":"";
    return{nome:(g("nome")||(base.includes("\n")?base.split("\n")[0]:base)).slice(0,60),data:lerData(g("data")),texto,rot,local:/intern|esteira|indoor/.test(norm(g("local")))?"interna":"externa"}}).filter(Boolean)}
function incluir(lista){const p=P();for(const t of lista){let r=t.rot&&p.rotulos.find(x=>norm(x.nome)===norm(t.rot));
    if(t.rot&&!r){r={id:novoId(),nome:t.rot,cor:"#5b7a92"};p.rotulos.push(r)}
    p.treinos.push({id:novoId(),nome:t.nome,data:t.data,texto:t.texto,rotulo:r?r.id:"",local:t.local||"externa"})}salvar()}

export{zipar,lerXlsx,lerCsv,lerData,tabela,incluir};
