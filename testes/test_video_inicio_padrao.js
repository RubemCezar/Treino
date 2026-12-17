const {build,esperar,clique,t,fim,mem} = require("./harness.js");
// Vídeos longos já abrem no ponto da execução (VIDEOS_INICIO), sem a pessoa marcar.
// A marca da pessoa vale mais; "Ver do começo" guarda 0; "Pular para a execução" volta ao padrão.
(async () => {
  console.log("== vídeo longo abre no ponto da execução ==");
  mem.clear(); mem.set("treino:v1", JSON.stringify({custom:[],cardio:[],meta:{tema:"escuro"},active:null,
    programas:[{id:"p",nome:"T"}],progAtivo:"p",
    routines:[{id:"r",name:"A",programa:"p",items:[{exId:"leg_press",sets:1,reps:"",rest:0},{exId:"abdominal_infra",sets:1,reps:"",rest:0}]}],sessions:[]}));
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
  const src=()=>$("#video iframe").getAttribute("src");
  const linkYT=()=>[...w.document.querySelectorAll("#video a")].find(a=>/Abrir no YouTube/.test(a.textContent)).getAttribute("href");
  clique(w,'[data-act="start"][data-id="r"]'); await esperar(40);

  // 1) sem marca: leg press abre em 0:49 (ponto achado na transcrição), link do YouTube também
  let ifr=await abrir();
  t(/\/embed\/PBBCDvcnQ_w\?/.test(src()) && /[?&]start=49(&|$)/.test(src()) && /[?&]autoplay=1/.test(src()), "leg press abre sozinho em 0:49 sem a pessoa marcar");
  t(/[?&]t=49s$/.test(linkYT()), "'Abrir no YouTube' também abre em 0:49");
  t(/Começa em 0:49/.test($("#videoInicio").textContent) && !!$('#video [data-act="videoTirarInicio"]') && !$('#video [data-act="videoPadraoInicio"]'), "mostra 'Começa em 0:49' e 'Ver do começo'");
  t(!("PBBCDvcnQ_w" in (salvo().videoInicio||{})), "o ponto padrão não é gravado nos dados");

  // 2) Ver do começo: grava 0, recarrega sem start e oferece voltar à execução
  clique(w,'#video [data-act="videoTirarInicio"]'); await esperar(400);
  t(!/[?&]start=/.test(src()) && (salvo().videoInicio||{}).PBBCDvcnQ_w===0, "'Ver do começo' abre do início e lembra a escolha");
  t(!/[?&]t=/.test(linkYT()), "link do YouTube sem tempo quando a pessoa escolheu ver do começo");
  t(!!$('#video [data-act="videoPadraoInicio"]') && /0:49/.test($('#video [data-act="videoPadraoInicio"]').textContent), "oferece 'Pular para a execução (0:49)'");
  await fechar(); ifr=await abrir();
  t(!/[?&]start=/.test(src()), "ao reabrir, continua do começo");

  // 3) Pular para a execução: tira a escolha e volta ao 0:49
  clique(w,'#video [data-act="videoPadraoInicio"]'); await esperar(400);
  t(/[?&]start=49(&|$)/.test(src()) && !("PBBCDvcnQ_w" in (salvo().videoInicio||{})), "'Pular para a execução' volta a abrir em 0:49");

  // 4) a marca da pessoa vale mais que o ponto padrão
  ifr=$("#video iframe"); ifr.contentWindow.postMessage=()=>{};
  responder(ifr,{event:"infoDelivery",info:{currentTime:80.4,playerState:1}});
  clique(w,'#video [data-act="videoMarcarInicio"]'); await esperar(400);
  t((salvo().videoInicio||{}).PBBCDvcnQ_w===79, "marcar outro ponto grava 1:19");
  await fechar(); ifr=await abrir();
  t(/[?&]start=79(&|$)/.test(src()), "ao reabrir, vale a marca da pessoa (1:19), não o padrão");
  // marcar perto do zero num vídeo com padrão = ver do começo (não volta ao padrão)
  responder(ifr,{event:"infoDelivery",info:{currentTime:0.6}});
  clique(w,'#video [data-act="videoMarcarInicio"]'); await esperar(400);
  t((salvo().videoInicio||{}).PBBCDvcnQ_w===0, "marcar no começo de um vídeo com ponto padrão grava 'do começo'");
  await fechar();

  // 5) vídeo curto, sem ponto padrão: segue abrindo do começo e sem botão de pular
  clique(w,'[data-act="foco"][data-d="1"]'); await esperar(20);
  ifr=await abrir();
  t(!/[?&]start=/.test(src()) && !$('#video [data-act="videoPadraoInicio"]') && !/[?&]t=/.test(linkYT()), "vídeo sem ponto padrão abre do começo, sem 'Pular para a execução'");
  await fechar();

  t(erros.length===0, "sem erros no console"+(erros.length?": "+erros[0]:""));
  fim();
})();
