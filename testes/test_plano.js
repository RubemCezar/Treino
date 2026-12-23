// plano alimentar: dados fictícios (o plano real nunca entra no repositório)
const {build,esperar,clique,digitar,txt,mem,t,fim}=require("./harness.js");
const PLANO="# Café 00:00\nPão 50 g | Tapioca 50 g | Cuscuz 100 g\nOvo 2 un\n\n# Jantar 23:59\n- <img src=x> 1 un";
(async()=>{
  mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],sessions:[],cardio:[],medidas:[],routines:[],active:null,meta:{aba:"dieta"}}));
  const abrir=()=>({w:build(true).window});
  let a=abrir(); await esperar(300);
  const $=s=>a.w.document.querySelector(s);
  t(txt(a.w).includes("Minha dieta") && txt(a.w).includes("Colar dieta"),"cartão vazio");
  clique(a.w,'[data-act="abrirPlano"]'); await esperar(100);
  digitar(a.w,$("#planoTxt"),PLANO); clique(a.w,'[data-act="salvarPlano"]'); await esperar(600);
  const d=[...a.w.document.querySelectorAll("details.plano-ref")];
  t(d.length===2 && d[0].open && !d[1].open,"duas refeições, a da vez aberta");
  t(txt(a.w).includes("ou Tapioca 50 g · ou Cuscuz 100 g"),"substituições");
  t(!$("details img"),"texto não vira HTML");
  t(JSON.parse(mem.get("treino:v1")).meta.plano===PLANO,"salvo nos dados do app");
  a=abrir(); await esperar(300);
  t(a.w.document.querySelectorAll("details.plano-ref").length===2,"continua após reabrir");
  clique(a.w,'[data-act="abrirPlano"]'); await esperar(100);
  t($("#planoTxt").value===PLANO,"editar traz o texto");
  digitar(a.w,$("#planoTxt"),"  "); clique(a.w,'[data-act="salvarPlano"]'); await esperar(600);
  t(!("plano" in JSON.parse(mem.get("treino:v1")).meta),"apagar");
  mem.set("treino:v1",JSON.stringify({custom:[],sessions:[],cardio:[],medidas:[],routines:[],active:null,meta:{aba:"dieta",plano:{x:1}}}));
  a=abrir(); await esperar(300);
  t(txt(a.w).includes("Colar dieta"),"backup quebrado não derruba");
  fim();
})();
