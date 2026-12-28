// revisão do "Retomar treino" e da série anterior de qualquer dia: casos que quebravam
const {build,esperar,clique,txt,mem,t,fim}=require("./harness.js");
const H=3600000, EX="supino_reto_com_barra";
const base=extra=>Object.assign({custom:[],sessions:[],cardio:[],medidas:[],active:null,meta:{aba:"treinar",modo:"foco"},
  programas:[{id:"p",nome:"A"},{id:"p2",nome:"B"}],progAtivo:"p",routines:[
    {id:"r",name:"Push A",programa:"p",items:[{exId:EX,sets:3,reps:"8",rest:90}]},
    {id:"q",name:"Push B",programa:"p",items:[{exId:EX,sets:3,reps:"8",rest:90}]}]},extra||{});
const sess=(id,rot,nome,fimHa,sets,mais)=>Object.assign({id,routineId:rot,programa:"p",name:nome,start:Date.now()-fimHa-H,end:Date.now()-fimHa,
  entries:[Object.assign({exId:EX,note:"",maquina:"",sets:sets.map(([w,r])=>({w,r,done:true,ts:Date.now()-fimHa-60000}))},(mais||{}).en)]},(mais||{}).se);
(async()=>{
  let w; const I=x=>w.__i(x);
  const abrir=async d=>{ if(w) w.close(); mem.clear(); mem.set("treino:v1",JSON.stringify(base(d))); w=build(true).window; await esperar(300); };
  const salvar=()=>{ w.dispatchEvent(new w.Event("pagehide")); return JSON.parse(mem.get("treino:v1")); };

  // 1) carga com duas casas
  await abrir({sessions:[sess("a","r","Push A",60000,[[31.25,8]])]});
  I('retomarTreino("a"); finish()');
  t(salvar().sessions[0].entries[0].sets[0].w===31.25,"31,25 kg continua 31,25 (viu "+salvar().sessions[0].entries[0].sets[0].w+")");
  I('resumoFC=null; newSession(S.routines[0])');
  t(I('S.active.entries[0].sets[0].sug.w')==="31,25","sugestão não arredonda (viu "+I('S.active.entries[0].sets[0].sug.w')+")");
  t(/8×31,25/.test(txt(w)),"coluna última mostra 31,25");

  // 2) máquina que ele apagou não volta
  await abrir({sessions:[sess("v","r","Push A",100*H,[[50,8]],{en:{maquina:"X"}}),sess("a","r","Push A",60000,[[60,8]])]});
  I('retomarTreino("a")'); t(I('S.active.entries[0].maquina')==="","máquina em branco continua em branco");

  // 3) pausa longa não vira duração
  await abrir({sessions:[sess("a","r","Push A",5*H,[[60,8]])]});
  const fimAntes=I('S.sessions[0].end');
  I('retomarTreino("a")');
  t(!/6h0/.test(txt(w)),"cronômetro do topo não conta a pausa");
  I('Object.assign(S.active.entries[0].sets[1],{w:"60",r:"7",done:true,ts:Date.now()}); finish()');
  let s=salvar().sessions[0];
  t(s.entries[0].sets.length===2 && s.end-fimAntes<10*60000 && s.end>=fimAntes,"série esquecida 5 h depois não vira treino de 6 h (viu "+Math.round((s.end-s.start)/60000)+" min)");
  const e2=s.end; I('retomarTreino("a"); finish()');
  t(salvar().sessions[0].end===e2,"retomar de novo sem nada novo não mexe no fim");

  // 4) batimentos idênticos se nada mudou, mesmo repetindo
  const fc={m:120,x:170,n:80,p:[[10,100],[30,140],[3590,130]]};
  await abrir({sessions:[sess("a","r","Push A",60000,[[60,8]],{se:{fc}})]});
  I('retomarTreino("a"); finish(); retomarTreino("a"); finish()');
  t(JSON.stringify(salvar().sessions[0].fc)===JSON.stringify(fc),"batimentos iguais depois de retomar duas vezes");

  // 5) com o treino retomado: não dá para apagar exercício/programa que ele usa, e mover o dia leva junto
  await abrir({custom:[{id:"meu",name:"Meu ex",muscle:"Peito"}],sessions:[sess("a","r","Push A",60000,[[60,8]],{en:{exId:"meu"}})]});
  I('retomarTreino("a")');
  t(I('usoDoExercicio("meu").treinos')===1,"exercício do treino retomado conta como usado");
  I('naSessao=false; moverRot="r"; render()'); clique(w,'[data-act="moverPara"][data-id="p2"]'); await esperar(50);
  I('finish()'); t(salvar().sessions[0].programa==="p2","mover o dia no meio leva o treino (viu "+salvar().sessions[0].programa+")");

  // 6) backup no meio do treino retomado e restauração
  await abrir({sessions:[sess("a","r","Push A",60000,[[60,8]])]});
  I('retomarTreino("a")'); const bk=I('backupText()');
  await abrir(); w.__bk=bk; I('importFromText(window.__bk)');
  t(I('S.active && S.active.original.id')==="a","backup leva o treino retomado");
  I('S.active.entries=S.active.entries'); I('naSessao=true; view="treinar"; render()');
  clique(w,'[data-act="cancelWorkout"]'); await esperar(60);
  t(/séries? nova/i.test(txt(w)),"aviso diz o que acontece com as séries novas");
  clique(w,'[data-act="dlgSim"]'); await esperar(60);
  t(salvar().sessions.length===1,"desfazer depois de restaurar devolve o treino");

  // 7) card aberto ao concluir não fica aberto na aba Treino
  I('retomarTreino("a"); finish(); resumoFC=null; render()');
  t(w.document.querySelector('[data-act="retomarConcluido"]'),"botão à vista ao concluir");
  clique(w,'[data-act="nav"][data-v="treinar"]'); await esperar(60);
  t(!w.document.querySelector('[data-act="openSession"][aria-expanded="true"]'),"Feitos recentemente continua recolhido");

  // 8) série anterior: qualquer dia, com origem; treino feito hoje; máquina de origem
  await abrir({sessions:[sess("a","r","Push A",100*H,[[9,10]]),sess("b","q","Push B",50*H,[[13,7]],{en:{maquina:"Cross 2"}})]});
  I('newSession(S.routines[0])');
  t(I('S.active.entries[0].sets[0].sug.w')==="13","Push A sugere os 13 kg do Push B");
  t(/última vez: Push B/.test(txt(w)),"diz de onde veio");
  t(/Cross 2/.test(txt(w)),"e em qual máquina foi");
  await abrir({sessions:[sess("b","q","Push <b>B",60000,[[13,7]])]});
  I('newSession(S.routines[0])');
  t(/Push <b>B, (hoje|ontem)/.test(txt(w)),"nome escapado e 'hoje' em minúscula");
  const cp=w.document.querySelector('[data-e="0"][data-s="0"][data-f="w"]'); cp.value="-3"; cp.dispatchEvent(new w.Event("input",{bubbles:true}));
  t(I('S.active.entries[0].sets[0].w')==="3","carga negativa não entra");
  t(/Descartar treino/.test(txt(w)),"treino comum: Descartar treino");
  await abrir({sessions:[sess("a","r","Push A",60000,[[60,8]])]}); I('retomarTreino("a")');
  t(/Desfazer retomada/.test(txt(w)) && !/Descartar treino/.test(txt(w)),"retomado: Desfazer retomada");
  fim();
})();
