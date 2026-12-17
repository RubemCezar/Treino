const {build,esperar,clique,digitar,txt,mem,t,fim} = require("./harness.js");
(async () => {
  console.log("== programas arquivados: casos hostis ==");
  const agora = Date.now(), DIA = 864e5, SUP = "supino_reto_com_barra";
  const rot = (id,name,prog) => ({id, name, programa:prog, items:[{exId:SUP, sets:3, reps:"8-12", rest:90}]});
  const sess = (id,rid,nome,dias,w,prog) => ({id, routineId:rid, name:nome, programa:prog, start:agora-dias*DIA, end:agora-dias*DIA+36e5,
    entries:[{exId:SUP, note:"", maquina:"", sets:[{w, r:10, done:true, tipo:"T"}]}]});
  const abrir = async d => { mem.set("treino:v1", JSON.stringify(d)); const wd=build(true).window; await esperar(200); return wd; };
  const gravar = async wd => { wd.dispatchEvent(new wd.Event("pagehide")); await esperar(25); return JSON.parse(mem.get("treino:v1")); };
  const estado = async wd => { const at=wd.document.querySelector('.chip.on[data-act="progEsc"]'); if(at) at.click(); await esperar(10); return gravar(wd); };
  const base = extra => Object.assign({custom:[], cardio:[], meta:{}, active:null, sessions:[], routines:[]}, extra);
  const toastTxt = wd => { const el=wd.document.querySelector(".toast"); return el?el.textContent:""; };

  // A) programa sem treinos salvos mas com histórico (treino apagado): não pode sumir com o histórico
  let w = await abrir(base({programas:[{id:"p1",nome:"UL"},{id:"p2",nome:"2x"}], progAtivo:"p2",
    routines:[rot("a","Push","p1")], sessions:[sess("s1","a","Push",5,60,"p1"),sess("s9","apagado","Legs velho",4,80,"p2")]}));
  clique(w,'[data-act="progMenu"]'); await esperar(30);
  const bt = w.document.querySelector('[data-act="progApagar"]');
  t(bt && bt.disabled, "programa com histórico não pode ser apagado (só arquivado)");
  t(/Arquivar/.test(w.document.querySelector("#float").textContent), "a folha oferece arquivar no lugar");
  w.close();

  // B) backup com treino de programa inexistente e o 1º programa arquivado: o treino vai para o ativo
  w = await abrir(base({programas:[{id:"p1",nome:"UL",arquivado:true},{id:"p2",nome:"2x"}], progAtivo:"p2",
    routines:[rot("x","Push A","p2"),rot("o","Órfão","sumiu")], sessions:[sess("s1","fantasma","Fantasma",3,50,"sumiu")]}));
  let e = await estado(w);
  t(e.routines.find(r=>r.id==="o").programa==="p2", "treino órfão vai para o programa ativo, não para o arquivado");
  t(e.sessions[0].programa==="p2", "histórico órfão vai para o programa ativo");
  t(/Órfão/.test(txt(w)), "treino órfão aparece na tela");
  w.close();

  // C) mover entra no fim da sequência do destino
  w = await abrir(base({programas:[{id:"p1",nome:"UL"},{id:"p2",nome:"2x"}], progAtivo:"p1",
    routines:[rot("a","Upper","p1"),rot("x","Push A","p2"),rot("y","Pull A","p2"),rot("b","Lower","p1")]}));
  clique(w,'[data-act="abrirRotina"][data-id="a"]'); await esperar(30);
  clique(w,'[data-act="moverRot"][data-id="a"]'); await esperar(30);
  clique(w,'[data-act="moverPara"][data-id="p2"]'); await esperar(30);
  e = await estado(w);
  const seq2 = e.routines.filter(r=>r.programa==="p2").map(r=>r.name).join(",");
  t(seq2==="Push A,Pull A,Upper", "treino movido entra no fim do destino (viu "+seq2+")");
  w.close();

  // D) concluir depois de olhar o histórico de um arquivado: abre no programa do treino salvo
  w = await abrir(base({programas:[{id:"p1",nome:"UL",arquivado:true},{id:"p2",nome:"2x"}], progAtivo:"p2",
    routines:[rot("a","Upper","p1"),rot("x","Push A","p2")], sessions:[sess("s1","a","Upper",5,60,"p1")]}));
  clique(w,'[data-act="start"][data-id="x"]'); await esperar(40);
  clique(w,'[data-act="voltarTreino"]'); await esperar(20);
  clique(w,'[data-act="nav"][data-v="historico"]'); await esperar(20);
  clique(w,'[data-act="histEsc"][data-id="p1"]'); await esperar(20);
  clique(w,'[data-act="retomar"]'); await esperar(20);
  clique(w,'[data-act="check"][data-i="0"][data-j="0"]'); await esperar(20);
  clique(w,'.btn[data-act="finish"]'); await esperar(40);
  const hv = w.document.querySelector("#view").textContent;
  t(/Push A/.test(hv) && w.document.querySelector('.chip.on[data-act="histEsc"]').dataset.id==="p2", "histórico abre no programa do treino recém-salvo");
  w.close();

  // E) repetir treino cujo treino salvo foi apagado: continua no mesmo programa, não vira 'livre'
  w = await abrir(base({programas:[{id:"p1",nome:"UL"},{id:"p2",nome:"2x"}], progAtivo:"p2",
    routines:[rot("x","Push A","p2")], sessions:[sess("s1","velho","Legs velho",5,60,"p1")]}));
  clique(w,'[data-act="nav"][data-v="historico"]'); await esperar(20);
  clique(w,'[data-act="histEsc"][data-id="p1"]'); await esperar(20);
  clique(w,'[data-act="repeat"][data-id="s1"]'); await esperar(40);
  clique(w,'[data-act="check"][data-i="0"][data-j="0"]'); await esperar(20);
  clique(w,'.btn[data-act="finish"]'); await esperar(40);
  e = await gravar(w);
  t(e.sessions.length===2 && e.sessions[1].programa==="p1", "repetição de treino apagado fica no programa de origem (viu "+e.sessions[1].programa+")");
  w.close();

  // F) nome igual ao de um arquivado: o aviso explica onde ele está
  w = await abrir(base({programas:[{id:"p1",nome:"UL",arquivado:true},{id:"p2",nome:"2x"}], progAtivo:"p2", routines:[rot("x","Push A","p2")]}));
  clique(w,'[data-act="progMenu"]'); await esperar(30);
  clique(w,'[data-act="progNovo"]'); await esperar(30);
  digitar(w, w.document.querySelector("#progNome"), "ul");
  clique(w,'[data-act="salvarProg"]'); await esperar(30);
  t(/arquivado/i.test(toastTxt(w)), "nome repetido de arquivado avisa que ele está arquivado (viu: "+toastTxt(w)+")");
  w.close();

  // G) arquivar com treino em andamento daquele programa: o treino continua e vai para o histórico dele
  w = await abrir(base({programas:[{id:"p1",nome:"UL"},{id:"p2",nome:"2x"}], progAtivo:"p1",
    routines:[rot("a","Upper","p1"),rot("x","Push A","p2")]}));
  clique(w,'[data-act="start"][data-id="a"]'); await esperar(40);
  clique(w,'[data-act="voltarTreino"]'); await esperar(20);
  clique(w,'[data-act="progMenu"]'); await esperar(20);
  clique(w,'[data-act="progArquivar"]'); await esperar(30);
  t(/Voltar ao treino/.test(w.document.querySelector("#float").textContent), "treino em andamento segue acessível depois de arquivar");
  clique(w,'[data-act="retomar"]'); await esperar(20);
  digitar(w, w.document.querySelector('[data-k="0-0-r"]'), "10");
  digitar(w, w.document.querySelector('[data-k="0-0-w"]'), "40");
  clique(w,'[data-act="check"][data-i="0"][data-j="0"]'); await esperar(20);
  clique(w,'.btn[data-act="finish"]'); await esperar(40);
  e = await gravar(w);
  t(e.sessions.length===1 && e.sessions[0].programa==="p1" && e.programas.find(p=>p.id==="p1").arquivado, "treino concluído entra no histórico do arquivado");
  t(/Upper/.test(w.document.querySelector("#view").textContent), "e aparece logo após concluir");
  w.close();

  // H) arquivado é só consulta: sem "Repetir" no histórico e no calendário; o ativo mantém
  w = await abrir(base({programas:[{id:"p1",nome:"UL",arquivado:true},{id:"p2",nome:"2x"}], progAtivo:"p2",
    routines:[rot("a","Upper","p1"),rot("x","Push A","p2")], sessions:[sess("s1","a","Upper",1,60,"p1"),sess("s2","x","Push A",0,70,"p2")]}));
  clique(w,'[data-act="nav"][data-v="historico"]'); await esperar(20);
  t(w.document.querySelector('[data-act="repeat"][data-id="s2"]'), "treino do programa ativo mantém o Repetir");
  clique(w,'[data-act="histEsc"][data-id="p1"]'); await esperar(20);
  t(/Upper/.test(w.document.querySelector("#view").textContent) && !w.document.querySelector('[data-act="repeat"][data-id="s1"]'), "treino do arquivado aparece sem Repetir");
  clique(w,'[data-act="nav"][data-v="treinar"]'); await esperar(20);
  clique(w,'[data-act="abrirCal"]'); await esperar(20);
  const ontem=new Date(agora-DIA+36e5);   // dia em que o treino de "ontem" termina (perto da meia-noite já é hoje)
  if(ontem.getMonth()===new Date(agora).getMonth()){
    clique(w,`[data-act="dia"][data-d="${ontem.getDate()}"]`); await esperar(20);
    t(/Upper/.test(w.document.querySelector("#view").textContent) && !w.document.querySelector('[data-act="repeat"][data-id="s1"]'), "no calendário também fica sem Repetir");
  }
  w.close();

  fim();
})();
