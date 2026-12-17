const {build,esperar,clique,txt,lista,t,fim,mem} = require("./harness.js");
// Vídeo de execução: botão "▶ Vídeo" no cabeçalho do card do exercício, folha com o player
// embutido (youtube-nocookie), um vídeo por exercício e link para abrir no YouTube.
(async () => {
  console.log("== vídeo de execução ==");
  const estado = () => JSON.stringify({custom:[{id:"c_landmine_x1",name:"Landmine press, um braço",muscle:"Ombros"}],
    cardio:[],meta:{},active:null,programas:[{id:"p",nome:"T"}],progAtivo:"p",
    routines:[{id:"r",name:"Push",programa:"p",items:[
      {exId:"cadeira_extensora",sets:2,reps:"",rest:0},
      {exId:"esteira",sets:2,reps:"",rest:0},
      {exId:"c_landmine_x1",sets:2,reps:"",rest:0},
      {exId:"puxada_pegada_neutra",sets:2,reps:"",rest:0}]}],
    sessions:[]});
  mem.clear(); mem.set("treino:v1", estado());
  const erros=[];
  const w=build(true).window; w.console.error=(...a)=>erros.push(a.join(" "));
  w.addEventListener("error",e=>erros.push(e.message));
  await esperar(200);
  clique(w,'[data-act="start"][data-id="r"]'); await esperar(40);
  const host=()=>w.document.querySelector("#video");

  // modo foco: exercício 0 (Cadeira extensora) tem vídeo
  let b=w.document.querySelector('#foco [data-act="verVideo"]');
  t(!!b && /Vídeo/.test(b.textContent), "card em foco mostra o botão ▶ Vídeo");
  clique(w,'#foco [data-act="verVideo"]'); await esperar(20);
  let ifr=host().querySelector("iframe");
  t(!!ifr && /^https:\/\/www\.youtube-nocookie\.com\/embed\/el3oHblB5DM\?/.test(ifr.getAttribute("src")), "abre o vídeo da Cadeira extensora que toca embutido (nocookie)");
  t(ifr && ifr.hasAttribute("allowfullscreen") && /picture-in-picture/.test(ifr.getAttribute("allow")||""), "player permite tela cheia");
  t(host().querySelectorAll("iframe").length===1 && !host().querySelector('[data-act="trocarVideo"]'), "um vídeo só, sem escolha entre vídeos");
  t(/Como fazer cadeira extensora/.test(host().textContent) && /Leandro Twin · 1:45/.test(host().textContent), "mostra título, canal e duração do vídeo");
  t(!/Laércio Refundini|CADEIRA EXTENSORA/.test(host().textContent), "os outros vídeos da página não aparecem");
  const a=host().querySelector('a[href^="https://www.youtube.com/watch?v=el3oHblB5DM"]');
  t(!!a && a.target==="_blank" && /noopener/.test(a.rel), "link alternativo para abrir no YouTube");
  t(/Cadeira extensora/.test(host().querySelector("h2").textContent), "título da folha é o exercício");

  // redesenhar a camada de folhas (renderFloat) não pode recarregar o player
  ifr.dataset.marca="1";
  w.document.dispatchEvent(new w.KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true})); await esperar(20);
  t(/1 de 4/.test(txt(w)), "com o vídeo aberto a seta não troca de exercício");
  clique(w,'[data-act="foco"][data-d="1"]'); await esperar(20);   // render() completo por baixo da folha
  t(host().querySelector("iframe") && host().querySelector("iframe").dataset.marca==="1", "render() do app não recria o player");

  // folha alta (vídeo em pé ocupa a altura) e botão Tela cheia que põe o player em tela cheia
  t(host().querySelector(".sheet").classList.contains("video-sheet"), "folha do vídeo usa o layout alto");
  const css=w.document.querySelector("style").textContent;
  t(/\.video-sheet \.video-frame\{aspect-ratio:auto;height:min\(64vh/.test(css), "player alto: até 64% da altura da tela");
  let pedidoTela=null, travou=null, destravou=0;
  w.Element.prototype.requestFullscreen=function(){ pedidoTela=this; return Promise.resolve(); };
  Object.defineProperty(w.screen,"orientation",{configurable:true,value:{lock:o=>{travou=o; return Promise.resolve();}, unlock:()=>{destravou++;}}});
  const btTela=host().querySelector('[data-act="telaCheiaVideo"]');
  t(!!btTela && /Tela cheia/.test(btTela.textContent), "folha tem o botão Tela cheia");
  clique(w,'#video [data-act="telaCheiaVideo"]'); await esperar(20);
  t(pedidoTela && pedidoTela.classList.contains("video-frame"), "Tela cheia pede tela cheia para o player");
  t(travou==="any", "em tela cheia o celular pode girar (app normalmente fica em pé)");
  t(!!host().querySelector(".sheet"), "Tela cheia não fecha a folha");
  w.document.dispatchEvent(new w.Event("fullscreenchange")); await esperar(5);
  t(destravou===1, "ao sair da tela cheia o app volta a ficar em pé");

  // tocar dentro da folha não fecha; Fechar fecha
  host().querySelector(".sheet .body").dispatchEvent(new w.MouseEvent("click",{bubbles:true})); await esperar(10);
  t(!!host().querySelector(".sheet"), "toque dentro da folha não fecha");
  clique(w,'#video .btn[data-act="fecharVideo"]'); await esperar(15);
  t(host().innerHTML==="", "Fechar some com a folha e o player");

  // exercício sem vídeo não mostra botão (estamos no 2º: Esteira)
  t(/Esteira/.test(w.document.querySelector("#foco h3").textContent), "foco foi para o Esteira");
  t(!w.document.querySelector('#foco [data-act="verVideo"]'), "exercício sem vídeo não tem botão");

  // exercício criado com o mesmo nome da página acha o vídeo pelo nome
  clique(w,'[data-act="foco"][data-d="1"]'); await esperar(20);
  t(!!w.document.querySelector('#foco [data-act="verVideo"]'), "exercício criado 'Landmine press, um braço' ganha o botão");

  // modo lista: botão nos cards com vídeo (Cadeira extensora, Landmine, Puxada fechada migrada)
  await lista(w);
  const ids=[...w.document.querySelectorAll('#view [data-act="verVideo"]')].map(x=>x.dataset.id);
  t(ids.length===3 && ids.includes("cadeira_extensora") && ids.includes("puxada_fechada") && ids.includes("c_landmine_x1"), "lista: botão só nos 3 com vídeo ("+ids.join(",")+")");
  const card=w.document.querySelectorAll("#view .ex")[3], aberto=card.querySelector('[aria-expanded]').getAttribute("aria-expanded");
  clique(w,'#view [data-act="verVideo"][data-id="puxada_fechada"]'); await esperar(20);
  t(/embed\/CXE0xFEv9K4/.test((host().querySelector("iframe")||{getAttribute:()=>""}).getAttribute("src")), "Puxada fechada abre o vídeo da puxada");
  t(w.document.querySelectorAll("#view .ex")[3].querySelector('[aria-expanded]').getAttribute("aria-expanded")===aberto, "o botão não abre/fecha o card por baixo");
  w.document.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true})); await esperar(15);
  t(host().innerHTML==="", "Esc fecha o vídeo");

  // sem internet: aviso no lugar do player, link continua
  Object.defineProperty(w.navigator,"onLine",{configurable:true,get:()=>false});
  clique(w,'#view [data-act="verVideo"][data-id="cadeira_extensora"]'); await esperar(20);
  t(!host().querySelector("iframe") && /Sem internet/.test(host().textContent), "sem internet mostra aviso em vez do player");
  Object.defineProperty(w.navigator,"onLine",{configurable:true,get:()=>true});
  w.dispatchEvent(new w.Event("online")); await esperar(20);
  t(!!host().querySelector("iframe"), "a internet volta e o player aparece");
  clique(w,'#video .btn[data-act="fecharVideo"]'); await esperar(10);

  // nada do vídeo vai para os dados salvos
  w.dispatchEvent(new w.Event("pagehide")); await esperar(25);
  const salvo=mem.get("treino:v1")||"";
  t(!/youtube|VIDEOS|videoEx/i.test(salvo), "nada de vídeo é gravado nos dados");
  t(!/rotina/i.test(host().textContent+txt(w)), "sem a palavra 'rotina' na tela");
  t(erros.length===0, "sem erro no console ("+erros.join(" | ")+")");
  w.close();

  // rodada 1/2: descanso visível na folha, nomes hostis, id sem vídeo
  mem.clear(); mem.set("treino:v1", JSON.stringify({custom:[{id:"c_constructor_x",name:"constructor",muscle:"Ombros"},{id:"c_proto_y",name:"__proto__",muscle:"Ombros"}],
    cardio:[],meta:{},active:null,programas:[{id:"p",nome:"T"}],progAtivo:"p",
    routines:[{id:"r",name:"Leg",programa:"p",items:[{exId:"cadeira_extensora",sets:2,reps:"10",rest:60},
      {exId:"c_constructor_x",sets:1,reps:"",rest:0},{exId:"c_proto_y",sets:1,reps:"",rest:0}]}],sessions:[]}));
  const erros2=[];
  const w2=build(true).window; w2.console.error=(...a)=>erros2.push(a.join(" "));
  w2.addEventListener("error",e=>erros2.push(e.message));
  await esperar(200);
  clique(w2,'[data-act="start"][data-id="r"]'); await esperar(40);
  const h2=()=>w2.document.querySelector("#video");
  const d=w2.document;
  d.querySelectorAll('[data-f="r"]')[0].value="10"; d.querySelectorAll('[data-f="r"]')[0].dispatchEvent(new w2.Event("input",{bubbles:true}));
  d.querySelectorAll('[data-f="w"]')[0].value="40"; d.querySelectorAll('[data-f="w"]')[0].dispatchEvent(new w2.Event("input",{bubbles:true}));
  clique(w2,'[data-act="check"][data-i="0"][data-j="0"]'); await esperar(30);
  t(!!d.querySelector("#restT"), "marcar a série liga o descanso");
  clique(w2,'#foco [data-act="verVideo"]'); await esperar(20);
  const rv=()=>(h2().querySelector("#restV")||{textContent:""}).textContent;
  t(/^descanso [01]:\d\d$/.test(rv()), "folha do vídeo mostra o descanso ("+rv()+")");
  h2().querySelector("iframe").dataset.marca="1";
  await esperar(1100);
  t(/^descanso [01]:\d\d$/.test(rv()) && h2().querySelector("iframe").dataset.marca==="1", "o tempo anda sem recarregar o player");
  const agora0=w2.Date.now; w2.Date.now=()=>agora0.call(w2.Date)+70000; await esperar(700);   // o descanso acaba sozinho
  t(rv()==="descanso acabou", "fim do descanso aparece na folha ("+rv()+")");
  t(!!h2().querySelector("iframe") && h2().querySelector("iframe").dataset.marca==="1", "fim do descanso não recarrega o player");
  w2.Date.now=agora0;
  clique(w2,'#video .btn[data-act="fecharVideo"]'); await esperar(10);
  clique(w2,'[data-act="foco"][data-d="1"]'); await esperar(20);
  t(!d.querySelector('#foco [data-act="verVideo"]'), "exercício chamado 'constructor' não ganha vídeo");
  clique(w2,'[data-act="foco"][data-d="1"]'); await esperar(20);
  t(!d.querySelector('#foco [data-act="verVideo"]'), "nem '__proto__'");
  const falso=d.createElement("button"); falso.dataset.act="verVideo"; falso.dataset.id="toString"; d.body.appendChild(falso);
  falso.dispatchEvent(new w2.MouseEvent("click",{bubbles:true})); await esperar(10);
  t(h2().innerHTML==="", "id sem vídeo não abre folha");
  t(erros2.length===0, "rodada 2 sem erro no console ("+erros2.join(" | ")+")");
  w2.close();

  // os vídeos que o dono não deixa tocar fora do YouTube (conferidos em 16/12/2026) não estão no app
  const fonte=require("fs").readFileSync(require("path").join(__dirname,"..","index.html"),"utf8");
  const bloqueados=["fG_03xSzT2s","I_uBK4DDflU","Ky_JXqloq0w","J1YnmuweOkM","vpHr5eIvEUE","G3DXKpk5AJA","Drr7NpnjssA",
    "RYCqCZhHh74","6GClLap3WCA","eExkqrHKyE8","FHyZEuRpSg4","TrstlpLLJSs","0v8rKNcmMFM","hzvwXKUDWIc"];
  const achados=bloqueados.filter(id=>fonte.includes(id));
  t(achados.length===0, "nenhum vídeo bloqueado para incorporar no app ("+achados.join(",")+")");
  fim();
})();
