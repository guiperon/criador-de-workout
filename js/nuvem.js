// Sincronização com o Supabase.
//
// Os dados continuam no aparelho (chave passada.v1, mesmo formato de sempre) e a nuvem
// guarda uma cópia por usuário na tabela passada_dados (veja supabase/schema.sql).
// Cada gravação na nuvem aumenta o número de versão; um aparelho só sobrescreve a nuvem
// se ela ainda estiver na versão que ele conhece. Se outro aparelho salvou antes e este
// também tem mudanças, o app pergunta qual lado manter.
//
// O estado da sincronização fica em outra chave (passada.nuvem): de quem são os dados
// deste aparelho, a última versão conhecida e se há mudanças ainda não enviadas.
import{db,dbNovo,substituir,definirAoSalvar,valido}from"./dados.js";

const META="passada.nuvem",TABELA="passada_dados";
let cli=null,usuario=null,ouvintes=[],aoTrocar=()=>{},escolher=async()=>null;
let estado={fase:"local"}; // local, saida, sincronizando, ok, pendente, erro
let tEnvio=null,rodando=null,outraVez=false,seq=0;

function lerMeta(){try{return JSON.parse(localStorage.getItem(META))||{}}catch(e){return{}}}
let meta=lerMeta(); // {dono, versao, pendente}
function gravarMeta(){try{localStorage.setItem(META,JSON.stringify(meta))}catch(e){}}
// um ouvinte que devolve false é removido; ouvintes adicionados durante o aviso entram na lista normalmente
function mudar(fase,extra={}){estado={fase,...extra};const mortos=new Set();for(const f of[...ouvintes])if(f(estado)===false)mortos.add(f);if(mortos.size)ouvintes=ouvintes.filter(f=>!mortos.has(f))}
const temDados=d=>d.perfis.length>1||d.perfis.some(p=>p.treinos.length>0);
const copia=d=>JSON.parse(JSON.stringify(d));

function aplicar(r){
  if(!valido(r.dados))throw Error("os dados na nuvem estão num formato que o app não reconhece");
  substituir(copia(r.dados));meta={dono:usuario.id,versao:r.versao,pendente:false};gravarMeta();aoTrocar()}

async function enviar(base){
  const s=seq,dados=copia(db);let versao;
  if(base==null){
    const{error}=await cli.from(TABELA).insert({user_id:usuario.id,dados,versao:1});
    if(error){if(error.code==="23505"){outraVez=true;return}throw error} // outro aparelho criou antes
    versao=1}
  else{
    const{data,error}=await cli.from(TABELA).update({dados,versao:base+1}).eq("user_id",usuario.id).eq("versao",base).select("versao");
    if(error)throw error;
    if(!data||!data.length){outraVez=true;return} // a nuvem mudou no meio do caminho: avaliar de novo
    versao=base+1}
  meta={dono:usuario.id,versao,pendente:s!==seq};gravarMeta();
  if(meta.pendente)outraVez=true}

// Pergunta qual lado manter. null = a pessoa fechou sem escolher: nada muda agora.
async function decidir(tipo,r){
  const c=await escolher(tipo);
  if(c==="aparelho")await enviar(r?r.versao:null);
  else if(c==="nuvem")aplicar(r);
  return c}

async function passo(){
  mudar("sincronizando");
  try{
    const{data:r,error}=await cli.from(TABELA).select("dados,versao").eq("user_id",usuario.id).maybeSingle();
    if(error)throw error;
    if(meta.dono!==usuario.id){
      if(!meta.dono&&temDados(db)){ // dados criados neste aparelho antes de entrar na conta
        if(!r)await enviar(null);
        else if(JSON.stringify(r.dados)===JSON.stringify(db)){meta={dono:usuario.id,versao:r.versao,pendente:false};gravarMeta()}
        else await decidir("primeiro",r)}
      else if(r)aplicar(r); // aparelho vazio ou com dados de outra conta
      else{substituir(dbNovo());aoTrocar();await enviar(null)}}
    else if(!r)await enviar(null); // a linha sumiu da nuvem: envia de novo
    else if(r.versao===meta.versao){if(meta.pendente)await enviar(r.versao)}
    else if(!meta.pendente)aplicar(r);
    else await decidir("conflito",r);
    const ok=meta.dono===usuario.id&&!meta.pendente;
    mudar(ok?"ok":"pendente",{hora:new Date()})}
  catch(e){
    const off=typeof navigator!=="undefined"&&navigator.onLine===false;
    mudar(off?"pendente":"erro",{msg:e?.message||String(e)})}}

function sincronizar(){
  if(!cli||!usuario)return Promise.resolve();
  if(rodando){outraVez=true;return rodando}
  rodando=(async()=>{do{outraVez=false;await passo()}while(outraVez&&estado.fase!=="erro")})().finally(()=>{rodando=null});
  return rodando}

function iniciar(cliente,opc={}){
  cli=cliente;aoTrocar=opc.aoTrocar||aoTrocar;escolher=opc.escolher||escolher;
  definirAoSalvar(()=>{seq++;meta.pendente=true;gravarMeta();
    if(!usuario)return;mudar("pendente");clearTimeout(tEnvio);tEnvio=setTimeout(sincronizar,opc.espera??1500)});
  mudar("saida");
  // não chamar o Supabase direto dentro deste callback (recomendação da biblioteca): por isso o setTimeout
  cli.auth.onAuthStateChange((ev,sessao)=>{const u=sessao?.user||null;
    if((u?.id||null)===(usuario?.id||null)){usuario=u;return}
    usuario=u;if(u)setTimeout(sincronizar,0);else mudar("saida")});
  if(typeof addEventListener==="function")addEventListener("online",()=>sincronizar());
  if(typeof document!=="undefined")document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")sincronizar()})}

async function enviarCodigo(email){
  const volta=typeof location!=="undefined"?location.origin+location.pathname:undefined;
  const{error}=await cli.auth.signInWithOtp({email,options:{emailRedirectTo:volta}});
  if(error)throw Error(error.status===429?"Muitos e-mails em pouco tempo. Espere alguns minutos e tente de novo.":error.message)}
async function entrar(email,codigo){
  const{error}=await cli.auth.verifyOtp({email,token:codigo,type:"email"});
  if(error)throw Error("Código inválido ou vencido. Peça um novo.")}
// Sai só deste aparelho e apaga os dados locais (eles ficam na nuvem).
// Devolve "pendente" se há mudanças que não chegaram à nuvem e forcar não foi pedido.
async function sair(forcar=false){
  await sincronizar();
  if(meta.pendente&&!forcar)return"pendente";
  await cli.auth.signOut({scope:"local"});
  usuario=null;substituir(dbNovo());meta={};gravarMeta();aoTrocar();mudar("saida");return"ok"}

const ouvir=f=>{ouvintes.push(f);f(estado)};
const conta=()=>usuario?.email||null;
const estadoNuvem=()=>estado;
export{iniciar,sincronizar,enviarCodigo,entrar,sair,ouvir,conta,estadoNuvem};
