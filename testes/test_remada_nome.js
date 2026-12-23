// "Remada baixa unilateral" passou a "Remada baixa na polia unilateral"
const {build,esperar,txt,mem,t,fim}=require("./harness.js");
(async()=>{
  mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],sessions:[],cardio:[],medidas:[],active:null,meta:{aba:"treinar"},
    programas:[{id:"p",nome:"A"}],progAtivo:"p",routines:[{id:"r",name:"Pull",programa:"p",items:[{exId:"remada_baixa_unilateral",sets:3,reps:"10",rest:90}]}]}));
  const w=build(true).window; await esperar(300);
  w.document.querySelector('[data-act="abrirRotina"]').dispatchEvent(new w.MouseEvent("click",{bubbles:true})); await esperar(200);
  t(txt(w).includes("Remada baixa na polia unilateral"),"dia salvo com o nome antigo passa para o novo");
  t(!txt(w).includes("Exercício removido"),"não vira exercício removido");
  fim();
})();
