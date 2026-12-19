const {build,esperar,clique,digitar,txt,t,fim,mem} = require("./harness.js");
// ▶ fora do treino: na busca de exercício, no dia aberto da aba Treino e no editor do dia.
// Tocar no ▶ só abre o vídeo; não adiciona, não começa treino, não fecha a busca.
(async () => {
  console.log("== vídeo fora do treino ==");
  const estado = () => JSON.stringify({custom:[{id:"c_landmine_x1",name:"Landmine press, um braço",muscle:"Ombros"},
      {id:"c_meu_x",name:"Supino do meu jeito",muscle:"Peito"}],
    cardio:[],meta:{},active:null,programas:[{id:"p",nome:"T"}],progAtivo:"p",
    routines:[{id:"r",name:"Push",programa:"p",items:[
      {exId:"cadeira_extensora",sets:2,reps:"10",rest:0},
      {exId:"esteira",sets:2,reps:"",rest:0},
      {exId:"c_landmine_x1",sets:2,reps:"",rest:0},
      {exId:"puxada_pegada_neutra",sets:2,reps:"",rest:0}]},
      {id:"r2",name:"Só sem vídeo",programa:"p",items:[{exId:"esteira",sets:3,reps:"8",rest:0}]}],
    sessions:[]});
  mem.clear(); mem.set("treino:v1", estado());
  const erros=[];
  const w=build(true).window; w.console.error=(...a)=>erros.push(a.join(" "));
  w.addEventListener("error",e=>erros.push(e.message));
  await esperar(200);
  const d=w.document, host=()=>d.querySelector("#video");
  const S=()=>JSON.parse(mem.get("treino:v1"));
  const nItens=()=>d.querySelectorAll('#view [data-lista="itens"]').length;   // cards no editor (save() grava com atraso)

  // 1. dia aberto na aba Treino
  t(!d.querySelector('#view [data-act="verVideo"]'), "dia fechado não mostra ▶");
  clique(d.defaultView,'[data-act="abrirRotina"][data-id="r"]'); await esperar(30);
  let ids=[...d.querySelectorAll('#view [data-act="verVideo"]')].map(x=>x.dataset.id);
  t(ids.length===3 && ids.includes("cadeira_extensora") && ids.includes("c_landmine_x1") && ids.includes("puxada_fechada"),
    "dia aberto: ▶ só nos 3 com vídeo ("+ids.join(",")+")");
  const b0=d.querySelector('#view [data-act="verVideo"]');
  t(b0.textContent.trim()==="▶" && /Cadeira extensora/.test(b0.getAttribute("aria-label")), "▶ curto, com nome do exercício para leitor de tela");
  t(d.querySelectorAll('#view .vbtn[aria-hidden="true"]').length===1, "linha sem vídeo guarda o espaço (coluna não pula)");
  clique(w,'#view [data-act="verVideo"][data-id="cadeira_extensora"]'); await esperar(20);
  t(/Cadeira extensora/.test((host().querySelector("h2")||{}).textContent||"") && !!host().querySelector("iframe"), "▶ no dia aberto abre o vídeo");
  t(S().active===null && !d.querySelector("#foco"), "abrir o vídeo não começa o treino");
  clique(w,'#video .btn[data-act="fecharVideo"]'); await esperar(15);
  t(host().innerHTML==="" && !!d.querySelector('[data-act="abrirRotina"][data-id="r"][aria-expanded="true"]'), "fechar o vídeo volta com o dia ainda aberto");
  clique(w,'[data-act="abrirRotina"][data-id="r2"]'); await esperar(30);
  t(!d.querySelector('#view [data-act="verVideo"]') && !d.querySelector('#view .vbtn'), "dia sem nenhum vídeo: nem ▶ nem espaço reservado");
  clique(w,'[data-act="abrirRotina"][data-id="r"]'); await esperar(30);

  // 2. editor do dia
  clique(w,'[data-act="editRoutine"][data-id="r"]'); await esperar(30);
  ids=[...d.querySelectorAll('#view [data-act="verVideo"]')].map(x=>x.dataset.id);
  t(ids.length===3, "editor: ▶ nos 3 com vídeo");
  d.querySelector("#rname").value="Push novo";              // digitado, ainda sem salvar
  clique(w,'#view [data-act="verVideo"][data-id="c_landmine_x1"]'); await esperar(20);
  t(/Landmine/.test(host().querySelector("h2").textContent), "▶ no editor abre o vídeo do exercício certo");
  d.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true})); await esperar(15);
  t(host().innerHTML==="" && d.querySelector("#rname").value==="Push novo" && nItens()===4, "Esc fecha o vídeo; nome digitado e exercícios intactos");

  // 3. busca de exercício
  clique(w,'[data-act="pickRoutine"]'); await esperar(30);
  const pq=()=>d.querySelector("#pq");
  digitar(w,pq(),"supino"); await esperar(30);
  const picks=[...d.querySelectorAll('#float .pick')];
  const comVideo=picks.filter(p=>p.querySelector('[data-act="verVideo"]'));
  t(picks.length>3 && comVideo.length>0 && comVideo.length<picks.length, "busca 'supino': ▶ em "+comVideo.length+" de "+picks.length+" resultados");
  const meu=picks.find(p=>/do meu jeito/.test(p.textContent));
  t(meu && !meu.querySelector('[data-act="verVideo"]') && !!meu.querySelector('[data-act="analisar"]'), "exercício criado sem vídeo não tem ▶, mas tem o de analisar");
  t(picks.every(p=>p.querySelector(".vbtn")), "todas as linhas têm o mesmo espaço à direita");
  const alvo=comVideo[0].querySelector('[data-act="verVideo"]'), alvoId=alvo.dataset.id;
  alvo.dispatchEvent(new w.MouseEvent("click",{bubbles:true})); await esperar(20);
  t(!!host().querySelector(".sheet") && host().querySelector("h2").textContent.trim()===d.querySelector(`#float .pick[data-id="${alvoId}"] .grow`).textContent.trim(),
    "▶ na busca abre o vídeo daquele exercício");
  t(nItens()===4, "▶ na busca não adiciona o exercício");
  t(!!pq() && pq().value==="supino" && d.querySelectorAll('#float .pick').length===picks.length, "busca continua aberta, com 'supino' e a mesma lista");
  // tocar fora da folha do vídeo fecha só o vídeo
  host().querySelector(".overlay").dispatchEvent(new w.MouseEvent("click",{bubbles:true})); await esperar(15);
  t(host().innerHTML==="" && !!pq() && pq().value==="supino", "fechar o vídeo devolve a busca como estava");
  // de novo, agora com Esc duas vezes: 1ª fecha o vídeo, 2ª a busca
  d.querySelector('#float [data-act="verVideo"]').dispatchEvent(new w.MouseEvent("click",{bubbles:true})); await esperar(15);
  d.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true})); await esperar(15);
  t(host().innerHTML==="" && !!pq(), "Esc com vídeo sobre a busca fecha só o vídeo");
  // Enter no ▶ não vira "adicionar"
  const bt=d.querySelector('#float [data-act="verVideo"]');
  bt.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Enter",bubbles:true})); await esperar(15);
  t(nItens()===4 && !!pq(), "Enter no ▶ não adiciona nem fecha a busca");
  // sem internet: a mesma folha com o aviso
  Object.defineProperty(w.navigator,"onLine",{configurable:true,get:()=>false});
  bt.dispatchEvent(new w.MouseEvent("click",{bubbles:true})); await esperar(15);
  t(/Sem internet/.test(host().textContent) && !host().querySelector("iframe") && !!pq(), "sem internet: aviso na folha, busca fica atrás");
  Object.defineProperty(w.navigator,"onLine",{configurable:true,get:()=>true});
  clique(w,'#video .btn[data-act="fecharVideo"]'); await esperar(15);
  // tocar no nome continua adicionando
  clique(w,`#float .pick[data-id="${alvoId}"] .grow`); await esperar(30);
  t(nItens()===5 && !pq(), "tocar no nome adiciona o exercício e fecha a busca, como antes");
  // recentes (busca vazia) também têm ▶
  clique(w,'[data-act="pickRoutine"]'); await esperar(30);
  t(d.querySelectorAll('#float .pick [data-act="verVideo"]').length>0, "lista sem busca também mostra ▶");
  d.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true})); await esperar(15);

  // 4. busca durante o treino (Adicionar exercício) também tem ▶ e não adiciona
  clique(w,'[data-act="saveRoutine"]'); await esperar(30);
  clique(w,'[data-act="start"][data-id="r"]'); await esperar(400);
  const pw=d.querySelector('[data-act="pickWorkout"]');
  if(pw){
    pw.dispatchEvent(new w.MouseEvent("click",{bubbles:true})); await esperar(30);
    digitar(w,pq(),"remada"); await esperar(30);
    const n0=S().active.entries.length;
    const v=d.querySelector('#float [data-act="verVideo"]');
    t(!!v, "busca no meio do treino também tem ▶");
    v.dispatchEvent(new w.MouseEvent("click",{bubbles:true})); await esperar(400);
    t(S().active.entries.length===n0 && !!pq() && !!host().querySelector(".sheet"), "▶ no treino abre o vídeo sem adicionar exercício");
    clique(w,'#video .btn[data-act="fecharVideo"]'); await esperar(15);
  } else t(false, "botão de adicionar exercício no treino não encontrado");

  // CSS do botão curto: área de toque fixa
  const css=require("fs").readFileSync(require("path").join(__dirname,"..","index.html"),"utf8");
  t(/\.btn\.vbtn,\.vbtn\{[^}]*width:34px;height:32px/.test(css), "▶ curto tem área de toque 34×32");
  t(erros.length===0, "sem erros no console: "+erros.join(" | "));
  fim();
})();
