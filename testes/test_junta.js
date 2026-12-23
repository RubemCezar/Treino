// dados gravados pela versão publicada em 21/12 continuam valendo
const {build,esperar,txt,mem,t,fim}=require("./harness.js");
(async()=>{
  const agora=Date.now();
  mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],cardio:[],medidas:[],routines:[],agua:[{id:"a",ml:500,t:agora}],
    sessions:[{id:"s",name:"Push A",start:agora-3600000,end:agora-60000,fcMedia:131,fcMax:158,fcMin:90,entries:[]}],
    active:{name:"Treino",start:agora-60000,entries:[],fc:[{t:agora-20000,bpm:120},{t:agora-10000,bpm:130}]},
    meta:{aba:"dieta",aguaMeta:4000,aguaRelogio:["x"]}}));
  const w=build(true).window; await esperar(300);
  t(txt(w).includes("de 4 L"),"meta de água mantida");
  t(txt(w).includes("Água nos últimos 7 dias") && txt(w).includes("500 ml"),"água e 7 dias");
  w.dispatchEvent(new w.Event("pagehide")); await esperar(100);
  w.document.querySelector('[data-act="nav"][data-v="historico"]').dispatchEvent(new w.MouseEvent("click",{bubbles:true})); await esperar(500);
  t(txt(w).includes("♥ 131 (máx 158) bpm"),"FC antiga aparece no histórico");
  const d=JSON.parse(mem.get("treino:v1"));
  t(Array.isArray(d.active.fc[0]) && d.active.fc.length===2 && d.sessions[0].fcMedia===131,"leituras convertidas e FC preservada");
  t(d.meta.dieta.metaAgua===4000 && !("aguaMeta" in d.meta),"meta migrada");
  fim();
})();
