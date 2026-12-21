const fs=require("fs"),path=require("path"),{JSDOM}=require("jsdom");
const {esperar,clique,mem,t,fim}=require("./harness.js");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
function app(comPonte){
  const enviados=[]; const ponte={postMessage:m=>enviados.push(JSON.parse(m)),onmessage:null};
  const dom=new JSDOM(`<!doctype html><html><head></head><body>${html}</body></html>`,{runScripts:"dangerously",pretendToBeVisual:true,url:"https://x.test/",
    beforeParse(w){ w.storage={get:async k=>{ if(!mem.has(k)) throw new Error("v"); return {key:k,value:mem.get(k)}; },set:async(k,v)=>{mem.set(k,v);return{key:k,value:v};}};
      if(comPonte) w.TreinoPonte=ponte; }});
  return {w:dom.window,enviados,ponte};
}
const MIN=60000;
function seed(start,extraSets){
  mem.clear();
  mem.set("treino:v1",JSON.stringify({custom:[],sessions:[],cardio:[],medidas:[],meta:{semResumo:true},
    routines:[{id:"r1",name:"Push",items:[{exId:"supino_reto_com_barra",sets:3,reps:"8-12",rest:90}]}],
    active:{routineId:"r1",name:"Push",start,entries:[{exId:"supino_reto_com_barra",rest:90,reps:"",note:"",maquina:"",
      sets:[{w:"40",r:"12",done:true,tipo:"A",ts:start+2*MIN},{w:"80",r:"10",done:true,ts:start+5*MIN},{w:"80",r:"10",done:true,ts:start+12*MIN}].concat(extraSets||[])}]}}));
}
const ler=()=>JSON.parse(mem.get("treino:v1"));
async function concluir(a){ clique(a.w,'[data-act="retomar"]'); await esperar(80); clique(a.w,'[data-act="finish"]'); await esperar(700); }
(async()=>{
  console.log("== recebendo leituras ==");
  let start=Date.now()-30*MIN; seed(start);
  let a=app(true); await esperar(300);
  const manda=itens=>a.ponte.onmessage({data:JSON.stringify({t:"fc",itens})});
  const lote=[]; for(let i=0;i<=150;i++) lote.push({timestamp:start+i*10000,bpm:Math.round(125+25*Math.sin(i/10))});
  manda(lote); await esperar(500);
  let s=ler();
  t(Array.isArray(s.active.fc) && s.active.fc.length===151,"guarda as 151 leituras válidas");
  manda([{timestamp:start+10000,bpm:90}]); manda([{timestamp:start-60*MIN,bpm:100},{timestamp:Date.now()+9e6,bpm:100},{timestamp:start+MIN+1,bpm:20},{timestamp:start+MIN+2,bpm:300},{timestamp:"x",bpm:100},null,{bpm:100}]); await esperar(500);
  s=ler(); t(s.active.fc.length===151,"duplicada, fora do treino, bpm absurdo e lixo são ignorados");
  t(s.active.fc.every((q,i,arr)=>i===0||arr[i-1][0]<=q[0]),"leituras ficam em ordem");
  a.ponte.onmessage({data:"lixo"}); a.ponte.onmessage({data:JSON.stringify({t:"fc",itens:null})}); await esperar(50);
  t(true,"mensagem malformada não quebra");

  console.log("== concluir ==");
  await concluir(a);
  s=ler(); const se=s.sessions[0];
  t(se && se.fc && se.fc.p.length>=70 && se.fc.p.length<=80,"~1 ponto a cada 20 s (≈75): "+(se&&se.fc&&se.fc.p.length));
  t(se.fc.m>=118 && se.fc.m<=132,"média plausível: "+se.fc.m);
  t(se.fc.x===150 && se.fc.n>=100 && se.fc.n<=101,"máxima e mínima das leituras: "+se.fc.x+"/"+se.fc.n);
  t(se.fc.p[0][0]===10 && se.fc.p.every(q=>q[0]>=0 && q[1]>=30),"pontos em segundos desde o início");
  t(se.entries[0].sets.every(x=>Number.isFinite(x.ts)),"séries guardam a hora");
  const ov=a.w.document.querySelector('[data-act="fecharResumoFC"]');
  t(!!ov,"abre a tela de FC ao concluir");
  const tx=a.w.document.querySelector("#float").textContent.replace(/\s+/g," ");
  t(tx.includes("Frequência cardíaca no treino") && tx.includes("média") && tx.includes("máxima") && tx.includes("mínima"),"tela mostra média, máxima e mínima");
  const svg=a.w.document.querySelector("#float svg");
  t(!!svg && svg.querySelector("polyline"),"tela tem o gráfico");
  t(svg.querySelectorAll("circle").length===2,"marca só as 2 séries válidas (aquecimento não): "+svg.querySelectorAll("circle").length);
  t(svg.querySelector("line[stroke-dasharray]"),"tem a linha tracejada da média");
  t(!tx.includes("NaN") && !tx.includes("undefined"),"sem NaN/undefined");
  clique(a.w,'.dialogo [data-act="fecharResumoFC"]'); await esperar(100);
  t(!a.w.document.querySelector(".dialogo"),"fecha a tela");
  const vv=a.w.document.querySelector("#view");
  t(vv.textContent.includes("Frequência cardíaca") && !!vv.querySelector("svg"),"histórico abre o card já com o gráfico");

  console.log("== backup ==");
  let copiado=null; Object.defineProperty(a.w.navigator,"clipboard",{value:{writeText:async x=>{copiado=x;}},configurable:true});
  clique(a.w,'[data-act="abrirConfig"]'); await esperar(50); clique(a.w,'[data-act="copyBackup"]'); await esperar(100);
  t(JSON.parse(copiado).data.sessions[0].fc.m===se.fc.m,"backup leva a FC");
  const bk=copiado;
  mem.clear(); a=app(false); await esperar(250);
  clique(a.w,'[data-act="abrirConfig"]'); await esperar(50); clique(a.w,'[data-act="pasteOpen"]'); await esperar(50);
  a.w.document.querySelector("#bkTa").value=bk; clique(a.w,'[data-act="pasteApply"]'); await esperar(300);
  t(ler().sessions[0].fc && ler().sessions[0].fc.p.length===se.fc.p.length,"restaurar mantém a FC");

  console.log("== sem leituras / poucas ==");
  start=Date.now()-30*MIN; seed(start); a=app(true); await esperar(300);
  await concluir(a); s=ler();
  t(s.sessions[0] && s.sessions[0].fc===undefined,"sem leituras: sessão sem fc");
  t(!a.w.document.querySelector(".dialogo"),"sem leituras: não abre tela de FC");
  seed(start); a=app(true); await esperar(300);
  a.ponte.onmessage({data:JSON.stringify({t:"fc",itens:[{timestamp:start+MIN,bpm:100}]})}); await esperar(400);
  await concluir(a); t(ler().sessions[0].fc===undefined,"1 leitura só: sem fc");

  console.log("== treino esquecido aberto ==");
  start=Date.now()-3*60*MIN; seed(start); a=app(true); await esperar(300);
  const l2=[]; for(let i=0;i<=170;i++) l2.push({timestamp:start+i*MIN,bpm:i<=12?110:190}); // depois da última série (12 min) tudo 190
  a.ponte.onmessage({data:JSON.stringify({t:"fc",itens:l2})}); await esperar(500);
  await concluir(a); s=ler();
  t(s.sessions[0].fc && s.sessions[0].fc.x===110,"leituras depois do fim ajustado do treino ficam de fora: "+(s.sessions[0].fc&&s.sessions[0].fc.x));

  console.log("== backup hostil ==");
  const ses=(id,fc)=>({id,routineId:"r1",name:"T"+id,start:Date.now()-9e6,end:Date.now()-8e6,entries:[{exId:"supino_reto_com_barra",sets:[{w:50,r:8,done:true}]}],fc});
  mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],cardio:[],medidas:[],meta:{},routines:[],active:null,sessions:[
    ses("a","texto"),ses("b",{m:"x",x:1,n:1,p:[]}),ses("c",{m:120,x:150,n:100,p:[[0,100]]}),ses("d",{m:120,x:150,n:100,p:[[0,100],[20,"a"],[40,9999],[60,130],[80,140]]}),ses("e",null)]}));
  a=app(false); await esperar(300);
  clique(a.w,'[data-act="nav"][data-v="historico"]'); await esperar(600);   // a navegação grava o estado já migrado
  s=ler(); const por=Object.fromEntries(s.sessions.map(x=>[x.id,x]));
  t(!por.a.fc && !por.b.fc && !por.c.fc && !por.e.fc,"fc quebrada é descartada");
  t(por.d.fc && por.d.fc.p.length===3,"pontos ruins saem, bons ficam");
  for(const id of ["a","b","c","d","e"]){ clique(a.w,`[data-act="openSession"][data-id="${id}"]`); await esperar(60); }
  t(!a.w.document.querySelector("#view").textContent.includes("NaN"),"histórico com fc hostil não quebra nem mostra NaN");
  fim();
})();
