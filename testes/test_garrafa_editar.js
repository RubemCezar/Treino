// Editar os ml e a ordem das garrafas (o widget usa a ordem da lista)
const {build,esperar,clique,mem,t,fim}=require("./harness.js");
(async()=>{
  mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],sessions:[],cardio:[],medidas:[],routines:[],active:null,meta:{semResumo:true,aba:"dieta"}}));
  const w=build(true).window; await esperar(300);
  const $=s=>w.document.querySelector(s), ler=()=>JSON.parse(mem.get("treino:v1")).meta.dieta.garrafas;
  clique(w,'[data-act="abrirCfgDieta"]'); await esperar(100);
  const mudar=async(id,v)=>{ const i=$('[data-gml="'+id+'"]'); i.value=v; i.dispatchEvent(new w.Event("change",{bubbles:true})); await esperar(500); };
  const campo0=$('[data-gml="pad0"]');
  await mudar("pad0","750");
  t(ler()[0].ml===750 && ler().length===5,"ml editado e salvo");
  t($('[data-gml="pad0"]').isConnected && $('[data-gml="pad0"]')===campo0,"editar não recria a folha (o toque seguinte não se perde)");
  clique(w,'[data-act="fecharCfgDieta"].btn'); await esperar(100);
  t([...w.document.querySelectorAll('[data-act="aguaAdd"]')].some(b=>b.dataset.ml==="750" && b.textContent.includes("Copo pequeno")),"botão da aba usa o novo valor");
  clique(w,'[data-act="abrirCfgDieta"]'); await esperar(100);
  await mudar("pad0","0");
  t(ler()[0].ml===750 && $('[data-gml="pad0"]').value==="750","valor inválido é recusado");
  clique(w,'[data-act="subirGarrafa"][data-id="pad2"]'); await esperar(500);
  t(ler().map(g=>g.id).join()==="pad0,pad2,pad1,pad3,pad4","↑ muda a ordem");
  // redesenho no meio da digitação: o rascunho fica e é gravado ao sair do campo
  const c=$('[data-gml="pad1"]'); c.focus(); c.value="450"; w.__i("renderFloat()");
  t($('[data-gml="pad1"]').value==="450","rascunho sobrevive ao redesenho");
  $('[data-gml="pad1"]').blur(); await esperar(500);
  t(ler().find(g=>g.id==="pad1").ml===450,"e é gravado ao sair");
  fim();
})();
