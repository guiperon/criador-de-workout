import{$,norm,novoId,rel,el,aviso,dataBr,confirmar}from"./util.js";
import{db,setDb,perfilNovo,paraProgressivos,valido,migrar,salvar,P,seg,margemSeg}from"./dados.js";
import{alvoTag,alvoTxt,analisar,lerTreino}from"./leitura.js";
import{codificar}from"./workout.js";
import{zipar,lerXlsx,lerCsv,tabela,incluir}from"./arquivos.js";
import{plano10}from"./plano.js";
import{exemplos}from"./exemplos.js";
import{editorColorido}from"./realce.js";
import*as nuvem from"./nuvem.js";
import{SUPABASE_URL,SUPABASE_CHAVE}from"./config.js";
import{forma,resumo,previa}from"./forma.js";

/* ---------- telas ---------- */
let aba="Treinos",filtro="",localExp="",sel=new Set();
function render(){const p=P();
  $("perfil").replaceChildren(...db.perfis.map(x=>el("option",{value:x.id,textContent:x.nome,selected:x.id===p.id})));
  $("nav").replaceChildren(...["Treinos","Etiquetas","Perfil"].map(a=>el("button",{"aria-current":a===aba?"page":null,onclick:()=>{aba=a;render();scrollTo(0,0)}},a)));
  $("main").replaceChildren(...{Treinos:telaTreinos,Etiquetas:telaEtiquetas,Perfil:telaPerfil}[aba](p));barra()}
$("perfil").onchange=e=>{db.atual=e.target.value;sel.clear();filtro="";salvar();render()};
function visiveis(p){return p.treinos.filter(t=>!filtro||t.rotulo===filtro).sort((a,b)=>(a.data||"9999").localeCompare(b.data||"9999"))}
function telaTreinos(p){const out=[el("div",{className:"linha"},el("button",{className:"b p",onclick:()=>editar()},"Novo treino"),el("button",{className:"b",onclick:importar},"Importar tabela"),el("button",{className:"b",onclick:()=>{const n=exemplos().length;incluir(exemplos());filtro="";render();aviso(`${n} treinos de exemplo adicionados`)}},"Adicionar exemplos"))];
  if(!p.treinos.length)return[...out,el("div",{style:"margin-top:28px"},el("h2",{},"Nenhum treino ainda"),el("p",{className:"nota"},"Escreva um treino, importe uma tabela, veja os exemplos comentados ou comece pelo plano de 10 km: 20 semanas, de 08/12/2026 a 25/04/2027."),el("button",{className:"b",onclick:()=>{incluir(plano10());render();aviso("60 treinos adicionados")}},"Adicionar plano de 10 km"))];
  out.push(el("div",{className:"filtros"},[{id:"",nome:"Todos"},...p.rotulos.filter(r=>p.treinos.some(t=>t.rotulo===r.id))].map(r=>el("button",{"aria-pressed":String(filtro===r.id),onclick:()=>{filtro=r.id;sel.clear();render()}},r.nome))));
  const vis=visiveis(p),bons=vis.filter(t=>analisar(t.texto).ok);
  out.push(el("p",{},el("button",{className:"b",onclick:()=>{const todos=bons.every(t=>sel.has(t.id));sel.clear();if(!todos)bons.forEach(t=>sel.add(t.id));render()}},bons.length&&bons.every(t=>sel.has(t.id))?"Limpar seleção":"Selecionar todos")));
  for(const t of vis){const a=analisar(t.texto),r=p.rotulos.find(x=>x.id===t.rotulo);if(a.erro)sel.delete(t.id);
    out.push(el("div",{className:"treino",style:r&&/^#[0-9a-f]{6}$/i.test(r.cor)?`--cor:${r.cor}`:""},
      el("input",{type:"checkbox",checked:sel.has(t.id),disabled:!!a.erro,"aria-label":"Selecionar "+t.nome,onchange:e=>{e.target.checked?sel.add(t.id):sel.delete(t.id);barra()}}),
      el("button",{className:"abre",onclick:()=>editar(t)},el("strong",{},t.nome),
        el("small",{className:a.erro?"err":""},[dataBr(t.data),r?.nome,t.local==="interna"&&"interna",a.erro||resumo(a.ok,p)].filter(Boolean).join(", ")),a.ok&&forma(a.ok,p))))}
  return out}
function barra(){const n=sel.size;$("barra").replaceChildren(...(aba==="Treinos"&&n?[el("div",{className:"barra"},
  el("div",{className:"linha",style:"margin-bottom:10px"},el("select",{className:"c",style:"flex:1","aria-label":"Local da corrida",onchange:e=>localExp=e.target.value},[["","Usar o local de cada treino"],["externa","Todos como corrida externa"],["interna","Todos como corrida interna"]].map(([v,n])=>el("option",{value:v,selected:v===localExp},n)))),
  el("div",{className:"linha"},
  el("button",{className:"b x",onclick:async()=>{if(await confirmar(`Excluir ${n} ${n>1?"treinos":"treino"}?`)){P().treinos=P().treinos.filter(t=>!sel.has(t.id));sel.clear();salvar();render()}}},"Excluir"),
  el("button",{className:"b p",onclick:()=>exportar(P().treinos.filter(t=>sel.has(t.id)),localExp)},n>1?`Exportar ${n} treinos`:"Exportar treino")))]:[]))}
const limpo=s=>s.replace(/['’"″]/g,"min").replace(/×/g,"x").replace(/[^\p{L}\p{N} ._-]/gu," ").replace(/\s+/g," ").trim()||"treino";
async function baixar(blob,nome){
  if(navigator.standalone&&navigator.canShare){const f=new File([blob],nome,{type:blob.type});
    if(navigator.canShare({files:[f]})){try{await navigator.share({files:[f]});return true}catch(e){if(e.name==="AbortError")return false}}}
  const u=URL.createObjectURL(blob),a=el("a",{href:u,download:nome});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);return true}
async function exportar(lista,local=""){try{const usados=new Set();
  const arqs=lista.sort((a,b)=>(a.data||"").localeCompare(b.data||"")).map(t=>{const dentro=local?local==="interna":t.local==="interna",base=(t.data?t.data+" ":"")+limpo(t.nome)+(dentro?" interna":"");let n=base,i=2;while(usados.has(n))n=base+" "+i++;usados.add(n);
    return[n+".workout",codificar(t.nome,lerTreino(t.texto,P()),dentro,undefined,t.kmh??dentro)]});
  const foi=arqs.length===1?await baixar(new Blob([arqs[0][1]],{type:"application/octet-stream"}),arqs[0][0]):await baixar(zipar(arqs),`Treinos ${limpo(P().nome)}.zip`);
  if(foi)aviso(arqs.length===1?"Treino exportado. Abra o arquivo no iPhone.":`${arqs.length} treinos exportados. No app Arquivos, toque no .zip para abrir.`)}catch(e){aviso(e.message)}}
// Título fixo no topo das janelas de tela cheia, com um botão para fechar sempre à vista
const topoJanela=(titulo,d)=>el("div",{className:"topo-janela"},el("h2",{},titulo),el("button",{type:"button",className:"fechar","aria-label":"Fechar",onclick:()=>d.close()},"✕"));
function editar(t){const p=P(),novo=!t,d=$("dlg"),v=t||{nome:"",data:"",texto:"",rotulo:""};
  const nome=el("input",{value:v.nome,required:true,maxLength:60,placeholder:"6×1' forte"}),data=el("input",{type:"date",value:v.data}),rot=el("select",{className:"c"},el("option",{value:""},"Sem rótulo"),p.rotulos.map(r=>el("option",{value:r.id,selected:r.id===v.rotulo},r.nome))),
    loc=el("select",{className:"c"},[["externa","Externa (ao ar livre)"],["interna","Interna (esteira)"]].map(([k,n])=>el("option",{value:k,selected:k===(v.local||"externa")},n))),
    txt=el("textarea",{value:v.texto,autocapitalize:"sentences",spellcheck:false,placeholder:"Aquecimento 1,5km P1\n6 x 1 min P6, 2 min Trote\nDesaquecimento 1km P1"}),pv=el("div");
  // km/h nos nomes: segue o tipo de corrida (marcado na interna) até a pessoa mexer no checkbox
  let kmhTocado=v.kmh!=null;const kmh=el("input",{type:"checkbox",checked:v.kmh??(v.local==="interna")});
  const up=()=>pv.replaceChildren(previa(txt.value,kmh.checked)),ins=(s,linha)=>{const i=txt.selectionStart,antes=txt.value.slice(0,i),sep=linha?(antes&&!antes.endsWith("\n")?"\n":""):(antes&&!/\s$/.test(antes)?" ":"");txt.setRangeText(sep+s,i,txt.selectionEnd,"end");txt.focus();ed.desenhar();up()};
  const ed=editorColorido(txt,p.tags);txt.oninput=up;kmh.onchange=()=>{kmhTocado=true;up()};loc.onchange=()=>{if(!kmhTocado)kmh.checked=loc.value==="interna";up()};up();
  const t1=n=>n.split("/")[0].trim(),tg=i=>p.tags[i]?t1(p.tags[i].nome):"";const acha=(...ns)=>{for(const n of ns){const g=p.tags.find(g=>norm(t1(g.nome))===n);if(g)return t1(g.nome)}return""};
  const lv=acha("p1","leve")||tg(0),forte=acha("p6","forte","intervalado")||tg(1)||lv,trote=(p.tags.find(g=>g.rec)?t1(p.tags.find(g=>g.rec).nome):"")||"Trote";
  const valor=()=>({nome:nome.value.trim(),data:data.value,texto:txt.value,rotulo:rot.value,local:loc.value,...(kmhTocado?{kmh:kmh.checked}:{})});
  const f=el("form",{onsubmit:e=>{e.preventDefault();if(novo)p.treinos.push({id:novoId(),...valor()});else Object.assign(t,valor());salvar();d.close();render();aviso("Treino salvo")}},
    topoJanela(novo?"Novo treino":"Editar treino",d),el("label",{},"Nome no relógio",nome),
    el("div",{style:"display:grid;grid-template-columns:1fr 1fr;gap:10px"},el("label",{},"Data",data),el("label",{},"Rótulo",rot)),el("label",{},"Corrida",loc),el("label",{className:"linha",style:"font-weight:400;flex-wrap:nowrap"},kmh,el("span",{},"Adicionar km/h aos nomes dos intervalos")),
    el("label",{style:"margin:0"},"Treino",ed.caixa),
    el("div",{className:"chips"},[["Aquecimento",`Aquecimento 1,5km ${lv}`],["Corrida",`Corrida 5km ${lv}`],["Repetição",`6 x 1 min ${forte}, 2 min ${trote}`],["Desaquecimento",`Desaquecimento 1km ${lv}`]].map(([n,s])=>el("button",{type:"button",onclick:()=>ins(s,true)},"+ "+n)),p.tags.map(g=>el("button",{type:"button",onclick:()=>ins(t1(g.nome))},t1(g.nome)))),
    pv,el("div",{className:"linha"},el("button",{className:"b p"},"Salvar"),el("button",{type:"button",className:"b",onclick:()=>{const x=valor();if(!x.nome){nome.reportValidity();return}const a=analisar(x.texto);if(a.erro){txt.focus();return}exportar([x])}},"Exportar"),el("button",{type:"button",className:"b",onclick:()=>d.close()},"Cancelar"),
      !novo&&el("button",{type:"button",className:"b",onclick:()=>{p.treinos.push({id:novoId(),...valor(),nome:valor().nome+" (cópia)"});salvar();d.close();render()}},"Duplicar"),
      !novo&&el("button",{type:"button",className:"b x",onclick:async()=>{if(await confirmar("Excluir este treino?")){p.treinos=p.treinos.filter(x=>x!==t);sel.delete(t.id);salvar();d.close();render()}}},"Excluir")));
  d.replaceChildren(f);d.showModal()}
function importar(){const d=$("dlg"),p=P();let folhas=null,lista=null;
  const arq=el("input",{type:"file",accept:".csv,.tsv,.txt,.xlsx"}),cola=el("textarea",{placeholder:"Data;Nome;Treino;Rótulo\n10/12/2026;6×1' forte;6 x 1 min P6, 2 min Trote;Qualidade"}),aq=el("input",{type:"checkbox",checked:true}),res=el("div"),ok=el("button",{className:"b p",disabled:true,onclick:()=>{incluir(lista);d.close();filtro="";render();aviso(`${lista.length} treinos importados`)}},"Importar");
  const ver=()=>{lista=null;if(folhas)for(const f of folhas){lista=tabela(f,p,aq.checked);if(lista?.length)break}
    ok.disabled=!lista?.length;ok.textContent=lista?.length?`Importar ${lista.length} treinos`:"Importar";
    if(!folhas){res.replaceChildren();return}
    if(!lista?.length){res.replaceChildren(el("p",{className:"err"},"Não achei a coluna Treino. A primeira linha precisa ter os títulos, e um deles deve ser Treino."));return}
    const ruins=lista.filter(t=>analisar(t.texto).erro).length;
    res.replaceChildren(el("p",{className:ruins?"err":""},ruins?`${ruins} de ${lista.length} treinos precisam de correção. Você pode importar e corrigir depois.`:`Os ${lista.length} treinos foram lidos sem erro.`),
      el("div",{className:"rol"},lista.map(t=>{const a=analisar(t.texto);return el("div",{className:"treino"},el("div",{style:"flex:1;min-width:0"},el("strong",{},t.nome),el("small",{className:a.erro?"err":""},[dataBr(t.data),a.erro||resumo(a.ok,p)].filter(Boolean).join(", "))))})))};
  arq.onchange=async()=>{const f=arq.files[0];if(!f)return;try{const b=await f.arrayBuffer();folhas=/\.xlsx$/i.test(f.name)?await lerXlsx(b):[lerCsv(new TextDecoder().decode(b))]}catch(e){folhas=[]}ver()};
  cola.oninput=()=>{folhas=cola.value.trim()?[lerCsv(cola.value)]:null;ver()};aq.onchange=ver;
  d.replaceChildren(el("div",{className:"corpo"},topoJanela("Importar tabela",d),el("p",{className:"nota"},"Use uma linha por treino. A coluna Treino é obrigatória; Data, Nome, Rótulo, km e Local (externa ou interna) são opcionais. Para separar etapas na mesma célula, use quebra de linha ou a barra |."),
    el("label",{},"Arquivo Excel ou CSV",el("div",{},arq)),el("label",{},"Ou cole as células da planilha",cola),el("label",{className:"linha",style:"font-weight:400;flex-wrap:nowrap"},aq,el("span",{},"Adicionar aquecimento e desaquecimento aos treinos de repetição que não têm")),res,
    el("div",{className:"linha"},ok,el("button",{className:"b",onclick:()=>d.close()},"Cancelar"),el("button",{className:"b",onclick:()=>baixar(new Blob(["﻿Data;Nome;Treino;Rótulo\r\n10/12/2026;6x1 forte;Aquecimento 1,5km P1 | 6 x 1 min P6, 2 min Trote | Desaquecimento 1km P1;Qualidade\r\n13/12/2026;Longão 6 km;Corrida 6km P1;Longão\r\n"],{type:"text/csv"}),"Modelo de treinos.csv")},"Baixar modelo"))));d.showModal()}
function telaEtiquetas(p){
  const cinco=el("input",{value:p.cinco,inputMode:"text",style:"max-width:130px",onchange:e=>{const s=seg(e.target.value);if(s>=600&&s<=7200){p.cinco=e.target.value.trim();salvar()}else aviso("Escreva o tempo como 30:00");render()}});
  return[el("section",{className:"sec"},el("h2",{},"Seu tempo nos 5 km"),el("p",{className:"nota"},"Depois de um reteste, troque este tempo. As etiquetas em % e todos os treinos se ajustam; basta exportar de novo."),cinco),
  el("section",{className:"sec"},el("h2",{},"Etiquetas de ritmo"),el("p",{className:"nota"},"São as palavras que você usa no treino. Cada uma pode controlar o ritmo (5:50/km, 5:40-6:00/km ou uma % do pace de 5 km) ou a frequência cardíaca (zona ou faixa de bpm). Use / para dar dois nomes à mesma etiqueta."),
    p.tags.map((g,i)=>{const r=el("small",{});const mostra=()=>{try{const a=alvoTag(g,p);r.className="nota";r.textContent=alvoTxt(a)}catch(e){r.className="err";r.textContent=e.message}};mostra();
      const z=/^(?:z|zona)\s*([1-5])$/.exec(norm(g.fc)),bpm=!!g.fc&&!z;
      const campo=g.tipo!=="freq"?el("input",{value:g.alvo,"aria-label":"Ritmo de "+g.nome,placeholder:"sem alvo",oninput:e=>{g.alvo=e.target.value;salvar();mostra()}})
        :el("div",{style:"display:grid;gap:8px"},el("select",{className:"c","aria-label":"Frequência de "+g.nome,onchange:e=>{g.fc=e.target.value;salvar();render()}},[["","Sem alvo"],["Z1","Zona 1"],["Z2","Zona 2"],["Z3","Zona 3"],["Z4","Zona 4"],["Z5","Zona 5"],["120-150bpm","Faixa de bpm"]].map(([v,n])=>el("option",{value:v,selected:z?v==="Z"+z[1]:bpm?n==="Faixa de bpm":v===""},n))),
          bpm&&el("input",{value:g.fc.replace(/\s*bpm$/i,""),"aria-label":"Faixa de bpm de "+g.nome,placeholder:"120-150",oninput:e=>{g.fc=(e.target.value.trim()||"?")+"bpm";salvar();mostra()}}));
      return el("div",{className:"item"},el("div",{style:"display:grid;grid-template-columns:1fr auto;gap:8px"},el("input",{value:g.nome,"aria-label":"Nome da etiqueta",oninput:e=>{g.nome=e.target.value;salvar()}}),el("button",{className:"b x","aria-label":"Excluir "+g.nome,onclick:async()=>{if(await confirmar(`Excluir a etiqueta ${g.nome}?`)){p.tags.splice(i,1);salvar();render()}}},"✕")),
        el("div",{style:"display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;align-items:start"},el("select",{className:"c","aria-label":"Controle de "+g.nome,onchange:e=>{g.tipo=e.target.value;salvar();render()}},el("option",{value:"ritmo",selected:g.tipo!=="freq"},"Ritmo"),el("option",{value:"freq",selected:g.tipo==="freq"},"Frequência")),campo),
        el("div",{className:"linha",style:"justify-content:space-between;margin-top:6px"},r,el("label",{className:"linha",style:"margin:0;font-weight:400"},el("input",{type:"checkbox",checked:!!g.rec,onchange:e=>{g.rec=e.target.checked;salvar()}}),"Recuperação")))}),
    el("p",{className:"linha",style:"margin-top:10px"},el("button",{className:"b",onclick:()=>{p.tags.push({nome:"Nova etiqueta",tipo:"ritmo",alvo:"",fc:"",rec:false});salvar();render()}},"Adicionar etiqueta"),
      paraProgressivos(p,false).length>0&&el("button",{className:"b",onclick:async()=>{const m=paraProgressivos(p,false);
        if(await confirmar(`Trocar as etiquetas pelos marcadores P1 a P7?\n\n${m.join("\n")}\n\nO nome antigo continua valendo nos treinos já escritos. As etiquetas de ritmo passam a usar a % do marcador (calculada com o seu tempo nos 5 km).`)){paraProgressivos(p);salvar();render();aviso("Etiquetas atualizadas para P1 a P7")}}},"Usar marcadores P1 a P7"))),
  el("section",{className:"sec"},el("h2",{},"Rótulos"),el("p",{className:"nota"},"Servem para separar e filtrar os treinos por cor. Não vão para o relógio."),
    p.rotulos.map((r,i)=>el("div",{className:"item linha",style:"flex-wrap:nowrap"},el("input",{type:"color",value:r.cor,"aria-label":"Cor de "+r.nome,onchange:e=>{r.cor=e.target.value;salvar()}}),el("input",{value:r.nome,"aria-label":"Nome do rótulo",oninput:e=>{r.nome=e.target.value;salvar()}}),el("button",{className:"b x","aria-label":"Excluir "+r.nome,onclick:async()=>{if(await confirmar(`Excluir o rótulo ${r.nome}?`)){p.rotulos.splice(i,1);p.treinos.forEach(t=>{if(t.rotulo===r.id)t.rotulo=""});if(filtro===r.id)filtro="";salvar();render()}}},"✕"))),
    el("p",{style:"margin-top:10px"},el("button",{className:"b",onclick:()=>{p.rotulos.push({id:novoId(),nome:"Novo rótulo",cor:"#5b7a92"});salvar();render()}},"Adicionar rótulo")))]}
function telaPerfil(p){const arq=el("input",{type:"file",accept:".json,application/json",onchange:async e=>{try{const d=JSON.parse(await e.target.files[0].text());if(!valido(d))throw 0;if(await confirmar("Substituir todos os perfis deste aparelho pelos do backup?")){setDb(migrar(d));if(!db.perfis.some(x=>x.id===db.atual))db.atual=db.perfis[0].id;sel.clear();filtro="";salvar();render();aviso("Backup restaurado")}}catch(x){aviso("Este arquivo não é um backup do Passada.")}}});
  return[telaConta(),el("section",{className:"sec"},el("h2",{style:"margin-bottom:12px"},"Perfil atual"),el("label",{},"Nome",el("input",{value:p.nome,onchange:e=>{p.nome=e.target.value.trim()||p.nome;salvar();render()}})),
    el("label",{},"Margem do alerta de pace",el("div",{style:"display:grid;grid-template-columns:110px 1fr;gap:8px;max-width:360px"},
      el("input",{type:"number","aria-label":"Valor da margem",inputMode:"decimal",step:p.margemTipo==="%"?"0.5":"1",min:0,max:p.margemTipo==="%"?20:60,value:p.margem,onchange:e=>{p.margem=Math.min(p.margemTipo==="%"?20:60,Math.max(0,+e.target.value||0));salvar();render()}}),
      el("select",{className:"c","aria-label":"Unidade da margem",onchange:e=>{p.margemTipo=e.target.value;p.margem=p.margemTipo==="%"?3:10;salvar();render()}},el("option",{value:"s",selected:p.margemTipo!=="%"},"segundos por km"),el("option",{value:"%",selected:p.margemTipo==="%"},"% do pace")))),
    el("p",{className:"nota"},`Um alvo de 5:50/km vira um alerta de ${rel(350-margemSeg(p,350))} a ${rel(350+margemSeg(p,350))}. Alvos que já são uma faixa não mudam.`),
    db.perfis.length>1&&el("button",{className:"b x",onclick:async()=>{if(await confirmar(`Excluir o perfil ${p.nome} e seus ${p.treinos.length} treinos?`)){db.perfis=db.perfis.filter(x=>x!==p);db.atual=db.perfis[0].id;sel.clear();filtro="";salvar();render()}}},"Excluir este perfil")),
  el("section",{className:"sec"},el("h2",{style:"margin-bottom:12px"},"Novo perfil"),el("form",{className:"linha",onsubmit:e=>{e.preventDefault();const n=e.target.elements.n.value.trim();if(!n)return;const x=perfilNovo(n);db.perfis.push(x);migrar(db);db.atual=x.id;sel.clear();filtro="";salvar();render();aviso(`Perfil ${n} criado`)}},el("input",{name:"n",required:true,placeholder:"Nome","aria-label":"Nome do novo perfil",style:"flex:1"}),el("button",{className:"b p"},"Criar perfil"))),
  el("section",{className:"sec"},el("h2",{},"Backup"),el("p",{className:"nota"},nuvem.conta()?"Seus dados ficam na nuvem e neste aparelho. O backup é uma cópia extra, num arquivo.":"Os dados ficam só neste navegador, e o Safari pode apagá-los se você passar dias sem abrir a página. Guarde um backup."),el("button",{className:"b",onclick:()=>baixar(new Blob([JSON.stringify(db)],{type:"application/json"}),"Passada backup.json")},"Baixar backup"),el("label",{style:"margin-top:14px"},"Restaurar backup",el("div",{},arq)))]}
/* ---------- conta e sincronização ---------- */
let emailEnviado="";
const hora=d=>d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
const textoEstado=e=>({sincronizando:"Sincronizando…",ok:`Sincronizado às ${e.hora&&hora(e.hora)}.`,pendente:"Há mudanças ainda não enviadas. Elas vão para a nuvem quando houver internet.",erro:`Não foi possível sincronizar: ${e.msg}`})[e.fase]||"";
function telaConta(){const f=nuvem.estadoNuvem().fase;if(f==="local")return null;
  const sec=el("section",{className:"sec"},el("h2",{style:"margin-bottom:4px"},"Conta"));
  const ocupado=async(b,acao)=>{b.disabled=true;try{await acao()}catch(e){aviso(e.message)}finally{b.disabled=false}};
  const email=nuvem.conta();
  if(email){const st=el("p",{className:"nota"});
    nuvem.ouvir(e=>{if(!st.isConnected&&st.dataset.ok)return false;st.dataset.ok=1;st.className=e.fase==="erro"?"err":"nota";st.textContent=textoEstado(e)});
    const bs=el("button",{className:"b",onclick:e=>ocupado(e.target,()=>nuvem.sincronizar())},"Sincronizar agora");
    const bx=el("button",{className:"b x",onclick:e=>ocupado(e.target,async()=>{
      let r=await nuvem.sair();
      if(r==="pendente"&&await confirmar("Excluir as mudanças deste aparelho que ainda não foram para a nuvem e sair?"))r=await nuvem.sair(true);
      if(r==="ok")aviso("Você saiu da conta")})},"Sair");
    sec.append(el("p",{},"Conectado como ",el("strong",{},email),"."),st,el("div",{className:"linha"},bs,bx));return sec}
  sec.append(el("p",{className:"nota"},"Entre com seu e-mail para guardar os treinos na nuvem e usar em mais de um aparelho. Os treinos que já estão aqui vão junto."));
  if(!emailEnviado){const inp=el("input",{type:"email",required:true,autocomplete:"email",placeholder:"voce@exemplo.com","aria-label":"E-mail",style:"flex:1"}),b=el("button",{className:"b p"},"Enviar código");
    sec.append(el("form",{className:"linha",onsubmit:e=>{e.preventDefault();ocupado(b,async()=>{await nuvem.enviarCodigo(inp.value.trim());emailEnviado=inp.value.trim();render()})}},inp,b));return sec}
  const cod=el("input",{required:true,inputMode:"numeric",autocomplete:"one-time-code",pattern:"[0-9]{6,10}",placeholder:"123456","aria-label":"Código",style:"flex:1;max-width:200px"}),b=el("button",{className:"b p"},"Entrar");
  sec.append(el("p",{},`Enviamos um e-mail para ${emailEnviado}. Digite o código que veio nele, ou toque no link do e-mail neste mesmo navegador.`),
    el("form",{className:"linha",onsubmit:e=>{e.preventDefault();ocupado(b,async()=>{await nuvem.entrar(emailEnviado,cod.value.trim());emailEnviado=""})}},cod,b),
    el("p",{style:"margin-top:8px"},el("button",{className:"b",onclick:()=>{emailEnviado="";render()}},"Usar outro e-mail")));return sec}
// Pergunta qual versão manter quando o aparelho e a nuvem têm dados diferentes.
function escolherDados(tipo){return new Promise(ok=>{const d=$("escolha");let r=null;
  const texto=tipo==="primeiro"?"Sua conta já tem treinos na nuvem, diferentes dos que estão neste aparelho. Qual você quer manter?":"Este aparelho e a nuvem foram alterados ao mesmo tempo, por exemplo em outro celular. Qual versão você quer manter?";
  const bt=(n,v,c)=>el("button",{className:c,onclick:()=>{r=v;d.close()}},n);
  d.replaceChildren(el("div",{className:"corpo"},el("h2",{},"Escolha os dados"),el("p",{},texto),el("p",{className:"nota"},"A outra versão será descartada. Se quiser guardá-la, baixe antes um backup deste aparelho."),
    el("div",{style:"display:grid;gap:8px"},bt("Manter os da nuvem","nuvem","b p"),bt("Manter os deste aparelho","aparelho","b p"),
      el("button",{className:"b",onclick:()=>baixar(new Blob([JSON.stringify(db)],{type:"application/json"}),"Passada backup.json")},"Baixar backup deste aparelho"),bt("Decidir depois",null,"b"))));
  d.onclose=()=>ok(r);d.showModal()})}
let faseAnt="";
if(SUPABASE_URL&&SUPABASE_CHAVE){
  import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm").then(({createClient})=>{
    nuvem.ouvir(e=>{const logado=!!nuvem.conta(),k=e.fase==="local"?"local":logado?"in":"out";if(k!==faseAnt){faseAnt=k;if(aba==="Perfil")render()}
      if(e.fase==="erro")aviso("Não foi possível sincronizar. Veja a aba Perfil.")});
    nuvem.iniciar(createClient(SUPABASE_URL,SUPABASE_CHAVE),{escolher:escolherDados,aoTrocar:()=>{sel.clear();filtro="";if($("dlg").open)$("dlg").close();render()}})})
  .catch(()=>aviso("Não foi possível carregar a sincronização. Os dados continuam salvos neste aparelho."))}
render();
