// Prancha registrada por tempo, com cronômetro
const {build,esperar,clique,txt,mem,t,fim}=require("./harness.js");
(async()=>{
  mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],cardio:[],medidas:[],active:null,meta:{aba:"treinar"},
    programas:[{id:"p",nome:"A"}],progAtivo:"p",routines:[{id:"r",name:"Core",programa:"p",items:[{exId:"prancha",sets:2,reps:"8-12",rest:0}]}],
    sessions:[{id:"s",routineId:"r",programa:"p",name:"Core",start:1,end:2,entries:[{exId:"prancha",sets:[{w:0,r:30,done:true}]}]}]}));
  const w=build(true).window; await esperar(300);
  const $=s=>w.document.querySelector(s);
  clique(w,'[data-act="start"][data-id="r"]'); await esperar(200);
  t(txt(w).includes("segundos") && !$('[data-f="w"]') && !!$('[data-act="cron"]'),"sem carga, com cronômetro");
  t(txt(w).includes("recorde 30 s"),"recorde pelo tempo");
  t($('[data-f="r"]').placeholder==="30","sugere o tempo anterior, não a meta de reps");
  let agora=w.Date.now(); const real=w.Date.now; w.Date.now=()=>agora;
  clique(w,'[data-act="cron"][data-j="0"]'); await esperar(50); agora+=45000; await esperar(400);
  t($('[data-cron="0-0"]').textContent.includes("45 s"),"mostra o tempo correndo");
  clique(w,'[data-act="cron"][data-j="0"]'); await esperar(100);
  t($('[data-f="r"]').value==="45","parar preenche os segundos");
  w.Date.now=real;
  clique(w,'[data-act="check"][data-j="0"]'); await esperar(200);
  t(txt(w).includes("recorde pessoal"),"45 s é recorde");
  fim();
})();
