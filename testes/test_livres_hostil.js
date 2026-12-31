// revisão do histórico de refeições livres: casos que podiam quebrar
const {build,esperar,clique,txt,mem,t,fim}=require("./harness.js");
const D=864e5, base=extra=>Object.assign({custom:[],sessions:[],routines:[],cardio:[],medidas:[],active:null,meta:{aba:"treinar"},programas:[{id:"p",nome:"A"}],progAtivo:"p",refeicoes:[]},extra||{});
(async()=>{
  let w; const I=x=>w.__i(x);
  const abrir=async d=>{ if(w) w.close(); mem.clear(); mem.set("treino:v1",JSON.stringify(base(d))); w=build(true).window; await esperar(300); I('view="dieta"; render()'); };
  const card=()=>w.document.querySelector('[data-det="livres"]');
  const salvar=()=>{ w.dispatchEvent(new w.Event("pagehide")); return JSON.parse(mem.get("treino:v1")); };
  const vis=async v=>{ clique(w,`[data-act="livresVisao"][data-v="${v}"]`); await esperar(30); };
  // 1) virada de semana e de mês: domingo 23h59 e segunda 0h; 31/10 e 1/11
  await abrir({refeicoes:[
    {id:"dom",t:new Date(2026,9,25,23,59).getTime(),nome:"Dom",livre:true},{id:"seg",t:new Date(2026,9,26,0,0).getTime(),nome:"Seg",livre:true},
    {id:"o31",t:new Date(2026,9,31,23,59).getTime(),nome:"O31",livre:true},{id:"n1",t:new Date(2026,10,1,0,0).getTime(),nome:"N1",livre:true}]});
  let c=card().textContent.replace(/\s+/g," ");
  t(/26 de out\. a 01 de nov\.( de 2026)? · 3/.test(c) && /19 de out\. a 25 de out\.( de 2026)? · 1/.test(c),"semana vai de segunda 0h a domingo 23h59 ("+c.slice(0,160)+")");
  await vis("mes"); c=card().textContent.replace(/\s+/g," ");
  t(/Novembro de 2026 · 1 refeição/.test(c) && /Outubro de 2026 · 3 refeições/.test(c),"virada do mês");
  // 2) total da semana igual ao contador de cima
  const n=Date.now();
  await abrir({refeicoes:[0,1,2,3,4,5,6].map(i=>({id:"x"+i,t:n-i*D,nome:"X"+i,livre:true}))});
  const topo=I('livresDaSemana(0)'), prim=parseInt(card().querySelector("strong[style]").textContent,10);
  t(topo===prim,"mesmo número do contador da semana ("+topo+" x "+prim+")");
  // 3) editar pelo histórico: não muda data, desmarcar livre tira da lista, apagar também
  await vis("mes");
  clique(w,'[data-det="livres"] [data-act="editRef"][data-id="x6"]'); await esperar(30);
  const iso=new Date(n-6*D-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  t(w.document.querySelector("#rData").value===iso,"formulário abre com a data da refeição");
  w.document.querySelector("#rNome").value="Mudou"; clique(w,'[data-act="salvarRef"]'); await esperar(40);
  t(card().textContent.includes("Mudou") && salvar().refeicoes.find(r=>r.id==="x6").t===Math.floor((n-6*D)/60000)*60000,"editar mantém a data e a hora");
  t(I('livresVisao')==="mes" ,"continua em Mês depois de editar");
  clique(w,'[data-det="livres"] [data-act="editRef"][data-id="x5"]'); await esperar(30);
  clique(w,'[data-act="refLivre"]'); await esperar(20); clique(w,'[data-act="salvarRef"]'); await esperar(40);
  t(!card().textContent.includes("X5") && /· 6/.test(card().querySelector("summary").textContent),"desmarcar Livre tira do histórico");
  clique(w,'[data-det="livres"] [data-act="editRef"][data-id="x4"]'); await esperar(30);
  clique(w,'[data-act="apagarRef"]'); await esperar(20); clique(w,'[data-act="dlgSim"]'); await esperar(40);
  t(!card().textContent.includes("X4"),"apagar tira do histórico");
  // 4) dados estranhos de um backup
  await abrir({refeicoes:[{id:'"><i>',t:n,nome:"Aspas",livre:true},{id:"g",t:1e20,nome:"Data impossível",livre:true},{id:"h",t:-1e20,nome:"Outra",livre:true}]});
  t(!/Invalid|NaN|undefined/.test(card().textContent),"data impossível não aparece como Invalid Date");
  await vis("mes"); t(!/Invalid|NaN|undefined/.test(card().textContent),"nem no mês");
  // 5) nome longo inteiro, e hoje/ontem
  await abrir({refeicoes:[{id:"l",t:n,nome:"Hambúrguer artesanal com batata frita e refrigerante zero",livre:true,kcal:900,p:40}]});
  t(!card().querySelector(".ellip"),"nome longo não é cortado");
  t(/900\u00a0kcal · P\u00a040/.test(card().textContent),"número não se separa da unidade");
  t(/Hoje/.test(card().textContent),"diz Hoje");
  clique(w,'[data-det="livres"] [data-act="editRef"]'); await esperar(30);
  w.document.querySelector("#rData").value="2062-01-01"; clique(w,'[data-act="salvarRef"]'); await esperar(30);
  t(/não pode ser no futuro/.test(txt(w)) && salvar().refeicoes[0].t===n,"data no futuro é recusada");
  // 6) reabrir não quebra e não salva estado de tela
  t(!("livresVisao" in salvar()) ,"visão não vai para os dados");
  fim();
})();
