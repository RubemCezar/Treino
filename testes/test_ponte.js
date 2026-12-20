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
const seed=()=>{ mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],sessions:[],cardio:[],active:null,meta:{semResumo:true},
  routines:[{id:"r1",name:"Push",items:[{exId:"supino_reto_com_barra",sets:3,reps:"8-12",rest:90},{exId:"elevacao_lateral",sets:3,reps:"12",rest:60}]}]})); };
(async()=>{
  console.log("== sem ponte (PWA): nada acontece ==");
  seed(); let a=app(false); await esperar(250);
  t(a.w.document.querySelector("#view").textContent.includes("Push"),"app abre normal sem ponte");
  clique(a.w,'[data-act="start"]'); await esperar(100);
  t(a.enviados.length===0,"nada é enviado sem ponte");

  console.log("== com ponte ==");
  seed(); a=app(true); await esperar(250);
  t(a.enviados.some(m=>m.t==="pronto"),"avisa 'pronto' ao abrir");
  let l=a.enviados.filter(m=>m.t==="exercicios").pop();
  t(l && l.ativo===false && l.lista.length===0,"sem treino: lista vazia e ativo=false");
  clique(a.w,'[data-act="start"]'); await esperar(600);
  l=a.enviados.filter(m=>m.t==="exercicios").pop();
  t(l.ativo===true && l.treino==="Push" && l.lista.length===2,"treino iniciado: manda 2 exercícios");
  t(l.lista[0].id==="supino_reto_com_barra" && l.lista[0].descansoSeg===90 && l.lista[0].total===3 && l.lista[0].feitas===0,"campos do exercício corretos");

  const agora=Date.now();
  const manda=itens=>a.ponte.onmessage({data:JSON.stringify({t:"series",itens})});
  manda([{uuid:"u1",exId:"supino_reto_com_barra",exercicio:"x",cargaKg:80,reps:10,timestamp:agora}]); await esperar(600);
  let c=a.enviados.filter(m=>m.t==="confirmar").pop();
  t(c && c.uuids.includes("u1"),"série aplicada é confirmada");
  l=a.enviados.filter(m=>m.t==="exercicios").pop();
  t(l.lista[0].feitas===1,"lista reflete a série feita");
  const salvo=JSON.parse(mem.get("treino:v1"));
  const st=salvo.active.entries[0].sets[0];
  t(st.done===true && st.w==="80" && st.r==="10","série preenchida e marcada (80 x 10)");
  t(salvo.meta.serieRelogio.includes("u1"),"uuid registrado para não duplicar");
  t(!a.w.document.querySelector(".rest"),"não inicia o descanso da página");

  const n0=a.enviados.filter(m=>m.t==="confirmar").length;
  manda([{uuid:"u1",exId:"supino_reto_com_barra",cargaKg:80,reps:10,timestamp:agora}]); await esperar(200);
  const salvo2=JSON.parse(mem.get("treino:v1"));
  t(salvo2.active.entries[0].sets.filter(s=>s.done).length===1,"duplicada não vira outra série");
  t(a.enviados.filter(m=>m.t==="confirmar").length===n0+1,"duplicada é confirmada de novo");

  manda([{uuid:"u2",exId:"exercicio_que_nao_esta",cargaKg:10,reps:10,timestamp:agora}]); await esperar(200);
  c=a.enviados.filter(m=>m.t==="confirmar").pop();
  t(!c.uuids.includes("u2"),"exercício fora do treino fica na fila (não confirma)");
  manda([{uuid:"u3",exId:"supino_reto_com_barra",cargaKg:80,reps:10,timestamp:agora-3600000}]); await esperar(200);
  c=a.enviados.filter(m=>m.t==="confirmar").pop();
  t(!c.uuids.includes("u3"),"série anterior ao treino fica na fila");
  manda(null); manda([null,{}]); a.ponte.onmessage({data:"lixo"}); await esperar(100);
  t(true,"mensagens malformadas não quebram");

  console.log("== sem treino em andamento ==");
  seed(); a=app(true); await esperar(250);
  a.ponte.onmessage({data:JSON.stringify({t:"series",itens:[{uuid:"z",exId:"supino_reto_com_barra",cargaKg:50,reps:8,timestamp:Date.now()}]})}); await esperar(150);
  t(!a.enviados.some(m=>m.t==="confirmar"),"sem treino: não confirma, fica na fila");
  fim();
})();
