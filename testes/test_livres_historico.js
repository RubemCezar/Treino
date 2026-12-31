// histórico das refeições livres na aba Dieta
const {build,esperar,clique,txt,mem,t,fim}=require("./harness.js");
const D=864e5, base=extra=>Object.assign({custom:[],sessions:[],routines:[],cardio:[],medidas:[],active:null,meta:{aba:"treinar"},programas:[{id:"p",nome:"A"}],progAtivo:"p",refeicoes:[]},extra||{});
(async()=>{
  let w;
  const abrir=async d=>{ if(w) w.close(); mem.clear(); mem.set("treino:v1",JSON.stringify(base(d))); w=build(true).window; await esperar(300); w.__i('view="dieta"; render()'); };
  const card=()=>w.document.querySelector('[data-det="livres"]');
  await abrir();
  t(card() && /Nenhuma refeição livre/.test(card().textContent),"vazio tem aviso");
  const n=Date.now();
  await abrir({meta:{aba:"treinar",dieta:{limiteLivres:1}},refeicoes:[
    {id:"a",t:n-20*D,nome:"Pizza <b>",livre:true,kcal:900},{id:"b",t:n,nome:"Hambúrguer",livre:true},
    {id:"c",t:n,nome:"Outra livre",livre:true},{id:"d",t:n-D,nome:"Arroz e feijão"}]});
  const c=card().textContent;
  t(/· 3/.test(c),"conta só as livres");
  t(c.includes("Hambúrguer") && c.includes("Pizza <b>") && !c.includes("Arroz"),"mostra as livres, escapadas");
  t(c.indexOf("Hambúrguer")<c.indexOf("Pizza"),"mais nova primeiro");
  t(/2 de 1/.test(c) && /1 de 1/.test(c),"total por semana com o limite");
  t(c.includes("900 kcal"),"mostra calorias informadas");
  card().open=false; clique(w,'[data-det="livres"] summary'); await esperar(30);
  clique(w,'[data-act="dietaDia"][data-v="-1"]'); await esperar(30);
  t(card().hasAttribute("open"),"continua aberto ao trocar de dia");
  clique(w,'[data-det="livres"] [data-act="editRef"][data-id="a"]'); await esperar(30);
  t(w.document.querySelector("#rNome") && w.document.querySelector("#rNome").value==="Pizza <b>","Editar abre a refeição certa");
  await abrir({refeicoes:Array.from({length:12},(_,i)=>({id:"s"+i,t:n-i*7*D,nome:"Livre "+i,livre:true}))});
  t(!card().textContent.includes("Livre 10"),"mostra 8 semanas");
  clique(w,'[data-act="maisLivres"]'); await esperar(30);
  t(card().textContent.includes("Livre 11"),"ver mais antigas");
  await abrir({meta:{aba:"treinar",dieta:{limiteLivres:1}},refeicoes:[
    {id:"a",t:new Date(2026,10,3,12).getTime(),nome:"Nov 1",livre:true},{id:"b",t:new Date(2026,10,25,12).getTime(),nome:"Nov 2",livre:true},
    {id:"c",t:new Date(2026,11,10,12).getTime(),nome:"Dez 1",livre:true}]});
  clique(w,'[data-act="livresVisao"][data-v="mes"]'); await esperar(30);
  const m=card().textContent;
  t(/Novembro de 2026 · 2 refeições livres/.test(m) && /Dezembro de 2026 · 1 refeição livre/.test(m),"agrupa por mês com total");
  t(m.indexOf("Dezembro")<m.indexOf("Novembro") && !/ de 1\b/.test(m),"mês mais novo primeiro, sem limite semanal");
  clique(w,'[data-act="livresVisao"][data-v="semana"]'); await esperar(30);
  t(/1 de 1/.test(card().textContent),"volta para semana");
  fim();
})();
