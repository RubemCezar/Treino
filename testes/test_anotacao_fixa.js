// a anotação do exercício vale para os próximos treinos (em qualquer dia) até ser mudada ou apagada
const {build,esperar,mem,t,fim}=require("./harness.js");
const H=36e5, sessao=(id,quando,entries)=>({id,routineId:"r1",programa:"p",name:"A",start:quando,end:quando+H,entries});
const ent=(exId,note)=>({exId,note,maquina:"",sets:[{w:10,r:10,done:true}]});
(async()=>{
  const antes=Date.UTC(2026,11,20);   // treinos feitos antes de a anotação passar adiante
  mem.set("treino:v1",JSON.stringify({custom:[],cardio:[],medidas:[],active:null,meta:{aba:"treinar"},
    programas:[{id:"p",nome:"A"}],progAtivo:"p",
    routines:[{id:"r1",name:"A",programa:"p",items:[{exId:"supino_reto",sets:2,reps:"",rest:90}]},
              {id:"r2",name:"B",programa:"p",items:[{exId:"supino_reto",sets:2,reps:"",rest:90}]}],
    sessions:[sessao("s1",antes-72*H,[ent("supino_reto","banco 3"),ent("crucifixo","pino 5")]),
              sessao("s2",antes-24*H,[ent("supino_reto",""),ent("crucifixo","")])]}));
  const w=build(true).window; await esperar(300);
  w.__i("{ let r=Date.UTC(2027,0,2); Date.now=()=>r+=1000; }"); const I=x=>w.__i(x);
  const notas=()=>I("S.active.entries.map(e=>e.note).join('|')");
  const iniciar=r=>I(`newSession(S.routines.find(r=>r.id==="${r}"))`);
  const concluir=()=>{ I("S.active.entries[0].sets[0].done=true; S.active.entries[0].sets[0].w='10'; S.active.entries[0].sets[0].r='10'; finish()"); };
  iniciar("r1"); t(notas()==="banco 3","anotação antiga aparece, mesmo com treino depois sem ela ("+notas()+")");
  concluir(); await esperar(30);
  iniciar("r2"); t(notas()==="banco 3","vale também em outro dia");
  I("guardarNota('supino_reto','')"); concluir(); await esperar(30);
  iniciar("r1"); t(notas()==="","apagada, não volta ("+notas()+")");
  I("trocarExercicio(0,'crucifixo')"); t(notas()==="pino 5","trocar o exercício traz a anotação do novo");
  I("trocarExercicio(0,'supino_reto')"); t(notas()==="","e não leva a do anterior");
  fim();
})();
