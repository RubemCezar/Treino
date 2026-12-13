const {build,esperar,clique,digitar,txt,lista,mem,t,fim} = require("./harness.js");
(async () => {
  console.log("== programas: PPL Upper/Lower × PPL 2x ==");
  const agora = Date.now(), DIA = 864e5, SUP = "supino_reto_com_barra", erros = [];
  const rot = (id,name,prog) => ({id, name, programa:prog, items:[{exId:SUP, sets:3, reps:"8-12", rest:90}]});
  const sess = (id,rid,nome,dias,w,prog) => ({id, routineId:rid, name:nome, programa:prog, start:agora-dias*DIA, end:agora-dias*DIA+36e5,
    entries:[{exId:SUP, note:"", maquina:"", sets:[{w, r:10, done:true, tipo:"T"}]}]});
  const abrir = async d => { mem.set("treino:v1", JSON.stringify(d)); const wd=build(true).window;
    wd.console.error=(...a)=>erros.push(a.join(" ")); await esperar(200); return wd; };
  // só grava quando há save pendente: reescolher o programa ativo força um
  const estado = async wd => { const at=wd.document.querySelector('.chip.on[data-act="progEsc"]'); if(at) at.click(); else wd.document.querySelector('[data-act="nav"][data-v="treinar"]'); 
    wd.dispatchEvent(new wd.Event("pagehide")); await esperar(25); return JSON.parse(mem.get("treino:v1")); };
  // carga sugerida na 1ª série ao iniciar o treino "id" (null = sem referência)
  const sugestao = async (wd,id) => { clique(wd,`[data-act="start"][data-id="${id}"]`); await esperar(50);
    const e=await estado2(wd); const sg=e.active.entries[0].sets.find(x=>x.sug); return sg?sg.sug.w:null; };
  const estado2 = async wd => { wd.dispatchEvent(new wd.Event("pagehide")); await esperar(25); return JSON.parse(mem.get("treino:v1")); };
  const base = extra => Object.assign({custom:[], cardio:[], meta:{}, active:null, sessions:[], routines:[]}, extra);

  // 1) backup antigo (sem programas): tudo entra no programa único, histórico incluso
  let w = await abrir(base({routines:[{id:"a",name:"Push",items:[{exId:SUP,sets:3,reps:"8-12",rest:90}]},{id:"b",name:"Pull",items:[{exId:SUP,sets:3,reps:"8-12",rest:90}]}],
    sessions:[{id:"s1",routineId:"a",name:"Push",start:agora-3*DIA,end:agora-3*DIA+36e5,entries:[{exId:SUP,sets:[{w:60,r:10,done:true,tipo:"T"}]}]}]}));
  let e = await estado(w);
  t(e.programas.length===1 && e.routines.every(r=>r.programa===e.programas[0].id), "backup antigo vira um programa único com todos os treinos");
  t(e.sessions[0].programa===e.programas[0].id, "histórico antigo entra no primeiro programa");
  t(!/\+ Programa/.test("") && /\+ Programa/.test(txt(w)), "com 1 programa aparece só a ação '+ Programa'");
  t(/Próximo/.test(txt(w)), "próximo treino continua funcionando");
  w.close();

  // 2) criar o programa PPL 2x pela folha; vira o ativo e começa vazio
  w = await abrir(base({programas:[{id:"p1",nome:"PPL Upper Lower"}], progAtivo:"p1",
    routines:[rot("a","Push","p1"),rot("b","Pull","p1"),rot("c","Upper","p1")],
    sessions:[sess("s1","a","Push",9,60,"p1"),sess("s2","b","Pull",7,50,"p1")]}));
  clique(w,'[data-act="progMenu"]'); await esperar(30);
  digitar(w, w.document.querySelector("#progNome"), "PPL 2x");
  clique(w,'[data-act="salvarProg"]'); await esperar(40);
  e = await estado(w);
  t(e.programas.length===2 && e.programas[1].nome==="PPL 2x" && e.progAtivo===e.programas[1].id, "novo programa criado e ativo");
  t(/Monte seu treino/.test(txt(w)), "programa novo vazio mostra o 'Monte seu treino'");
  t(!/Push|Pull/.test(w.document.querySelector("#view").textContent.replace(/Push\/Pull\/Legs/,"")), "treinos do outro programa não aparecem no novo");
  // novo treino cai no programa ativo
  clique(w,'[data-act="newRoutine"]'); await esperar(40);
  e = await estado(w);
  t(e.routines.find(r=>r.name==="Novo treino").programa===e.progAtivo, "treino novo nasce no programa ativo");
  w.close();

  // 3) alternar programa; histórico filtra; nome duplicado é recusado
  w = await abrir(base({programas:[{id:"p1",nome:"PPL Upper Lower"},{id:"p2",nome:"PPL 2x"}], progAtivo:"p1",
    routines:[rot("a","Push","p1"),rot("b","Pull","p1"),rot("x","Push A","p2"),rot("y","Push B","p2")],
    sessions:[sess("s1","a","Push",9,60,"p1"),sess("s2","b","Pull",7,50,"p1"),sess("s3","x","Push A",2,70,"p2"),
      {id:"s4",name:"Livre",start:agora-DIA,end:agora-DIA+1e6,entries:[{exId:SUP,sets:[{w:20,r:10,done:true,tipo:"T"}]}]}]}));
  t(/Push/.test(txt(w)) && !/Push A/.test(txt(w)), "programa 1 lista só os seus treinos");
  clique(w,'[data-act="progEsc"][data-id="p2"]'); await esperar(40);
  t(/Push A/.test(txt(w)) && /Push B/.test(txt(w)) && !/Pull/.test(txt(w)), "trocar de programa troca a lista de treinos");
  e = await estado(w);
  t(e.progAtivo==="p2", "programa ativo é lembrado");
  t(/Push B/.test(txt(w)) && w.document.querySelector('.tag.prox') && /Push B/.test(w.document.querySelector('.tag.prox').closest("h3").textContent), "próximo do p2 é o seguinte ao Push A");
  clique(w,'[data-act="nav"][data-v="historico"]'); await esperar(40);
  let h = txt(w);
  t(/Push A/.test(h) && /Livre/.test(h) && !/Pull/.test(h), "histórico filtra pelo programa e mantém treino livre");
  clique(w,'[data-act="histEsc"][data-id="p1"]'); await esperar(40);
  h = txt(w);
  t(/Pull/.test(h) && /Livre/.test(h) && !/Push A/.test(h), "histórico do programa 1 não mostra o 2x");
  w.close();

  // 4) reordenar dentro do programa não mexe no outro
  w = await abrir(base({programas:[{id:"p1",nome:"A"},{id:"p2",nome:"B"}], progAtivo:"p2",
    routines:[rot("a","R1","p1"),rot("x","X1","p2"),rot("b","R2","p1"),rot("y","Y1","p2"),rot("z","Z1","p2")]}));
  clique(w,'[data-act="abrirRotina"][data-id="z"]'); await esperar(30);
  clique(w,'[data-act="moverRotina"][data-id="z"][data-d="-1"]'); await esperar(30);
  e = await estado(w);
  t(e.routines.map(r=>r.id).join()==="a,x,b,z,y", "mover dentro do programa troca só entre irmãos (viu "+e.routines.map(r=>r.id)+")");
  w.close();

  // 5) referência de carga: irmão não empresta; outro programa empresta na 1ª vez
  const cen5 = progAtivo => base({programas:[{id:"p1",nome:"UL"},{id:"p2",nome:"2x"}], progAtivo,
    routines:[rot("a","Push","p1"),rot("up","Upper","p1"),rot("x","Push A","p2"),rot("y","Push B","p2")],
    sessions:[sess("s1","a","Push",9,60,"p1"),sess("s3","x","Push A",2,100,"p2")]});
  w = await abrir(cen5("p2"));
  let sg = await sugestao(w,"y");
  t(String(sg)==="60", "Push B ignora o Push A (irmão) e usa o histórico do outro programa (viu "+sg+")");
  w.close();
  w = await abrir(cen5("p2"));
  sg = await sugestao(w,"x");
  t(String(sg)==="100", "Push A usa o próprio histórico (viu "+sg+")");
  w.close();
  w = await abrir(cen5("p1"));
  sg = await sugestao(w,"up");
  t(String(sg)==="100", "Upper ignora o Push (irmão) e usa o dado mais recente de outro programa (viu "+sg+")");
  w.close();
  w = await abrir(base({programas:[{id:"p1",nome:"UL"},{id:"p2",nome:"2x"}], progAtivo:"p2",
    routines:[rot("a","Push","p1"),rot("x","Push A","p2")], sessions:[sess("s1","a","Push",9,60,"p1")]}));
  sg = await sugestao(w,"x");
  t(String(sg)==="60", "treino do programa novo empresta a carga do programa antigo na 1ª vez (viu "+sg+")");
  w.close();

  w = await abrir(base({programas:[{id:"p2",nome:"2x"}], progAtivo:"p2",
    routines:[rot("x","Push A","p2"),rot("y","Push B","p2")], sessions:[sess("s3","x","Push A",2,100,"p2")]}));
  sg = await sugestao(w,"y");
  t(sg===null, "sem outro programa, Push B começa sem carga do Push A (viu "+sg+")");
  w.close();

  // 6) renomear e apagar
  w = await abrir(base({programas:[{id:"p1",nome:"UL"},{id:"p2",nome:"Vazio"}], progAtivo:"p2", routines:[rot("a","Push","p1")]}));
  clique(w,'[data-act="progMenu"]'); await esperar(30);
  clique(w,'[data-act="progRenomear"]'); await esperar(30);
  digitar(w, w.document.querySelector("#progNome"), "UL");
  clique(w,'[data-act="salvarProg"]'); await esperar(30);
  t(/Já existe/.test(txt(w)), "nome repetido é recusado");
  digitar(w, w.document.querySelector("#progNome"), "PPL 2x");
  clique(w,'[data-act="salvarProg"]'); await esperar(30);
  e = await estado(w);
  t(e.programas[1].nome==="PPL 2x", "renomear funciona");
  clique(w,'[data-act="progMenu"]'); await esperar(30);
  clique(w,'[data-act="progApagar"]'); await esperar(30);
  t(/Apagar programa/.test(txt(w)), "apagar programa vazio pede confirmação");
  const ok = [...w.document.querySelectorAll("#float .btn")].find(b=>b.textContent.trim()==="Apagar"); ok.click(); await esperar(40);
  e = await estado(w);
  t(e.programas.length===1 && e.progAtivo==="p1", "programa apagado e volta ao outro");
  clique(w,'[data-act="progMenu"]'); await esperar(30);
  t(w.document.querySelector('[data-act="progApagar"]')===null, "com 1 programa, a ação cai direto em 'Novo programa'");
  w.close();

  // 7) backup quebrado: programa ativo inexistente / treino com programa inválido
  w = await abrir(base({programas:[{id:"p1",nome:"UL"}], progAtivo:"fantasma", routines:[{...rot("a","Push","zzz")}]}));
  e = await estado(w);
  t(e.progAtivo==="p1" && e.routines[0].programa==="p1", "ids inválidos são corrigidos ao abrir");
  w.close();

  // 8) arquivar: some dos chips do Treino, continua no Histórico; restaurar; mover treino
  w = await abrir(base({programas:[{id:"p1",nome:"PPL UL"},{id:"p2",nome:"PPL 2x"}], progAtivo:"p1",
    routines:[rot("a","Push","p1"),rot("b","Pull","p1"),rot("x","Push A","p2")],
    sessions:[sess("s1","a","Push",9,60,"p1"),sess("s3","x","Push A",2,70,"p2")]}));
  clique(w,'[data-act="progMenu"]'); await esperar(30);
  clique(w,'[data-act="progArquivar"]'); await esperar(40);
  e = await estado(w);
  t(e.programas[0].arquivado===true && e.progAtivo==="p2", "arquivar esconde o programa e abre o próximo ativo");
  t(!w.document.querySelector('#view [data-act="progEsc"][data-id="p1"]'), "programa arquivado some dos chips do Treino");
  t(!/Pull/.test(w.document.querySelector("#view").textContent), "treinos do arquivado não aparecem no Treino");
  clique(w,'[data-act="nav"][data-v="historico"]'); await esperar(40);
  t(/arquivado/.test(txt(w)), "Histórico mostra o chip do programa arquivado");
  clique(w,'[data-act="histEsc"][data-id="p1"]'); await esperar(40);
  t(/Push/.test(txt(w)) && !/Push A/.test(txt(w)), "histórico do arquivado continua registrado");
  e = await estado(w);
  t(e.progAtivo==="p2", "olhar o histórico do arquivado não troca o programa do Treino");
  clique(w,'[data-act="nav"][data-v="treinar"]'); await esperar(40);
  t(!/Pull/.test(w.document.querySelector("#view").textContent), "voltando ao Treino, o programa ativo é o de antes");
  clique(w,'[data-act="progMenu"]'); await esperar(30);
  t(w.document.querySelector('[data-act="progArquivar"]').disabled, "não arquiva o único programa ativo");
  clique(w,'[data-act="progRestaurar"][data-id="p1"]'); await esperar(40);
  e = await estado(w);
  t(e.programas[0].arquivado===false && e.progAtivo==="p1" && /Pull/.test(txt(w)), "restaurar traz o programa de volta");
  // mover o treino b (Pull) para o 2x, com o histórico
  clique(w,'[data-act="abrirRotina"][data-id="b"]'); await esperar(30);
  clique(w,'[data-act="moverRot"][data-id="b"]'); await esperar(30);
  clique(w,'[data-act="moverPara"][data-id="p2"]'); await esperar(40);
  e = await estado(w);
  t(e.routines.find(r=>r.id==="b").programa==="p2", "mover troca o programa do treino");
  clique(w,'[data-act="abrirRotina"][data-id="a"]'); await esperar(30);
  clique(w,'[data-act="moverRot"][data-id="a"]'); await esperar(30);
  clique(w,'[data-act="moverPara"][data-id="p2"]'); await esperar(40);
  e = await estado(w);
  t(e.sessions.find(x=>x.id==="s1").programa==="p2", "o histórico do treino vai junto ao mover");
  w.close();
  // backup com todos arquivados: sobra um ativo
  w = await abrir(base({programas:[{id:"p1",nome:"A",arquivado:true},{id:"p2",nome:"B",arquivado:true}], progAtivo:"p2", routines:[rot("a","Push","p1")]}));
  e = await estado(w);
  t(e.programas.some(p=>!p.arquivado) && !e.programas.find(p=>p.id===e.progAtivo).arquivado, "backup com tudo arquivado reativa um programa");
  w.close();

  t(erros.length===0, "sem erros no console: "+erros.slice(0,2).join(" | "));
  fim();
})();
