// Utilidades de texto, DOM e avisos.
const $=id=>document.getElementById(id);
const norm=s=>String(s??"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().trim().replace(/\s+/g," ");
const novoId=()=>{const b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;
  const h=[...b].map(x=>x.toString(16).padStart(2,"0")).join("");return h.replace(/^(.{8})(.{4})(.{4})(.{4})/,"$1-$2-$3-$4-")};
const rel=s=>{s=Math.round(s);const h=s/3600|0,m=(s%3600)/60|0,x=String(s%60).padStart(2,"0");return h?`${h}:${String(m).padStart(2,"0")}:${x}`:`${m}:${x}`};
const nbr=n=>String(+n.toFixed(2)).replace(".",",");
function el(tag,props,...kids){const e=document.createElement(tag);
  for(const[k,v]of Object.entries(props||{})){if(v==null||v===false)continue;
    if(k.startsWith("on"))e.addEventListener(k.slice(2),v);
    else if(k==="style")e.style.cssText=v;
    else if(k in e&&k!=="list")e[k]=v;else e.setAttribute(k,v)}
  e.append(...kids.flat().filter(x=>x!=null&&x!==false));return e}
let tAviso;function aviso(t){$("aviso").textContent=t;clearTimeout(tAviso);tAviso=setTimeout(()=>$("aviso").textContent="",4500)}
const dataBr=d=>{if(!d)return"";const x=new Date(d+"T12:00");return x.toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit",month:"2-digit"}).replace(".","")};

// confirmação na própria página: alguns visualizadores bloqueiam o confirm() do navegador
function confirmar(texto){return new Promise(ok=>{const d=$("conf");let r=false;
  d.replaceChildren(el("div",{className:"corpo"},el("p",{style:"white-space:pre-line"},texto),el("div",{className:"linha"},el("button",{className:"b p",onclick:()=>{r=true;d.close()}},texto.startsWith("Excluir")?"Excluir":"Substituir"),el("button",{className:"b",onclick:()=>d.close()},"Cancelar"))));
  d.onclose=()=>ok(r);d.showModal()})}

export{$,norm,novoId,rel,nbr,el,aviso,dataBr,confirmar};
