// observação por exercício no editor do dia
const {build,esperar,clique,digitar,txt,mem,t,fim}=require("./harness.js");
(async()=>{
  mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],sessions:[],cardio:[],medidas:[],active:null,meta:{aba:"treinar",modo:"foco"},
    programas:[{id:"p",nome:"A"}],progAtivo:"p",routines:[{id:"r",name:"Push",programa:"p",items:[{exId:"supino_reto_com_barra",sets:3,reps:"8",rest:90}]}]}));
  let w=build(true).window; await esperar(300);
  const $=s=>w.document.querySelector(s);
  const salvar=()=>{ w.dispatchEvent(new w.Event("pagehide")); return JSON.parse(mem.get("treino:v1")); };
  const abrirEditor=async()=>{ clique(w,'[data-act="abrirRotina"]'); await esperar(150); clique(w,'[data-act="editRoutine"]'); await esperar(150); };
  await abrirEditor();
  t($('[data-f="obs"]'),"campo no editor");
  digitar(w,$('[data-f="obs"]'),"banco no 3 <b>x</b>"); await esperar(100);
  t(salvar().routines[0].items[0].obs==="banco no 3 <b>x</b>","salva no dia");
  clique(w,'[data-act="saveRoutine"]'); await esperar(200);
  clique(w,'[data-act="start"]'); await esperar(300);
  t(txt(w).includes("📌 banco no 3 <b>x</b>"),"aparece no treino, sem virar HTML");
  t(salvar().active.entries[0].obs==="banco no 3 <b>x</b>","continua no treino em andamento");
  w=build(true).window; await esperar(300);
  if($('[data-act="retomar"]')){ clique(w,'[data-act="retomar"]'); await esperar(200); }
  t(txt(w).includes("📌 banco no 3"),"continua após reabrir");
  fim();
})();
