// retomar o último treino concluído sem querer
const {build,esperar,clique,txt,mem,t,fim}=require("./harness.js");
const base=extra=>Object.assign({custom:[],sessions:[],cardio:[],medidas:[],active:null,meta:{aba:"treinar",modo:"foco"},
  programas:[{id:"p",nome:"A"}],progAtivo:"p",routines:[{id:"r",name:"Push",programa:"p",items:[
    {exId:"supino_reto_com_barra",sets:3,reps:"8",rest:90},{exId:"crucifixo_com_halteres",sets:2,reps:"10",rest:90}]}]},extra||{});
(async()=>{
  mem.clear(); mem.set("treino:v1",JSON.stringify(base()));
  let w=build(true).window; await esperar(300);
  const salvar=()=>{ w.dispatchEvent(new w.Event("pagehide")); return JSON.parse(mem.get("treino:v1")); };
  const I=x=>w.__i(x);
  I('newSession(S.routines[0])');
  I('Object.assign(S.active.entries[0].sets[0],{w:"40",r:"8",done:true,ts:Date.now()}); S.active.start-=600000; finish()'); await esperar(100);
  const orig=salvar().sessions[0];
  I('resumoFC=null; render()');
  t(w.document.querySelector('[data-act="retomarConcluido"]'),"botão aparece no card recém-concluído");
  clique(w,'[data-act="retomarConcluido"]'); await esperar(200);
  let S=salvar();
  t(S.sessions.length===0,"sai do histórico enquanto aberto");
  t(S.active && S.active.start===orig.start,"mantém o início");
  t(S.active.entries.length===2,"volta o exercício que não tinha sido feito");
  const s0=S.active.entries[0].sets;
  t(s0.length===3 && s0[0].done && s0[0].w==="40" && !s0[1].done,"série feita e as que faltavam");
  // fecha e reabre o app no meio
  w=build(true).window; await esperar(300);
  t(salvar().active.original.id===orig.id,"cópia sobrevive a reabrir");
  // concluir sem marcar nada: fica igual
  I('finish()'); await esperar(100); S=salvar();
  t(S.sessions.length===1 && S.sessions[0].id===orig.id && S.sessions[0].end===orig.end && S.sessions[0].entries[0].sets.length===1,"sem séries novas fica como estava");
  // continuar de verdade
  I(`retomarTreino("${orig.id}")`);
  I('Object.assign(S.active.entries[1].sets[0],{w:"12",r:"10",done:true,ts:Date.now()+5}); finish()'); await esperar(100); S=salvar();
  t(S.sessions.length===1 && S.sessions[0].id===orig.id && S.sessions[0].entries.length===2 && S.sessions[0].end>orig.end,"um só treino, com as séries novas");
  // descartar devolve o original
  const antes=JSON.stringify(S.sessions[0]);
  I(`retomarTreino("${orig.id}")`); I('render()');
  clique(w,'[data-act="cancelWorkout"]'); await esperar(100);
  t(txt(w).includes("Desfazer a retomada?"),"confirmação própria");
  clique(w,'[data-act="dlgSim"]'); await esperar(150); S=salvar();
  t(!S.active && S.sessions.length===1 && JSON.stringify(S.sessions[0])===antes,"descartar mantém o treino");
  // frequência cardíaca: preserva máxima e mínima
  I('S.sessions[0].fc={m:120,x:170,n:80,p:[[10,100],[30,140]]}');
  I(`retomarTreino("${orig.id}")`); I('finish()'); S=salvar();
  t(S.sessions[0].fc && S.sessions[0].fc.x===170 && S.sessions[0].fc.n===80,"batimentos mantidos");
  // só o último, e só por 12 h
  I('S.sessions.push({id:"novo",name:"X",start:Date.now()-1000,end:Date.now(),entries:[]})');
  t(!I(`podeRetomar(S.sessions[0])`),"treino antigo não");
  I('S.sessions.pop(); S.sessions[0].end=Date.now()-13*3600000');
  t(!I(`podeRetomar(S.sessions[0])`),"depois de 12 h não");
  fim();
})();
