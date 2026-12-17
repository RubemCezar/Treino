const {build,esperar,clique,t,fim,mem} = require("./harness.js");
// Começar no momento certo: "Começar daqui das próximas vezes" guarda o ponto atual do vídeo
// (informado pelo player) e o vídeo passa a abrir ali (start=); "Ver do começo" desfaz.
(async () => {
  console.log("== vídeo começa no ponto marcado ==");
  mem.clear(); mem.set("treino:v1", JSON.stringify({custom:[],cardio:[],meta:{tema:"escuro",videoInicio:{"EZMYCLKuGow":"30",__proto__:5}},active:null,
    programas:[{id:"p",nome:"T"}],progAtivo:"p",
    routines:[{id:"r",name:"A",programa:"p",items:[{exId:"abdominal_infra",sets:1,reps:"",rest:0},{exId:"supino_reto_com_barra",sets:1,reps:"",rest:0}]}],sessions:[]}));
  const w=build(true).window; const erros=[];
  w.console.error=(...a)=>erros.push(a.join(" ")); w.addEventListener("error",e=>erros.push(e.message));
  await esperar(200);
  const $=s=>w.document.querySelector(s);
  const salvo=()=>JSON.parse(mem.get("treino:v1")||"{}").meta||{};
  async function abrir(){
    clique(w,'#foco [data-act="verVideo"]'); await esperar(20);
    const ifr=$("#video iframe"); ifr.contentWindow.postMessage=()=>{};
    ifr.dispatchEvent(new w.Event("load")); return ifr;
  }
  const responder=(ifr,dados)=>w.dispatchEvent(new w.MessageEvent("message",
    {data:JSON.stringify(dados),origin:"https://www.youtube-nocookie.com",source:ifr.contentWindow}));
  const fechar=async()=>{ clique(w,'#video .btn[data-act="fecharVideo"]'); await esperar(15); };
  clique(w,'[data-act="start"][data-id="r"]'); await esperar(40);

  // 1) sem marca: sem start, botão de marcar presente, sem "Ver do começo"
  let ifr=await abrir();
  t(!/[?&]start=/.test(ifr.getAttribute("src")), "sem marca o vídeo abre do começo");
  t(!!$('#video [data-act="videoMarcarInicio"]') && !$('#video [data-act="videoTirarInicio"]'), "mostra 'Começar daqui das próximas vezes' e não 'Ver do começo'");
  // marcar antes de o player dizer o tempo: só avisa
  clique(w,'#video [data-act="videoMarcarInicio"]'); await esperar(20);
  t(/Dê play/.test(($(".toast")||{}).textContent||"") && !(salvo().videoInicio||{}).ixJcUH8AlL8, "sem tempo do player: pede para dar play e não marca nada");
  // player informa o tempo (só da origem certa)
  w.dispatchEvent(new w.MessageEvent("message",{data:JSON.stringify({event:"infoDelivery",info:{currentTime:99}}),origin:"https://evil.test",source:ifr.contentWindow}));
  responder(ifr,{event:"infoDelivery",info:{currentTime:47.6,playerState:1}});
  clique(w,'#video [data-act="videoMarcarInicio"]'); await esperar(400);
  t((salvo().videoInicio||{}).ixJcUH8AlL8===46, "marca 1 s antes do ponto atual (47,6 s -> 0:46), ignorando mensagem de outra origem");
  t(salvo().tema==="escuro", "não apaga outras preferências");
  t(/0:46/.test($("#videoInicio").textContent) && !!$('#video [data-act="videoTirarInicio"]'), "mostra 'Começa em 0:46' e o 'Ver do começo'");
  t($("#video iframe")===ifr, "marcar não recarrega o vídeo que está tocando");
  await fechar();

  // 2) reabrir: começa no ponto marcado
  ifr=await abrir();
  t(/[?&]start=46(&|$)/.test(ifr.getAttribute("src")) && /[?&]autoplay=1/.test(ifr.getAttribute("src")), "ao reabrir, o vídeo começa em 0:46 sozinho");
  // 3) Ver do começo: tira a marca e recarrega do início
  clique(w,'#video [data-act="videoTirarInicio"]'); await esperar(400);
  t(!/[?&]start=/.test($("#video iframe").getAttribute("src")) && !("ixJcUH8AlL8" in (salvo().videoInicio||{})), "'Ver do começo' tira a marca e o vídeo volta ao início");
  await fechar();

  // 4) marca inválida vinda de backup (texto, __proto__) é ignorada
  clique(w,'[data-act="foco"][data-d="1"]'); await esperar(20);
  ifr=await abrir();
  t(/\/embed\/EZMYCLKuGow\?/.test(ifr.getAttribute("src")) && !/[?&]start=/.test(ifr.getAttribute("src")), "marca inválida no backup ('30' em texto) não vira start");
  // marcar perto do zero não cria marca
  responder(ifr,{event:"infoDelivery",info:{currentTime:0.8}});
  clique(w,'#video [data-act="videoMarcarInicio"]'); await esperar(400);
  t(!((salvo().videoInicio||{}).EZMYCLKuGow>0), "marcar no começo do vídeo não cria marca");
  await fechar();

  t(erros.length===0, "sem erros no console"+(erros.length?": "+erros[0]:""));
  fim();
})();
