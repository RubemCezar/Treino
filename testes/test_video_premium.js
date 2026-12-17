const {build,esperar,clique,t,fim,mem} = require("./harness.js");
// YouTube Premium: com a opção ligada (Configurações), o vídeo vem de youtube.com (usa a conta
// do YouTube do navegador, quem tem Premium não vê anúncio); desligada, continua no youtube-nocookie.
// O app nunca pede senha: o botão só abre a página de login do Google.
(async () => {
  console.log("== YouTube Premium ==");
  mem.clear(); mem.set("treino:v1", JSON.stringify({custom:[],cardio:[],meta:{tema:"escuro",modo:"foco"},active:null,
    programas:[{id:"p",nome:"T"}],progAtivo:"p",
    routines:[{id:"r",name:"A",programa:"p",items:[{exId:"abdominal_infra",sets:1,reps:"",rest:0}]}],sessions:[]}));
  const w=build(true).window; const erros=[];
  w.console.error=(...a)=>erros.push(a.join(" ")); w.addEventListener("error",e=>erros.push(e.message));
  await esperar(200);
  const $=s=>w.document.querySelector(s);
  const aviso=()=>$("#videoSom");
  async function abrirVideo(){
    clique(w,'#foco [data-act="verVideo"]'); await esperar(20);
    const ifr=$("#video iframe"); const enviados=[];
    ifr.contentWindow.postMessage=(m,o)=>enviados.push({m:JSON.parse(m),o});
    ifr.dispatchEvent(new w.Event("load")); return {ifr,enviados};
  }
  const responder=(ifr,dados,origem)=>w.dispatchEvent(new w.MessageEvent("message",
    {data:JSON.stringify(dados),origin:origem,source:ifr.contentWindow}));
  const fechar=async()=>{ clique(w,'#video .btn[data-act="fecharVideo"]'); await esperar(15); };

  // 1) padrão: sem Premium, player sem conta (nocookie)
  clique(w,'[data-act="start"][data-id="r"]'); await esperar(40);
  let {ifr,enviados}=await abrirVideo();
  t(/^https:\/\/www\.youtube-nocookie\.com\/embed\/ixJcUH8AlL8\?/.test(ifr.getAttribute("src")), "sem Premium: vídeo pelo youtube-nocookie");
  await fechar();

  // 2) Configurações: card de anúncios, botão de login só com Premium
  clique(w,'[data-act="voltarTreino"]'); await esperar(30);
  clique(w,'[data-act="abrirConfig"]'); await esperar(30);
  const card=[...w.document.querySelectorAll("#view .card")].find(c=>/Anúncios nos vídeos/.test(c.textContent));
  t(!!card, "Configurações tem o card 'Anúncios nos vídeos'");
  t(card && card.querySelector('[data-act="ytPremium"][data-v="0"]').classList.contains("on"), "começa em 'Não tenho Premium'");
  t(card && !card.querySelector('a[href*="accounts.google.com"]'), "sem Premium não mostra o botão de entrar");
  clique(w,'[data-act="ytPremium"][data-v="1"]'); await esperar(30);
  const card2=[...w.document.querySelectorAll("#view .card")].find(c=>/Anúncios nos vídeos/.test(c.textContent));
  t(card2.querySelector('[data-act="ytPremium"][data-v="1"]').classList.contains("on"), "marca 'Tenho Premium'");
  const a=card2.querySelector("a.btn");
  const url=a && new URL(a.getAttribute("href"));
  t(!!url && url.origin==="https://accounts.google.com" && url.searchParams.get("service")==="youtube", "botão 'Entrar no YouTube' abre o login do Google para o YouTube");
  t(!!url && new URL(url.searchParams.get("continue")).origin==="https://www.youtube.com", "depois do login volta para o youtube.com");
  t(a && a.getAttribute("target")==="_blank" && /noopener/.test(a.getAttribute("rel")), "abre fora do app, sem acesso à página do app");
  t(!card2.querySelector("input[type=password]") && !w.document.querySelector("input[type=password]"), "o app não tem campo de senha");
  const salvo=()=>JSON.parse(mem.get("treino:v1")||"{}").meta||{};
  await esperar(400);
  t(salvo().ytPremium===true && salvo().tema==="escuro", "escolha salva sem apagar o tema");

  // 3) com Premium: player do youtube.com, conversa com essa origem
  clique(w,'[data-act="voltarConfig"]'); await esperar(30);
  clique(w,'[data-act="retomar"]'); await esperar(30);
  ({ifr,enviados}=await abrirVideo());
  t(/^https:\/\/www\.youtube\.com\/embed\/ixJcUH8AlL8\?/.test(ifr.getAttribute("src")), "com Premium: vídeo pelo youtube.com (usa a conta)");
  t(/[?&]autoplay=1(&|$)/.test(ifr.getAttribute("src")), "continua começando sozinho");
  await esperar(1100);
  t(enviados.length>=3 && enviados.every(e=>e.o==="https://www.youtube.com"), "manda as mensagens só para o youtube.com");
  responder(ifr,{event:"onStateChange",info:-1},"https://www.youtube-nocookie.com");
  await esperar(2100);
  t(!enviados.some(e=>e.m.event==="command"), "ignora resposta vinda da outra origem");
  responder(ifr,{event:"onStateChange",info:-1},"https://www.youtube.com");
  await esperar(4100);
  t(enviados.filter(e=>e.m.event==="command").map(e=>e.m.func).join()==="mute,playVideo" && !aviso().hidden, "parado no youtube.com: tira o som e toca, como antes");
  await fechar();

  // 4) desligar volta ao nocookie
  clique(w,'[data-act="voltarTreino"]'); await esperar(30);
  clique(w,'[data-act="abrirConfig"]'); await esperar(30);
  clique(w,'[data-act="ytPremium"][data-v="0"]'); await esperar(30);
  clique(w,'[data-act="voltarConfig"]'); await esperar(30);
  clique(w,'[data-act="retomar"]'); await esperar(30);
  ({ifr}=await abrirVideo());
  t(/^https:\/\/www\.youtube-nocookie\.com\//.test(ifr.getAttribute("src")), "desligado: volta ao youtube-nocookie");
  await fechar();

  // 5) na própria janela do vídeo: liga o Premium, o player recarrega pelo youtube.com, botão de entrar, desliga
  ({ifr}=await abrirVideo());
  let caixa=$("#video .video-premium");
  t(!!caixa && /Tem YouTube Premium\?/.test(caixa.textContent) && !caixa.querySelector("a"), "janela do vídeo oferece usar a conta Premium (sem o botão de login antes de ligar)");
  clique(w,'#video [data-act="ytPremiumVideo"][data-v="1"]'); await esperar(30);
  const ifr2=$("#video iframe");
  t(!!$("#video") && !!ifr2 && /^https:\/\/www\.youtube\.com\/embed\/ixJcUH8AlL8\?/.test(ifr2.getAttribute("src")), "ao ligar ali, a janela segue aberta e o vídeo recarrega pelo youtube.com");
  caixa=$("#video .video-premium");
  const a2=caixa && caixa.querySelector('a[href^="https://accounts.google.com/"]');
  t(!!a2 && a2.target==="_blank" && /Entrar no YouTube/.test(a2.textContent), "aparece o botão 'Entrar no YouTube' (abre o login do Google fora do app)");
  await esperar(400);
  t(salvo().ytPremium===true, "escolha feita na janela do vídeo fica salva");
  clique(w,'#video [data-act="ytPremiumVideo"][data-v="0"]'); await esperar(30);
  t(/^https:\/\/www\.youtube-nocookie\.com\//.test($("#video iframe").getAttribute("src")) && /Tem YouTube Premium\?/.test($("#video .video-premium").textContent), "'Não tenho Premium' volta ao player sem conta");
  await fechar();
  t(!$("#video .sheet"), "Fechar continua fechando a janela");

  // 6) marcar backup não apaga mais as preferências
  clique(w,'[data-act="voltarTreino"]'); await esperar(30);
  clique(w,'[data-act="abrirConfig"]'); await esperar(30);
  clique(w,'[data-act="copyBackup"]'); await esperar(60);
  if($('[data-act="copiedOk"]')){ clique(w,'[data-act="copiedOk"]'); }
  await esperar(400);
  t(salvo().tema==="escuro" && salvo().modo==="foco" && salvo().lastBackup>0, "marcar backup mantém tema e modo");

  t(erros.length===0, "sem erros no console"+(erros.length?": "+erros[0]:""));
  fim();
})();
