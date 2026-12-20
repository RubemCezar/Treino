const {build,esperar,clique,mem,t,fim} = require("./harness.js");
(async () => {
  console.log("== backup leva as preferências ==");
  mem.clear();
  mem.set("treino:v1", JSON.stringify({custom:[],routines:[],sessions:[],cardio:[],active:null,
    meta:{tema:"escuro",modo:"lista",ytPremium:true,lastBackup:0,lastBackupCount:0}}));
  let w=build(true).window; await esperar(200);
  let copiado=null;
  Object.defineProperty(w.navigator,"clipboard",{value:{writeText:async x=>{copiado=x;}},configurable:true});
  clique(w,'[data-act="abrirConfig"]'); await esperar(50);
  clique(w,'[data-act="copyBackup"]'); await esperar(100);
  const j=JSON.parse(copiado||"{}"), m=(j.data&&j.data.meta)||{};
  t(m.tema==="escuro", "backup traz o tema");
  t(m.modo==="lista", "backup traz o modo");
  t(m.ytPremium===true, "backup traz ytPremium");
  t(m.lastBackup>0, "backup marca lastBackup");

  // restaurar num app novo: o tema já vale na hora
  mem.clear();
  w=build(true).window; await esperar(200);
  t(!w.document.documentElement.getAttribute("data-tema"), "app novo começa sem tema escolhido");
  clique(w,'[data-act="abrirConfig"]'); await esperar(50);
  clique(w,'[data-act="pasteOpen"]'); await esperar(50);
  w.document.querySelector("#bkTa").value=copiado;
  clique(w,'[data-act="pasteApply"]'); await esperar(200);
  t(w.document.documentElement.getAttribute("data-tema")==="escuro", "restaurar aplica o tema na hora");
  fim();
})();
