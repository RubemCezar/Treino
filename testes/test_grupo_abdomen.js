const {build,esperar,clique,txt,mem,t,fim} = require("./harness.js");
(async () => {
  console.log("== grupos Abdômen e Core ==");
  const agora=Date.now();
  mem.set("treino:v1", JSON.stringify({custom:[],cardio:[],meta:{},active:null,programas:[{id:"p",nome:"T"}],progAtivo:"p",routines:[],
    sessions:[{id:"s",name:"X",start:agora-36e5,end:agora,entries:[
      {exId:"abdominal_infra",sets:[{w:0,r:15,done:true}]},{exId:"prancha",sets:[{w:0,r:1,done:true}]}]}]}));
  const w=build(true).window; await esperar(200);
  const v=w.document.querySelector("#view").textContent;
  t(/Abdômen\s*1/.test(v), "abdominal infra conta como Abdômen na semana");
  t(/Core\s*1/.test(v), "prancha continua em Core");
  clique(w,'[data-act="newRoutine"]'); await esperar(30);
  clique(w,'[data-act="pickRoutine"]'); await esperar(30);
  const chips=[...w.document.querySelectorAll('#float [data-act="mus"]')].map(x=>x.textContent);
  t(chips.includes("Abdômen") && chips.includes("Core"), "seletor tem os dois grupos");
  clique(w,'#float [data-act="mus"][data-m="Core"]'); await esperar(30);
  const core=[...w.document.querySelectorAll('#float [data-act="choose"]')].map(x=>x.textContent);
  t(core.length===4 && core.every(x=>/Prancha|Hollow/.test(x)), "Core lista só prancha e isométricos (viu "+core.length+")");
  clique(w,'#float [data-act="mus"][data-m="Abdômen"]'); await esperar(30);
  const ab=[...w.document.querySelectorAll('#float [data-act="choose"]')].map(x=>x.textContent);
  t(ab.some(x=>/Abdominal infra/.test(x)) && ab.some(x=>/paralela/.test(x)) && !ab.some(x=>/Prancha/.test(x)), "Abdômen tem as variações e não tem prancha");

  // duplicados que existiram por um dia viram o original, sem perder séries
  const SUP=[{w:0,r:12,done:true}];
  mem.set("treino:v1", JSON.stringify({custom:[],cardio:[],meta:{},active:null,programas:[{id:"p",nome:"T"}],progAtivo:"p",
    routines:[{id:"r",name:"Core",programa:"p",items:[{exId:"abdominal_infra",sets:3,reps:"",rest:60},{exId:"abdominal_invertido",sets:3,reps:"",rest:60},{exId:"elevacao_de_pernas_deitado",sets:3,reps:"",rest:60},{exId:"prancha",sets:2,reps:"",rest:60},{exId:"prancha",sets:2,reps:"",rest:60}]}],
    sessions:[{id:"s1",routineId:"r",programa:"p",name:"Core",start:agora-2e7,end:agora-1e7,entries:[
      {exId:"abdominal_infra_no_solo",sets:SUP},{exId:"abdominal_infra",sets:SUP},{exId:"elevacao_de_pernas_deitado",sets:SUP}]}]}));
  const w2=build(true).window; await esperar(200);
  w2.document.querySelector('.chip.on[data-act="progEsc"]').click(); await esperar(10);
  w2.dispatchEvent(new w2.Event("pagehide")); await esperar(25);
  const e=JSON.parse(mem.get("treino:v1"));
  const ids=e.routines[0].items.map(i=>i.exId).join(",");
  t(ids==="abdominal_infra,elevacao_de_pernas,prancha,prancha", "treino salvo: duplicado sai, original fica, repetição legítima mantida (viu "+ids+")");
  const en=e.sessions[0].entries;
  t(en.length===2 && en.find(x=>x.exId==="abdominal_infra").sets.length===2 && en.find(x=>x.exId==="elevacao_de_pernas"), "histórico: séries do duplicado juntam no original");
  const nomes=[...w2.document.querySelectorAll("#view")].map(x=>x.textContent).join("");
  t(!/Exercício removido/.test(nomes), "nada vira 'Exercício removido'");
  fim();
})();
