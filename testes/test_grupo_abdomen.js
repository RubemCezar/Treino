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
  fim();
})();
