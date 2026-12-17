const {build,esperar,clique,t,fim,mem} = require("./harness.js");
// Vídeo começa sozinho: autoplay=1 no iframe; se o player responder e ainda não tiver tocado
// aos 3, 6 ou 10 s (fora do "carregando"), tira o som e manda tocar (aviso "Começou sem som"). Mensagens de outra
// origem ou de outra janela são ignoradas. Também confere os vídeos novos do print do Rubem.
(async () => {
  console.log("== vídeo começa sozinho ==");
  mem.clear(); mem.set("treino:v1", JSON.stringify({custom:[],cardio:[],meta:{},active:null,
    programas:[{id:"p",nome:"T"}],progAtivo:"p",
    routines:[{id:"r",name:"A",programa:"p",items:[
      {exId:"abdominal_infra",sets:1,reps:"",rest:0},
      {exId:"triceps_frances_unilateral",sets:1,reps:"",rest:0},
      {exId:"triceps_na_polia_com_barra_reta",sets:1,reps:"",rest:0},
      {exId:"supino_reto_com_halteres",sets:1,reps:"",rest:0}]}],sessions:[]}));
  const w=build(true).window; const erros=[];
  w.console.error=(...a)=>erros.push(a.join(" ")); w.addEventListener("error",e=>erros.push(e.message));
  await esperar(200);
  clique(w,'[data-act="start"][data-id="r"]'); await esperar(40);
  const host=()=>w.document.querySelector("#video");
  const aviso=()=>w.document.querySelector("#videoSom");
  const YT="https://www.youtube-nocookie.com";
  // abre o vídeo do exercício em foco e prepara o iframe para registrar o que o app manda
  async function abrir(){
    clique(w,'#foco [data-act="verVideo"]'); await esperar(20);
    const ifr=host().querySelector("iframe"); const enviados=[];
    ifr.contentWindow.postMessage=(m,o)=>enviados.push({m:JSON.parse(m),o});
    ifr.dispatchEvent(new w.Event("load")); return {ifr,enviados};
  }
  const responder=(ifr,dados,origem,fonte)=>w.dispatchEvent(new w.MessageEvent("message",
    {data:JSON.stringify(dados),origin:origem||YT,source:fonte===undefined?ifr.contentWindow:fonte}));
  const cmds=env=>env.filter(e=>e.m.event==="command").map(e=>e.m.func);
  const fechar=async()=>{ clique(w,'#video .btn[data-act="fecharVideo"]'); await esperar(15); };
  const proximo=async()=>{ clique(w,'[data-act="foco"][data-d="1"]'); await esperar(20); };

  // 1) Abdominal infra (do print): vídeo novo, autoplay na URL, player parado -> sem som e toca
  let {ifr,enviados}=await abrir();
  const src=ifr.getAttribute("src");
  t(/\/embed\/ixJcUH8AlL8\?/.test(src), "Abdominal infra agora tem vídeo (Leandro Twin)");
  t(/[?&]autoplay=1(&|$)/.test(src) && /[?&]enablejsapi=1(&|$)/.test(src) && /[?&]origin=https%3A%2F%2Fx\.test/.test(src), "iframe pede autoplay e fala com o app (enablejsapi + origin)");
  t(/(^|;\s*)autoplay(;|$)/.test(ifr.getAttribute("allow")), "iframe libera autoplay");
  t(aviso() && aviso().hidden, "aviso de sem som começa escondido");
  await esperar(1100);
  t(enviados.filter(e=>e.m.event==="listening").length===3 && enviados.every(e=>e.o===YT), "pede ao player que avise o estado, só para a origem do YouTube");
  responder(ifr,{event:"onStateChange",info:-1});           // carregado, parado (celular barrou o som)
  await esperar(2100);
  t(cmds(enviados).join()==="mute,playVideo", "player parado: tira o som e manda tocar");
  t(!aviso().hidden, "mostra o aviso de que começou sem som");
  await fechar();

  // 2) Tríceps francês unilateral (do print): começou tocando com som -> não mexe
  await proximo();
  ({ifr,enviados}=await abrir());
  t(/\/embed\/Qgzb3PX4vmo\?/.test(ifr.getAttribute("src")), "Tríceps francês unilateral agora tem vídeo");
  responder(ifr,{event:"infoDelivery",info:{playerState:1}});
  await esperar(3100);
  t(cmds(enviados).length===0 && aviso().hidden, "já tocando com som: não tira o som nem mostra aviso");
  await fechar();

  // 3) Tríceps na polia com barra reta (do print): mensagens falsas são ignoradas
  await proximo();
  ({ifr,enviados}=await abrir());
  t(/\/embed\/0YMP0o15oT0\?/.test(ifr.getAttribute("src")), "Tríceps na polia com barra reta agora tem vídeo");
  responder(ifr,{event:"onStateChange",info:-1},"https://evil.test");
  responder(ifr,{event:"onStateChange",info:-1},YT,w);    // origem certa, janela errada
  await esperar(3100);
  t(cmds(enviados).length===0 && aviso().hidden, "mensagem de outra origem ou de outra janela não conta como resposta do player");
  await fechar();

  // 4) player que nunca responde (sem internet lenta, bloqueio): não manda comandos
  ({ifr,enviados}=await abrir());
  responder(ifr,"lixo{");
  await esperar(3100);
  t(cmds(enviados).length===0 && aviso().hidden, "sem resposta válida do player: não mexe no som");
  // fechar antes dos 3 s não deixa comando pendente
  await fechar();
  ({ifr,enviados}=await abrir());
  responder(ifr,{event:"onStateChange",info:-1});
  await fechar(); await esperar(10100);
  t(cmds(enviados).length===0, "fechar antes dos 3 s cancela as checagens de 3, 6 e 10 s");

  // 5) vídeo sem duração cadastrada: linha do canal sem " · " sobrando
  await proximo();
  await abrir();
  t(/\/embed\/Spbmm66NsuY\?/.test(host().querySelector("iframe").getAttribute("src")), "Supino reto com halteres agora tem vídeo");
  const linha=[...host().querySelectorAll("p.muted")].map(p=>p.textContent.trim()).find(s=>/Leandro Twin/.test(s));
  t(linha==="Leandro Twin", "sem duração, mostra só o canal");
  await fechar();

  // 6) carregou (3) e depois o celular barrou (2): antes ficava parado para sempre; agora tira o som
  ({ifr,enviados}=await abrir());
  responder(ifr,{event:"onStateChange",info:3});
  await esperar(3100);
  t(cmds(enviados).length===0, "aos 3 s ainda carregando: espera");
  responder(ifr,{event:"onStateChange",info:2});
  await esperar(3000);
  t(cmds(enviados).join()==="mute,playVideo" && !aviso().hidden, "carregou e parou: aos 6 s tira o som e manda tocar");
  // aviso atrasado do player, de antes do "mute": não apaga o aviso
  responder(ifr,{event:"infoDelivery",info:{muted:false,volume:100}});
  await esperar(10);
  t(!aviso().hidden, "aviso atrasado de som ligado não apaga o aviso de sem som");
  // o player confirma o mudo e depois a pessoa liga o som: o aviso sai
  responder(ifr,{event:"infoDelivery",info:{muted:true,volume:100}});
  responder(ifr,{event:"infoDelivery",info:{muted:false,volume:100}});
  await esperar(10);
  t(aviso().hidden, "ligou o som: o aviso de sem som some");
  await esperar(4100);
  t(cmds(enviados).join()==="mute,playVideo", "não repete os comandos na checagem dos 10 s");
  await fechar();

  // 7) carregando um tempo e depois tocando com som (internet lenta): nunca tira o som
  ({ifr,enviados}=await abrir());
  responder(ifr,{event:"onStateChange",info:3});
  await esperar(5000);
  responder(ifr,{event:"onStateChange",info:1});
  responder(ifr,{event:"onStateChange",info:2});            // pausou depois de tocar: escolha da pessoa
  await esperar(5200);
  t(cmds(enviados).length===0 && aviso().hidden, "tocou depois de carregar: não mexe no som, nem se a pessoa pausar");
  await fechar();

  // 8) vídeos tirados na revisão (mostravam outro exercício) não aparecem mais
  const fonte=require("fs").readFileSync(require("path").join(__dirname,"..","index.html"),"utf8");
  const lista=fonte.slice(fonte.indexOf("const VIDEOS_EX"), fonte.indexOf("function videoDoExercicio"));
  const videoDe=id=>{ const m=lista.match(new RegExp(`\\[\\[[^\\]]*"${id}"[^\\]]*\\],"([^"]+)"\\]`)); return m&&m[1]; };
  t(!lista.includes("nY8UsiAqwds") && videoDe("leg_press_45")==="n2ng6LCp3yk", "Leg press 45° com o vídeo novo (o de antes era leg press sentado)");
  t(!lista.includes("HM9DUyI4d-g") && videoDe("flexao_diamante")==="44j1WnLTT54", "Flexão diamante com o vídeo novo (o de antes era flexão fechada)");

  // 9) vídeos em inglês: cada exercício com um vídeo só, todo vídeo usado tem título, cardio segue sem
  const usos={}; for(const m of lista.matchAll(/\[\[([^\]]*)\],"([^"]+)"\]/g)) for(const k of m[1].split(",")) usos[k.trim().replace(/"/g,"")]=(usos[k.trim().replace(/"/g,"")]||0)+1;
  t(Object.values(usos).every(n=>n===1), "nenhum exercício aparece duas vezes na lista de vídeos");
  const blocoV=fonte.slice(fonte.indexOf("const VIDEOS = {"), fonte.indexOf("const VIDEOS_EX"));
  const ids=[...lista.matchAll(/\],"([^"]+)"\]/g)].map(m=>m[1]);
  t(ids.every(id=>blocoV.includes(`"${id}":[`)), "todo vídeo da lista tem título e canal");
  t(videoDe("tesoura_abdominal")==="WjLNmDFUL2s" && videoDe("supino_no_smith")==="7FyJdsXeta8", "exercícios novos com vídeo em inglês");
  t(!videoDe("esteira") && !videoDe("bicicleta_ergometrica"), "cardio continua sem vídeo");
  t(erros.length===0, "sem erros no console: "+erros.join(" | "));
  fim();
})();
