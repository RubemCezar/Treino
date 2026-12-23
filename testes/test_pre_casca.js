// Revisão antes da casca: FC de treino longo, água pelo widget no meio do treino, virada de dia, totais de refeição.
const fs=require("fs"),path=require("path"),{JSDOM}=require("jsdom");
const {esperar,clique,txt,mem,t,fim}=require("./harness.js");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
function app(comPonte){
  const enviados=[]; const ponte={postMessage:m=>enviados.push(JSON.parse(m)),onmessage:null};
  const dom=new JSDOM(`<!doctype html><html><head></head><body>${html}</body></html>`,{runScripts:"dangerously",pretendToBeVisual:true,url:"https://x.test/",
    beforeParse(w){ w.storage={get:async k=>{ if(!mem.has(k)) throw new Error("v"); return {key:k,value:mem.get(k)}; },set:async(k,v)=>{mem.set(k,v);return{key:k,value:v};}};
      if(comPonte) w.TreinoPonte=ponte; }});
  return {w:dom.window,enviados,ponte};
}
const ler=()=>JSON.parse(mem.get("treino:v1"));
const MIN=60000;
const msg=(a,o)=>a.ponte.onmessage({data:JSON.stringify(o)});
(async()=>{
  console.log("== treino de 90 min, relógio lendo 1 vez por segundo ==");
  const start=Date.now()-95*MIN;
  mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],sessions:[],cardio:[],medidas:[],meta:{semResumo:true},
    routines:[{id:"r1",name:"Legs",items:[{exId:"supino_reto_com_barra",sets:3,reps:"8-12",rest:90}]}],
    active:{routineId:"r1",name:"Legs",start,entries:[{exId:"supino_reto_com_barra",rest:90,reps:"",note:"",maquina:"",
      sets:[{w:"80",r:"10",done:true,ts:start+10*MIN},{w:"80",r:"10",done:true,ts:start+50*MIN},{w:"80",r:"9",done:true,ts:start+88*MIN}]}]}}));
  let a=app(true); await esperar(300);
  const listas0=a.enviados.filter(m=>m.t==="exercicios").length;
  for(let lote=0; lote<360; lote++){
    const itens=[]; for(let k=0;k<15;k++){ const sg=lote*15+k; itens.push({timestamp:start+sg*1000, bpm:Math.round(120+20*Math.sin(sg/300))}); }
    msg(a,{t:"fc",itens});
  }
  await esperar(600);
  let s=ler();
  t(s.active.fc.length>=1070 && s.active.fc.length<=1081,"guarda 1 leitura a cada 5 s (~1080): "+s.active.fc.length);
  t(a.enviados.filter(m=>m.t==="exercicios").length===listas0,"lotes de FC não reenviam a lista de exercícios ao relógio");
  t(JSON.stringify(s).length<200000,"estado salvo continua leve: "+JSON.stringify(s).length+" bytes");

  console.log("== água pelo widget no meio do treino ==");
  msg(a,{t:"agua",itens:[{uuid:"w1",ml:500,timestamp:Date.now()-2000}]}); await esperar(500);
  s=ler(); t(s.agua.length===1 && s.active && s.active.entries[0].sets.length===3,"água entra e o treino continua intacto");

  console.log("== concluir ==");
  clique(a.w,'[data-act="retomar"]'); await esperar(80); clique(a.w,'[data-act="finish"]'); await esperar(700);
  s=ler(); const se=s.sessions[0];
  const ult=se.fc.p[se.fc.p.length-1][0];
  t(ult>=5370 && ult<=5400,"gráfico cobre os 90 min (último ponto em "+Math.round(ult/60)+" min)");
  t(se.fc.p.length>=265 && se.fc.p.length<=271,"1 ponto a cada 20 s: "+se.fc.p.length);
  t(a.w.document.querySelectorAll("#float svg circle").length===3,"3 séries marcadas no gráfico");
  t(se.fc.x===140 && se.fc.n===100,"máx 140 e mín 100: "+se.fc.x+"/"+se.fc.n);
  msg(a,{t:"fc",itens:[{timestamp:Date.now(),bpm:100}]}); await esperar(400);
  t(ler().active===null,"FC depois de concluir é ignorada (não recria treino)");

  console.log("== widget reenviando depois de reabrir o app ==");
  a=app(true); await esperar(300);
  msg(a,{t:"agua",itens:[{uuid:"w1",ml:500,timestamp:Date.now()-2000}]}); await esperar(500);
  t(ler().agua.length===1,"mesmo uuid depois de reabrir não duplica");
  t(a.enviados.filter(m=>m.t==="confirmar").pop().uuids.includes("w1"),"e é confirmado de novo, para sair da fila da casca");

  console.log("== virada de dia ==");
  const D0=a.w.Date; let desloc=0;
  class D extends D0 { constructor(...x){ if(x.length) super(...x); else super(D0.now()+desloc); } static now(){ return D0.now()+desloc; } }
  a.w.Date=D;
  const hoje0=a.enviados.filter(m=>m.t==="aguaHoje").pop();
  t(hoje0 && hoje0.ml===500,"antes da meia-noite: 500 ml");
  desloc=24*3600000;
  Object.defineProperty(a.w.document,"visibilityState",{value:"visible",configurable:true});
  a.w.document.dispatchEvent(new a.w.Event("visibilitychange")); await esperar(100);
  const hoje1=a.enviados.filter(m=>m.t==="aguaHoje").pop();
  t(hoje1 && hoje1.ml===0 && hoje1.dia!==hoje0.dia,"ao voltar no dia seguinte, o widget recebe 0 ml e o dia novo");
  a.w.Date=D0;

  console.log("== totais das refeições ==");
  const agora=Date.now();
  mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],sessions:[],cardio:[],medidas:[],routines:[],active:null,meta:{aba:"dieta"},
    refeicoes:[{id:"a",t:agora,nome:"Açaí"},{id:"b",t:agora,nome:"Pizza"}]}));
  a=app(false); await esperar(300);
  t(!txt(a.w).includes("0 kcal") && !txt(a.w).includes("P 0"),"só texto: sem '0 kcal'");
  mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],sessions:[],cardio:[],medidas:[],routines:[],active:null,meta:{aba:"dieta"},
    refeicoes:[{id:"a",t:agora,nome:"Açaí"},{id:"b",t:agora,nome:"Frango",kcal:400,p:40}]}));
  a=app(false); await esperar(300);
  const tx=txt(a.w);
  t(tx.includes("400 kcal") && tx.includes("P 40") && !tx.includes("C 0") && tx.includes("Algumas refeições sem calorias"),"misto: 400 kcal, P 40, sem C/G zerados e com aviso");
  console.log("== Enter no campo de água ==");
  const campo=a.w.document.querySelector("#aguaOutro"); campo.value="250";
  campo.dispatchEvent(new a.w.KeyboardEvent("keydown",{key:"Enter",bubbles:true})); await esperar(500);
  t(ler().agua && ler().agua.length===1 && ler().agua[0].ml===250,"Enter adiciona 250 ml");
  console.log("== widget de refeição livre ==");
  mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],sessions:[],cardio:[],medidas:[],routines:[],active:null,meta:{},refeicoes:[{id:"l",t:Date.now(),nome:"Pizza",livre:true}]}));
  a=app(true); await esperar(300);
  let lv=a.enviados.filter(m=>m.t==="livresSemana").pop();
  t(lv && lv.n===1 && lv.limite===2 && new Date(lv.semana+"T12:00").getDay()===1,"widget recebe 1 de 2 e a segunda-feira da semana");
  msg(a,{t:"abrir",tela:"refeicaoLivre"}); await esperar(200);
  const nm=a.w.document.querySelector("#rNome");
  t(nm && a.w.document.querySelector('[data-act="refLivre"]').getAttribute("aria-pressed")==="true","toque no widget abre o formulário já marcado");
  nm.value="Sorvete"; msg(a,{t:"abrir",tela:"refeicaoLivre"}); await esperar(150);
  t(a.w.document.querySelector("#rNome").value==="Sorvete","segundo toque não apaga o que foi digitado");
  clique(a.w,'[data-act="salvarRef"]'); await esperar(500);
  t(a.enviados.filter(m=>m.t==="livresSemana").pop().n===2,"ao salvar, o widget recebe 2");
  msg(a,{t:"abrir",tela:"outra"}); await esperar(100); t(!a.w.document.querySelector("#rNome"),"tela desconhecida é ignorada");
  fim();
})();
