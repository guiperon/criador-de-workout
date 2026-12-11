// Cores no texto do treino: comentários e etiquetas.
//
// Um textarea não aceita cores. A técnica (a mesma de editores de código no navegador):
// uma camada com o texto colorido fica exatamente atrás do textarea, que tem o texto
// transparente. Cursor, seleção, teclado e corretor continuam sendo os do textarea.
// Para as duas camadas não desalinharem, as cores não mudam a largura das letras
// (nada de negrito ou itálico), e o textarea cresce com o texto em vez de rolar.
import{el}from"./util.js";

// minúsculas e sem acento, letra a letra, para as posições continuarem iguais às do texto
const MARCAS=/[̀-ͯ]/g;
const simples=s=>[...s].map(c=>{const x=c.normalize("NFD").replace(MARCAS,"").toLowerCase();return x.length===1?x:c}).join("");
const letra=c=>!!c&&/[\p{L}\p{N}]/u.test(c);

// Alvos escritos no texto. Pace: "@ 5:50", "@ 5:40-6:00/km", "@ 90%", "@ 95-100%" e qualquer
// "5:30/km" solto. Frequência cardíaca: "@ Z2", "@ zona 4", "@ 120-150bpm".
// Durações (1:30) não entram aqui.
const ALVO=[/@\s*\d{1,2}:\d\d(?:\s*[-–—]\s*\d{1,2}:\d\d)?(?:\s*\/\s*km)?(?![\p{L}\d])/uyi,
  /@\s*\d+(?:[.,]\d+)?\s*%?(?:\s*[-–—]\s*\d+(?:[.,]\d+)?)?\s*%/uy,
  /\d{1,2}:\d\d(?:\s*[-–—]\s*\d{1,2}:\d\d)?\s*\/\s*km(?![\p{L}\d])/uyi,
  /@\s*(?:zona|z)\s*[1-5](?![\p{L}\d])/uyi,
  /@\s*\d{2,3}\s*[-–—]\s*\d{2,3}\s*bpm(?![\p{L}\d])/uyi];
const alvo=(s,pos)=>{if(/[\p{L}\p{N}:]/u.test(s[pos-1]||""))return null;
  for(const r of ALVO){r.lastIndex=pos;const m=r.exec(s);if(m)return m[0]}return null};

// Durações, em distância ou tempo, como o leitor do treino aceita (lerDur em leitura.js):
// 5km, 1,5km, 400m, 3 min, 90 seg, 2h, 8', 1 min 30 seg, 1:30, 1:30:00 e livre.
const DURACAO=[/(?:livre|open)(?![\p{L}\d])/uyi,
  /\d+\s*(?:min|')\s*\d+\s*(?:seg|sec|s|")?(?![\p{L}\d])/uyi,
  /\d+(?:[.,]\d+)?\s*(?:km|minutos?|min|segundos?|seg|sec|s|metros?|m|h|'|")(?![\p{L}\d])/uyi,
  /\d+:\d\d(?::\d\d)?(?![\d:])(?!\s*[-–—\/])/uy];
// antes de uma duração pode vir espaço, pontuação ou o x de "6x400m", mas não letra, número ou vírgula decimal
const duracao=(s,pos)=>{const a=s[pos-1]||"";if(/[\p{N}:.,]/u.test(a)||(/\p{L}/u.test(a)&&!/[x×]/i.test(a)))return null;
  for(const r of DURACAO){r.lastIndex=pos;const m=r.exec(s);if(m)return m[0]}return null};

// Divide o texto em trechos [tipo, texto]: "comentario", "etiqueta", "alvo", "duracao" ou "" (o resto).
// tags = as etiquetas do perfil; cada nome separado por / vale como etiqueta.
function marcar(texto,tags){
  const nomes=[...new Set(tags.flatMap(g=>g.nome.split("/").map(n=>simples(n.trim().replace(/\s+/g," ")))).filter(Boolean))]
    .sort((a,b)=>b.length-a.length); // os mais longos primeiro: "ritmo de 10 km" antes de "km"
  const out=[],add=(tipo,s)=>{if(!s)return;const u=out[out.length-1];if(u&&u[0]===tipo)u[1]+=s;else out.push([tipo,s])};
  texto.split("\n").forEach((linha,i)=>{
    if(i)add("","\n");
    const h=linha.indexOf("#"),cod=h<0?linha:linha.slice(0,h),low=simples(cod);
    let pos=0;
    while(pos<cod.length){
      const pc=alvo(cod,pos);if(pc){add("alvo",pc);pos+=pc.length;continue}
      let achou=null;
      if(!letra(cod[pos-1])&&letra(cod[pos]))
        for(const n of nomes)if(low.startsWith(n,pos)&&!letra(cod[pos+n.length])){achou=n;break}
      if(achou){add("etiqueta",cod.slice(pos,pos+achou.length));pos+=achou.length;continue}
      const du=duracao(cod,pos);if(du){add("duracao",du);pos+=du.length;continue}
      add("",cod[pos]);pos++}
    if(h>=0)add("comentario",linha.slice(h))});
  return out}

// Envolve o textarea com a camada colorida. Devolve o elemento para pôr na página
// e uma função que redesenha (chame quando o texto mudar por código).
function editorColorido(txt,tags){
  const camada=el("div",{className:"realce","aria-hidden":"true"}),caixa=el("div",{className:"editor-cores"},camada,txt);
  const desenhar=()=>{
    camada.replaceChildren(...marcar(txt.value,tags).map(([t,s])=>t?el("span",{className:t},s):document.createTextNode(s)),"\n");
    txt.style.height="auto";txt.style.height=txt.scrollHeight+txt.offsetHeight-txt.clientHeight+"px"}; // cresce com o texto (scrollHeight não conta a borda)
  txt.addEventListener("input",desenhar);
  txt.addEventListener("scroll",()=>{camada.scrollTop=txt.scrollTop});
  // a largura muda (girar o celular, abrir a janela): o texto quebra em outro lugar
  let larg=0;if(typeof ResizeObserver==="function")new ResizeObserver(()=>{const w=caixa.clientWidth;if(w!==larg&&txt.isConnected){larg=w;desenhar()}}).observe(caixa);
  desenhar();
  return{caixa,desenhar}}

export{marcar,editorColorido};
