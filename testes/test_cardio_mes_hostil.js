const {build,esperar,clique,digitar,txt,mem,t,fim} = require("./harness.js");
(async () => {
  console.log("== cardio mensal: casos hostis ==");
  const h=new Date(), ini=(k,d)=>new Date(h.getFullYear(),h.getMonth()+k,1+(d||0),10).getTime();
  mem.set("treino:v1", JSON.stringify({custom:[],sessions:[],routines:[],meta:{},active:null,programas:[{id:"p",nome:"T"}],progAtivo:"p",
    cardio:[{id:"a",tipo:"Esteira",min:"30",t:ini(0)},{id:"b",min:20,t:ini(0)},{id:"c",tipo:"Bike",t:ini(0)},{id:"f",tipo:"Futuro",min:40,t:ini(1,2)}]}));
  const w=build(true).window; await esperar(200);
  clique(w,'[data-act="nav"][data-v="cardio"]'); await esperar(20);
  clique(w,'[data-act="cardioVisao"][data-v="mes"]'); await esperar(20);
  let v=w.document.querySelector("#view").textContent;
  t(/50 min/.test(v), "min salvo como texto e registro sem min somam certo (30+20+0)");
  t(!/undefined|NaN/.test(v), "nenhum 'undefined' ou 'NaN' na tela (viu: "+(v.match(/.{20}(undefined|NaN).{20}/)||[""])[0]+")");
  // virada de ano: os rótulos de janeiro mostram o ano
  for(let i=0;i<h.getMonth();i++){ clique(w,'[data-act="cardioMesMuda"][data-d="-1"]'); await esperar(5); }
  clique(w,'[data-act="cardioMesMuda"][data-d="1"]'); await esperar(20);
  const rot=[...w.document.querySelectorAll("#view .card span.muted")].map(x=>x.textContent.trim()).filter(x=>/^[a-zç]{3}/.test(x));
  t(rot.some(x=>/^jan \d\d$/.test(x)), "rótulo de janeiro mostra o ano (viu "+rot.join(",")+")");
  // data no futuro é recusada no formulário
  clique(w,'[data-act="novoCardio"]'); await esperar(20);
  const d=new Date(h.getFullYear(),h.getMonth(),h.getDate()+3);
  const iso=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  w.document.querySelector("#cData").value=iso; digitar(w, w.document.querySelector("#cMin"), "30");
  clique(w,'[data-act="salvarCardio"]'); await esperar(20);
  t(w.document.querySelector("#cData") && /futur/i.test(txt(w)), "cardio com data no futuro é recusado com aviso");
  t(w.document.querySelector("#cData").getAttribute("max"), "campo de data tem limite até hoje");

  // mês em andamento compara com o anterior só até o mesmo dia
  const hj=new Date(), dia=hj.getDate(), ant=(d)=>new Date(hj.getFullYear(),hj.getMonth()-1,d,10).getTime();
  const diasAnt=new Date(hj.getFullYear(),hj.getMonth(),0).getDate();
  mem.set("treino:v1", JSON.stringify({custom:[],sessions:[],routines:[],meta:{},active:null,programas:[{id:"p",nome:"T"}],progAtivo:"p",
    cardio:[{id:"x",tipo:"Esteira",min:30,t:new Date(hj.getFullYear(),hj.getMonth(),1,8).getTime()},
            {id:"y",tipo:"Esteira",min:20,t:ant(1)},{id:"z",tipo:"Esteira",min:500,t:ant(diasAnt)}]}));
  const w2=build(true).window; await esperar(200);
  clique(w2,'[data-act="nav"][data-v="cardio"]'); clique(w2,'[data-act="cardioVisao"][data-v="mes"]'); await esperar(30);
  let v2=w2.document.querySelector("#view").textContent;
  if(dia<diasAnt) t(/▲ 10 min a mais que em [a-zç]+ até dia /.test(v2), "mês atual compara só até o mesmo dia (viu: "+(v2.match(/[▲▼][^.]*\./)||[""])[0]+")");
  else t(/▼ 490 min a menos/.test(v2), "último dia do mês: compara com o mês anterior inteiro");
  clique(w2,'[data-act="cardioMesMuda"][data-d="-1"]'); await esperar(30);
  v2=w2.document.querySelector("#view").textContent;
  t(!/até dia/.test(v2), "meses passados comparam o mês inteiro");
  fim();
})();
