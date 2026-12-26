// Exercícios por tempo: cronômetro em situações ruins, dados antigos, troca, relógio, conclusão e telas
const {JSDOM}=require("jsdom"), fs=require("fs");
const {build,comEspia,esperar,clique,digitar,txt,mem,t,fim}=require("./harness.js");
const base=o=>JSON.stringify(Object.assign({custom:[],cardio:[],medidas:[],active:null,meta:{aba:"treinar",semResumo:false},
  programas:[{id:"p",nome:"A"}],progAtivo:"p",routines:[],sessions:[]},o));
const st=(w,r,x)=>Object.assign({w,r,done:false,sug:null,tipo:"T"},x||{});
const ativo=(...en)=>({routineId:null,name:"Teste",start:Date.now()-6e4,entries:en});
const ler=()=>JSON.parse(mem.get("treino:v1"));
async function abrir(o){ mem.clear(); mem.set("treino:v1",base(o)); const w=build(true).window; await esperar(300);
  const b=w.document.querySelector('[data-act="retomar"]'); if(b){ clique(w,'[data-act="retomar"]'); await esperar(80); } return w; }
(async()=>{
  // cronômetro
  let w=await abrir({active:ativo({exId:"prancha",rest:0,reps:"",sets:[st("",""),st("","")]},{exId:"supino_reto_com_barra",rest:0,reps:"",sets:[st("","")]})});
  let $=s=>w.document.querySelector(s), S=()=>w.__i("S"), agora=w.Date.now(); const real=w.Date.now; w.Date.now=()=>agora;
  clique(w,'[data-cron="0-0"]'); await esperar(50); agora+=20000;
  clique(w,'[data-cron="0-1"]'); await esperar(50);
  t(S().active.entries[0].sets[0].r==="20" && w.__i("cron.st===S.active.entries[0].sets[1]"),"iniciar outra série para a primeira e guarda o tempo");
  agora+=8*36e5; clique(w,'[data-cron="0-1"]'); await esperar(50);
  t(S().active.entries[0].sets[1].r==="3600","cronômetro esquecido para em 1 h");
  digitar(w,$('[data-k="0-1-r"]'),"40"); clique(w,'[data-act="check"][data-j="1"]'); await esperar(50);
  t($('[data-cron="0-1"]').disabled,"série já marcada não reinicia o cronômetro");
  clique(w,'[data-cron="0-0"]'); await esperar(50); agora+=15000;
  w.__i('trocarExercicio(0,"supino_reto_com_barra")');
  t(w.__i("cron===null") && S().active.entries[0].sets[0].r==="" ,"trocar por exercício de carga para o cronômetro e limpa os segundos");
  w.Date.now=real; w.close();
  // sem tempo
  w=await abrir({active:ativo({exId:"prancha",rest:0,reps:"",sets:[st("","",{sug:{w:"10",r:"0"}})]})});
  clique(w,'[data-act="check"]'); await esperar(50);
  t(!w.__i("S.active.entries[0].sets[0].done"),"não marca prancha com 0 s só porque havia carga antiga"); w.close();
  // dados antigos com carga; meta de repetições; criado em Core
  w=await abrir({custom:[{id:"c_abd_x",name:"Abdominal com corda",muscle:"Core"},{id:"c_pr_x",name:"Prancha com peso",muscle:"Core"}],
    routines:[{id:"r",name:"D",programa:"p",items:[{exId:"prancha",sets:3,reps:"8-12",rest:60},{exId:"hollow_hold",sets:3,reps:"10",rest:60}]}],
    sessions:[{id:"s",name:"D",routineId:"r",programa:"p",start:1,end:2,entries:[{exId:"prancha",sets:[{w:10,r:75,done:true}]}]}]});
  t(w.__i('S.routines[0].items[0].reps')==="" && w.__i('S.routines[0].items[1].reps')==="10","faixa 8-12 de modelo sai; 10 s digitado fica");
  t(w.__i('porTempo("c_abd_x")')===false && w.__i('porTempo("c_pr_x")')===true,"abdominal criado em Core continua em repetições");
  t(w.__i('volume(S.sessions[0].entries)')===0 && w.__i('historyFor("prancha")[0].bw')===0,"carga antiga da prancha não entra no volume nem no progresso");
  clique(w,'[data-act="abrirRotina"]'); await esperar(50);
  t(txt(w).includes("3×tempo") && txt(w).includes("3×10 s"),"dia mostra tempo");
  w.__i('view="progresso";progressEx="prancha";render()');
  t(txt(w).includes("1:15") && !/reps/.test(txt(w)),"Progresso em tempo, sem reps");
  // concluir
  clique(w,'[data-act="nav"][data-v="treinar"]'); await esperar(50); clique(w,'[data-act="start"][data-id="r"]'); await esperar(100);
  digitar(w,w.document.querySelector('[data-k="0-0-r"]'),"90"); clique(w,'[data-act="check"][data-i="0"][data-j="0"]'); await esperar(50);
  clique(w,'[data-act="finish"]'); await esperar(600);
  t(/recorde.*Prancha 1:30/.test(txt(w)) && ler().sessions[1].entries[0].sets[0].w===0,"concluir anuncia o recorde de tempo e guarda sem carga"); w.close();
  // relógio
  mem.clear(); mem.set("treino:v1",base({active:ativo({exId:"prancha",rest:0,reps:"",sets:[st("",""),st("","")]})}));
  const env=[], ponte={postMessage:x=>env.push(JSON.parse(x))};
  w=new JSDOM(comEspia(fs.readFileSync(__dirname+"/../index.html","utf8")),{runScripts:"dangerously",url:"https://x.test/",pretendToBeVisual:true,beforeParse(j){
    j.scrollTo=()=>{}; j.TreinoPonte=ponte; j.localStorage.setItem("treino:v1",mem.get("treino:v1")); }}).window; await esperar(300);
  clique(w,'[data-act="retomar"]'); await esperar(50); clique(w,'[data-cron="0-0"]'); await esperar(50);
  ponte.onmessage({data:JSON.stringify({t:"series",itens:[{uuid:"u",exId:"prancha",cargaKg:12,reps:50,timestamp:Date.now()}]})}); await esperar(1200);
  const s0=w.__i("S.active.entries[0].sets[0]");
  t(s0.done && s0.r==="50" && num0(s0.w) && w.__i("cron===null"),"série do relógio para o cronômetro e não é sobrescrita");
  w.close(); fim();
  function num0(v){ return +v===0; }
})();
