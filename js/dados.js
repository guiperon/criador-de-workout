import{norm,novoId,aviso}from"./util.js";

/* ---------- dados ---------- */
const CHAVE="passada.v1";
const perfilNovo=nome=>({id:novoId(),nome,cinco:"30:00",margem:10,
  tags:[["Leve / easy","122-133%"],["Moderado","114%"],["Limiar","105,5%"],["R10 / ritmo de 10 km","104,3%"],["Forte","100%"],["Intervalado","97%"],["Rápido","93%"],["Trote / float","",true]].map(([nome,alvo,rec])=>({nome,alvo,rec:!!rec})),
  rotulos:[["Leve","#49a37e"],["Qualidade","#e0712c"],["Longão","#1f6390"],["Reteste","#8a5cb8"],["Prova","#c8324a"]].map(([nome,cor])=>({id:novoId(),nome,cor})),
  treinos:[]});
const dbNovo=()=>{const p=perfilNovo("Meu perfil");return{perfis:[p],atual:p.id}};
let db;try{db=JSON.parse(localStorage.getItem(CHAVE))}catch(e){}
if(!valido(db))db=dbNovo();
function valido(d){return!!d&&Array.isArray(d.perfis)&&d.perfis.length>0&&d.perfis.every(p=>p&&typeof p.id==="string"&&typeof p.nome==="string"&&["tags","rotulos","treinos"].every(k=>Array.isArray(p[k]))&&p.treinos.every(t=>t&&typeof t.texto==="string"&&typeof t.nome==="string"))}
const FC={leve:"Z2",moderado:"Z3",limiar:"Z4",r10:"Z4",forte:"Z5",intervalado:"Z5",rapido:"Z5"};
function migrar(d){for(const p of d.perfis)for(const g of p.tags){if(g.tipo)continue;g.alvo=g.alvo||"";
  if(/^(z|zona)\s*[1-5]$|bpm$/.test(norm(g.alvo))){g.tipo="freq";g.fc=g.alvo;g.alvo=""}else{g.tipo="ritmo";g.fc=FC[norm(g.nome.split("/")[0])]||""}}return d}
migrar(db);
// gravar() só guarda no aparelho; salvar() também avisa a sincronização (js/nuvem.js) de que algo mudou
function gravar(){try{localStorage.setItem(CHAVE,JSON.stringify(db));return true}catch(e){aviso("Não foi possível salvar neste navegador. Faça um backup na aba Perfil.");return false}}
let aoSalvar=()=>{};
function salvar(){gravar();aoSalvar()}
const definirAoSalvar=f=>{aoSalvar=f};
const P=()=>db.perfis.find(p=>p.id===db.atual)||db.perfis[0];
const seg=s=>{const m=/^(\d+):(\d\d)(?::(\d\d))?$/.exec(String(s).trim());return m?(m[3]!=null?+m[1]*3600+ +m[2]*60+ +m[3]:+m[1]*60+ +m[2]):NaN};
const ritmo5=p=>{const s=seg(p.cinco);return s>=600&&s<=7200?s/5:360};

const margemSeg=(p,pace)=>{const k=Math.max(0,+p.margem||0);return p.margemTipo==="%"?Math.round(pace*k/100):k};

const setDb=d=>{db=d};
// troca todos os dados (vindos da nuvem ou zerados ao sair da conta) sem disparar outra sincronização
function substituir(d){db=migrar(d);if(!db.perfis.some(x=>x.id===db.atual))db.atual=db.perfis[0].id;gravar()}
export{CHAVE,perfilNovo,dbNovo,db,setDb,substituir,definirAoSalvar,valido,migrar,salvar,P,seg,ritmo5,margemSeg};
