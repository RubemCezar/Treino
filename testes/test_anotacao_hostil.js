// revisão da anotação fixa: casos que podiam perder ou ressuscitar a anotação
const {build,esperar,digitar,mem,t,fim}=require("./harness.js");
const H=36e5, ANTES=Date.UTC(2026,11,20), DEPOIS=Date.UTC(2027,0,10);
const se=(id,start,entries,end)=>({id,routineId:"r1",programa:"p",name:"A",start,end:end||start+H,entries});
const ent=(exId,note)=>({exId,note,maquina:"",sets:[{w:10,r:10,done:true}]});
const item=exId=>({exId,sets:2,reps:"",rest:90});
(async()=>{
  let w; const I=x=>w.__i(x);
  const abrir=async (d,agora)=>{ if(w) w.close(); mem.clear(); mem.set("treino:v1",JSON.stringify(Object.assign({custom:[],cardio:[],medidas:[],active:null,meta:{aba:"treinar",modo:"foco"},
      programas:[{id:"p",nome:"A"}],progAtivo:"p",routines:[{id:"r1",name:"A",programa:"p",items:[item("supino_reto"),item("crucifixo")]}],sessions:[]},d)));
    w=build(true).window; await esperar(300); w.__i(`{ let r=${agora||DEPOIS}; Date.now=()=>r+=1000; }`); };
  const nota=i=>I(`S.active.entries[${i||0}].note`);
  const iniciar=()=>I("newSession(S.routines[0])");
  const feita=i=>I(`Object.assign(S.active.entries[${i||0}].sets[0],{w:"10",r:"10",done:true})`);
  const campo=i=>w.document.querySelector(`[data-note="${i||0}"]`);

  // 1) treino que já estava aberto na atualização: começou antes, terminou depois, campo vazio
  await abrir({sessions:[se("s1",ANTES,[ent("supino_reto","banco 3")]), se("s2",Date.UTC(2027,0,1,12),[ent("supino_reto","")],DEPOIS-H)]});
  iniciar(); t(nota()==="banco 3","treino aberto durante a atualização não apaga a anotação antiga ("+nota()+")");
  // 2) treino começado depois, com o campo apagado: apagou mesmo
  await abrir({sessions:[se("s1",ANTES,[ent("supino_reto","banco 3")]), se("s2",DEPOIS-5*H,[ent("supino_reto","")])]});
  iniciar(); t(nota()==="","apagada depois da mudança não volta");
  // 3) só espaços conta como vazia; espaços nas pontas saem; tipo errado de backup não quebra
  await abrir({sessions:[se("s1",DEPOIS-9*H,[ent("supino_reto","   "),ent("crucifixo","  pino 5 ")])]});
  iniciar(); t(nota(0)==="" && nota(1)==="pino 5","espaços ("+JSON.stringify([nota(0),nota(1)])+")");
  await abrir({sessions:[se("s1",DEPOIS-9*H,[ent("supino_reto",{a:1}),ent("crucifixo",5)])]});
  iniciar(); t(nota(0)==="" && nota(1)==="","anotação que não é texto é ignorada");
  // 4) mesmo exercício duas vezes no dia: editar qualquer um vale para os dois
  await abrir({routines:[{id:"r1",name:"A",programa:"p",items:[item("supino_reto"),item("supino_reto")]}],sessions:[se("s1",DEPOIS-9*H,[ent("supino_reto","banco 3")])]});
  iniciar(); I("focoIdx=1; render()"); digitar(w,campo(1),"banco 4");
  t(nota(0)==="banco 4","editar o segundo muda o primeiro"); feita(0); feita(1); I("finish()"); await esperar(30);
  iniciar(); t(nota(0)==="banco 4" && nota(1)==="banco 4","e vale no próximo");
  digitar(w,campo(0),""); feita(0); feita(1); I("finish()"); await esperar(30); iniciar();
  t(nota(0)==="" && nota(1)==="","apagar num só apaga de vez");
  // 5) texto perigoso e quebra de linha passam intactos
  const mal='"><img src=x onerror=alert(1)></textarea><b>x\nlinha 2';
  await abrir({sessions:[se("s1",DEPOIS-9*H,[ent("supino_reto",mal)])]});
  iniciar(); await esperar(30);
  t(campo().tagName==="TEXTAREA" && campo().value===mal && !w.document.querySelector("#view img[src=x]"),"texto com HTML aparece como texto");
  // 6) exercício pulado mantém a anotação para a próxima
  await abrir({sessions:[se("s1",DEPOIS-9*H,[ent("supino_reto","banco 3"),ent("crucifixo","pino 5")])]});
  iniciar(); feita(0); I("finish()"); await esperar(30); iniciar();
  t(nota(1)==="pino 5","pular o exercício não perde a anotação");
  // 7) retomar: a anotação escrita volta, e a do exercício que faltava também
  await abrir({sessions:[se("s1",DEPOIS-9*H,[ent("supino_reto","banco 3"),ent("crucifixo","pino 5")])]});
  iniciar(); digitar(w,campo(),"banco 7"); feita(0); I("finish()"); await esperar(30);
  I("retomarTreino(S.sessions[S.sessions.length-1].id)");
  t(I("S.active.entries.map(e=>e.note).join('|')")==="banco 7|pino 5","retomar mantém as anotações ("+I("S.active.entries.map(e=>e.note).join('|')")+")");
  // 8) seta do teclado dentro da anotação não troca de exercício
  campo().focus(); w.document.activeElement.dispatchEvent(new w.KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}));
  t(I("focoIdx")===0 || I("S.active.entries.length")===1,"seta dentro do campo fica no campo ("+I("focoIdx")+")");
  // 9) escrita sem marcar série: concluir, descartar e reabrir o app mantêm
  await abrir({});
  iniciar(); I("focoIdx=1; render()"); digitar(w,campo(1),"pino 8"); feita(0); I("finish()"); await esperar(30); iniciar();
  t(nota(1)==="pino 8","anotação de exercício sem série marcada fica");
  digitar(w,campo(0),"banco 2"); I("S.active=null; save()"); iniciar();
  t(nota(0)==="banco 2","descartar o treino não perde a anotação");
  w.dispatchEvent(new w.Event("pagehide")); w.close(); w=build(true).window; await esperar(300);
  t(nota(0)==="banco 2" && nota(1)==="pino 8","reabrir no meio do treino mantém");
  // 10) backup leva e devolve; apagar o treino do histórico não apaga a anotação
  const bk=I("backupText()"); I("S.sessions=[]; guardarNota('crucifixo',''); importFromText("+JSON.stringify(bk)+")");
  t(I("S.notas.crucifixo")==="pino 8","backup restaura a anotação");
  I("S.sessions=[]; S.active=null"); iniciar(); t(nota(1)==="pino 8","não depende do histórico");
  // 11) treino livre: exercício adicionado traz a anotação; nome estranho não quebra
  I("newSession(null); S.active.entries.push({exId:'crucifixo',rest:90,reps:'',note:notaDoEx('crucifixo'),maquina:'',sets:novasSeries('crucifixo')})");
  t(nota(0)==="pino 8" && I("notaDoEx('constructor')")==="","treino livre e chave herdada");
  // 12) S.notas corrompido no backup
  await abrir({notas:{supino_reto:5,crucifixo:"  ",puxada_pegada_neutra:"fechada"}});
  t(JSON.stringify(I("S.notas"))==='{"puxada_fechada":"fechada"}',"notas inválidas saem e nome antigo é convertido ("+JSON.stringify(I("S.notas"))+")");
  await abrir({notas:[],sessions:[se("s1",ANTES,[ent("supino_reto","banco 3")])]});
  t(I("S.notas.supino_reto")==="banco 3","notas em formato errado: refaz pelo histórico");
  fim();
})();
