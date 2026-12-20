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
const base={custom:[],cardio:[],active:null,meta:{semResumo:true,tema:"escuro"},
  routines:[{id:"r1",name:"Push",items:[{exId:"supino_reto_com_barra",sets:3,reps:"8-12",rest:90}]}]};
(async()=>{
  console.log("== sugestão para o relógio ==");
  mem.clear(); mem.set("treino:v1",JSON.stringify(Object.assign({},base,{sessions:[
    {id:"s1",routineId:"r1",name:"Push",start:Date.now()-864e5,end:Date.now()-864e5+3e6,entries:[{exId:"supino_reto_com_barra",sets:[{w:80,r:10,done:true}]}]}]})));
  let a=app(true); await esperar(250);
  clique(a.w,'[data-act="start"]'); await esperar(600);
  let l=a.enviados.filter(m=>m.t==="exercicios").pop();
  t(l.lista[0].sugCarga===80 && l.lista[0].sugReps===10,"manda sugestão 80 x 10 da última vez");
  mem.clear(); mem.set("treino:v1",JSON.stringify(Object.assign({},base,{sessions:[]})));
  a=app(true); await esperar(250); clique(a.w,'[data-act="start"]'); await esperar(600);
  l=a.enviados.filter(m=>m.t==="exercicios").pop();
  t(l.lista[0].sugCarga===0 && l.lista[0].sugReps===0,"sem histórico: sugestão 0");

  console.log("== cor do tema ==");
  t(a.enviados.some(m=>m.t==="tema" && m.cor==="#101318"),"manda a cor do tema escuro à casca");
  t(a.enviados.filter(m=>m.t==="tema").length===1,"cor não é reenviada à toa");

  console.log("== cardio do relógio ==");
  const agora=Date.now();
  const manda=itens=>a.ponte.onmessage({data:JSON.stringify({t:"cardios",itens})});
  manda([{uuid:"c1",tipo:"Corrida na rua",min:30,timestamp:agora-600000,fcMedia:150,fcMax:175,fcMin:90}]); await esperar(600);
  let s=JSON.parse(mem.get("treino:v1"));
  t(s.cardio.length===1 && s.cardio[0].tipo==="Corrida na rua" && s.cardio[0].min===30 && s.cardio[0].fcMedia===150 && s.cardio[0].fcMax===175,"cardio registrado com FC média e máxima");
  t(a.enviados.filter(m=>m.t==="confirmar").pop().uuids.includes("c1"),"cardio confirmado");
  manda([{uuid:"c1",tipo:"Corrida na rua",min:30,timestamp:agora-600000,fcMedia:150,fcMax:175}]); await esperar(200);
  s=JSON.parse(mem.get("treino:v1")); t(s.cardio.length===1,"duplicado não registra de novo");
  manda([{uuid:"c2",tipo:"Esteira",min:20,timestamp:agora,fcMedia:999,fcMax:10}]); await esperar(600);
  s=JSON.parse(mem.get("treino:v1")); const c2=s.cardio.find(c=>c.tipo==="Esteira");
  t(c2 && c2.fcMedia===undefined && c2.fcMax===undefined,"FC implausível é descartada");
  manda([{uuid:"c3",tipo:"",min:0,timestamp:agora+9e9,fcMedia:120}]); await esperar(600);
  s=JSON.parse(mem.get("treino:v1")); const c3=s.cardio.find(c=>c.tipo==="Outro");
  t(c3 && c3.min===1 && c3.t<=Date.now(),"tipo vazio vira Outro, min mínimo 1, data futura limitada");
  manda([{uuid:"c4",tipo:"X",min:5,timestamp:"abc"}]); await esperar(200);
  t(a.enviados.filter(m=>m.t==="confirmar").pop().uuids.includes("c4") && !JSON.parse(mem.get("treino:v1")).cardio.some(c=>c.tipo==="X"),"sem horário válido: confirma sem registrar");
  manda(null); manda([null,{}]); await esperar(100); t(true,"malformado não quebra");

  console.log("== exibição e edição ==");
  clique(a.w,'[data-act="nav"][data-v="cardio"]'); await esperar(100);
  t(a.w.document.querySelector("#view").textContent.includes("♥ 150 (máx 175) bpm"),"Cardio mostra a FC");
  clique(a.w,'[data-act="editCardio"]'); await esperar(60);
  const ids=s.cardio.map(c=>c.id);
  clique(a.w,'[data-act="salvarCardio"]'); await esperar(300);
  s=JSON.parse(mem.get("treino:v1"));
  t(s.cardio.filter(c=>c.fcMedia>0).length>=2,"editar e salvar não apaga a FC");

  console.log("== backup antigo/hostil ==");
  mem.clear(); mem.set("treino:v1",JSON.stringify(Object.assign({},base,{sessions:[],cardio:[{id:"x",tipo:"Bike",min:20,t:Date.now()-1000,fcMedia:"abc",fcMax:5000},{id:"y",tipo:"Bike",min:20,t:Date.now()-2000,fcMedia:"140",fcMax:160}]})));
  a=app(false); await esperar(300);
  s=JSON.parse(mem.get("treino:v1"));
  clique(a.w,'[data-act="nav"][data-v="cardio"]'); await esperar(100);
  t(!a.w.document.querySelector("#view").textContent.includes("NaN"),"FC lixo não vira NaN");
  console.log("== sem ponte ==");
  t(a.enviados.length===0,"PWA: nada enviado");
  fim();
})();
