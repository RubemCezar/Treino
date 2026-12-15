const {build,esperar,clique,t,fim,mem} = require("./harness.js");
(async () => {
  console.log("== puxadas ==");
  const agora=Date.now(), S1=[{w:40,r:10,done:true}];
  mem.set("treino:v1", JSON.stringify({custom:[],cardio:[],meta:{},active:null,programas:[{id:"p",nome:"T"}],progAtivo:"p",
    routines:[{id:"r",name:"Pull",programa:"p",items:[{exId:"puxada_pegada_neutra",sets:3,reps:"",rest:60}]}],
    sessions:[{id:"s1",routineId:"r",programa:"p",name:"Pull",start:agora-2e7,end:agora-1e7,entries:[{exId:"puxada_pegada_neutra",sets:S1}]}]}));
  const w=build(true).window; await esperar(200);
  w.document.querySelector('.chip.on[data-act="progEsc"]').click(); await esperar(10);
  w.dispatchEvent(new w.Event("pagehide")); await esperar(25);
  const e=JSON.parse(mem.get("treino:v1"));
  t(e.routines[0].items[0].exId==="puxada_fechada", "treino salvo migra para Puxada fechada");
  t(e.sessions[0].entries[0].exId==="puxada_fechada" && e.sessions[0].entries[0].sets.length===1, "histórico migra sem perder série");
  clique(w,'[data-act="newRoutine"]'); await esperar(30);
  clique(w,'[data-act="pickRoutine"]'); await esperar(30);
  clique(w,'#float [data-act="mus"][data-m="Costas"]'); await esperar(30);
  const l=[...w.document.querySelectorAll('#float [data-act="choose"]')].map(x=>x.textContent);
  t(l.some(x=>/Puxada fechada/.test(x)) && !l.some(x=>/pegada neutra/i.test(x) && /Puxada/.test(x)), "lista tem Puxada fechada e não a antiga");
  const n=l.filter(x=>/^\s*Puxada/.test(x)).length;
  t(n===8, "variações de puxada na lista (viu "+n+")");
  const b=['#view','#float'].map(q=>(w.document.querySelector(q)||{textContent:''}).textContent).join(' '); const i=b.indexOf('Exercício removido'); console.log('ctx:', i<0?'-':b.slice(Math.max(0,i-80),i+40));
  t(i<0, "nada vira 'Exercício removido'");
  fim();
})();
