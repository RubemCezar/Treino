// A refeição aberta na Minha dieta não fecha quando a aba é redesenhada; a foto não apaga o que foi digitado
const {build,esperar,clique,mem,t,fim}=require("./harness.js");
(async()=>{
  mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],sessions:[],cardio:[],medidas:[],routines:[],active:null,meta:{aba:"dieta",plano:"# A 00:00\nx\n# B\ny\n# C\nz"}}));
  const w=build(true).window; await esperar(300);
  const d=()=>[...w.document.querySelectorAll(".plano-ref")].map(x=>x.open);
  t(d().join()==="true,false,false","começa com a refeição da vez");
  w.document.querySelectorAll(".plano-ref summary")[2].click(); await esperar(50);
  w.document.querySelectorAll(".plano-ref summary")[0].click(); await esperar(50);
  clique(w,'[data-act="aguaAdd"]'); await esperar(100);
  t(d().join()==="false,false,true","somar água não muda o que está aberto (viu "+d().join()+")");
  clique(w,'[data-act="dietaDia"][data-v="-1"]'); await esperar(50); clique(w,'[data-act="dietaDia"][data-v="1"]'); await esperar(50);
  t(d().join()==="true,false,false","trocar de dia volta ao padrão");
  fim();
})();
