const {build,esperar,clique,t,fim,mem} = require("./harness.js");
// Regras da versão 2 (24/12/2026): cada cenário monta pontos sintéticos de lado, indo de uma pose A
// (descanso) a uma pose B (o outro extremo), e confere os avisos que o app mostra.
const W=720, H=1280, FPS=15;
const K=["om","co","pu","qd","jo","tz","ca","pe"], IDX={om:[11,12],co:[13,14],pu:[15,16],qd:[23,24],jo:[25,26],tz:[27,28],ca:[29,30],pe:[31,32]};
function quadro(t, c){
  const lm=Array.from({length:33},()=>[.5,.5,.1]);
  K.forEach(k=>{ const [e,d]=IDX[k]; lm[e]=[c[k][0]/W,c[k][1]/H,.95]; lm[d]=[(c[k][0]+4)/W,(c[k][1]+2)/H,.35]; });
  return {t, lm};
}
const mistura=(A,B,f)=>{ const o={}; K.forEach(k=>{ o[k]=[A[k][0]+(B[k][0]-A[k][0])*f, A[k][1]+(B[k][1]-A[k][1])*f]; }); return o; };
// 1 s parado em A; 4 repetições: ida (s), pausa em B, volta (s), pausa em A
function mov(A, B, o){
  o=Object.assign({ida:1, pb:0.3, volta:1.2, pa:0.4}, o||{});
  const ciclo=o.ida+o.pb+o.volta+o.pa, dur=1+4*ciclo+0.6, qs=[];
  for(let k=0;k*1/FPS<=dur;k++){
    const t=k/FPS; let f=0;
    if(t>=1 && t<1+4*ciclo){ const u=(t-1)%ciclo;
      f = u<o.ida ? u/o.ida : u<o.ida+o.pb ? 1 : u<o.ida+o.pb+o.volta ? 1-(u-o.ida-o.pb)/o.volta : 0; }
    qs.push(quadro(t, mistura(A,B,0.5-0.5*Math.cos(Math.PI*f))));
  }
  return {w:W,h:H,dur,cortado:false,quadros:qs};
}
const ajusta=(P,mud)=>Object.assign({}, P, mud);
// agachamento de lado, virado para a direita (B: joelho ~55°, quadril na altura do joelho, joelho à frente do pé)
const AG_A={om:[380,470],co:[410,560],pu:[440,490],qd:[360,730],jo:[365,940],tz:[360,1150],ca:[330,1170],pe:[420,1175]};
const AG_B=ajusta(AG_A,{om:[400,760],co:[430,850],pu:[470,790],qd:[290,1000],jo:[470,1010]});
const AG_RASO=ajusta(AG_A,{om:[330,620],co:[360,700],pu:[400,640],qd:[250,830],jo:[420,970]});   // joelho ~111°
// supino deitado: A braço esticado para cima, B embaixo com antebraço em pé
const SU_A={om:[400,700],co:[400,550],pu:[400,400],qd:[650,700],jo:[800,650],tz:[820,820],ca:[800,840],pe:[850,830]};
const SU_B=ajusta(SU_A,{co:[500,740],pu:[500,600]});
// desenvolvimento sentado: A em cima, B embaixo (cotovelo ~51°)
const DE_A={om:[360,600],co:[365,450],pu:[365,300],qd:[360,900],jo:[520,900],tz:[520,1100],ca:[500,1110],pe:[560,1115]};
const DE_B=ajusta(DE_A,{co:[460,680],pu:[460,540]});
// panturrilha em pé: A na ponta do pé, B alongado
const PA_A={om:[362,395],co:[367,545],pu:[372,690],qd:[362,665],jo:[362,875],tz:[370,1085],ca:[345,1100],pe:[420,1165]};
const PA_B={om:[357,480],co:[362,630],pu:[367,775],qd:[357,750],jo:[357,960],tz:[355,1170],ca:[325,1195],pe:[420,1165]};
// rosca em pé: A braço esticado, B em cima
const RO_A={om:[360,450],co:[365,600],pu:[370,750],qd:[360,720],jo:[362,930],tz:[360,1140],ca:[330,1160],pe:[420,1165]};
// elevação pélvica: A quadril embaixo, B em linha
const EP_A={om:[300,700],co:[330,800],pu:[360,760],qd:[460,840],jo:[620,700],tz:[640,880],ca:[620,895],pe:[690,890]};
const EP_B=ajusta(EP_A,{qd:[470,690]});
// cadeira extensora: A joelho dobrado, B estendido
const EX_A={om:[300,500],co:[330,620],pu:[380,700],qd:[320,800],jo:[520,800],tz:[540,1000],ca:[515,1010],pe:[580,1020]};
const EX_B=ajusta(EX_A,{tz:[720,780],ca:[730,755],pe:[745,815]});

(async () => {
  console.log("== regras de execução v2 ==");
  const ids=["agachamento_no_smith","agachamento_hack","agachamento_livre","leg_press_45","desenvolvimento_na_maquina","panturrilha_em_pe",
    "rosca_scott","cadeira_adutora","elevacao_pelvica","supino_reto_com_barra","supino_reto_com_halteres","cadeira_extensora"];
  mem.clear();
  mem.set("treino:v1", JSON.stringify({custom:[],cardio:[],medidas:[],programas:[{id:"p",nome:"T"}],progAtivo:"p",meta:{},
    routines:[{id:"r",name:"Teste",programa:"p",items:ids.map(exId=>({exId,sets:3,reps:"8",rest:0}))}],sessions:[],active:null}));
  const erros=[], w=build(true).window; w.console.error=(...a)=>erros.push(a.join(" ")); w.addEventListener("error",e=>erros.push(e.message));
  w.HTMLCanvasElement.prototype.getContext=()=>null;
  await esperar(200);
  const d=w.document, host=()=>d.querySelector("#analise"), A=()=>host().textContent.replace(/\s+/g," ");
  clique(w,'[data-act="abrirRotina"][data-id="r"]'); await esperar(30);
  const roda=async (exId, dados) => {
    w.__analiseTeste={quadros: async()=>{ await esperar(5); return dados; }};
    if(host().innerHTML) { clique(w,'[data-act="fecharAnalise"]'); await esperar(20); }
    if(!clique(w,'[data-act="analisar"][data-id="'+exId+'"]')) return "";
    await esperar(20);
    const inp=d.querySelector("#anArquivo"); Object.defineProperty(inp,"files",{value:[{name:"v.mp4"}]});
    inp.dispatchEvent(new w.Event("change",{bubbles:true})); await esperar(60);
    return A();
  };
  const nReps=x=>+((x.match(/(\d+) repetiç/)||[])[1]||0);
  let x;

  // agachamento no Smith: sem "joelho além da ponta do pé"; calcanhar vira dica
  x=await roda("agachamento_no_smith", mov(AG_A,AG_B));
  t(nReps(x)===4, "smith: 4 repetições ("+nReps(x)+")");
  t(!/ponta do pé/.test(x) && /Confiro também: chegar à paralela, calcanhar no chão, descida controlada/.test(x), "smith: não confere joelho na ponta do pé");
  t(!/descida rápida/.test(x), "smith: descida de 1 s não avisa");
  x=await roda("agachamento_no_smith", mov(AG_A, ajusta(AG_B,{ca:[350,1100]})));
  t(/dica: calcanhar saiu do chão/.test(x), "smith: calcanhar saiu é só dica");
  x=await roda("agachamento_no_smith", mov(AG_A,AG_B,{ida:0.35}));
  t(/dica: descida rápida/.test(x), "smith: descida em 0,35 s avisa descida rápida");
  // agachamento livre continua como antes
  x=await roda("agachamento_livre", mov(AG_A,AG_B));
  t(/joelho passou da ponta do pé/.test(x), "livre: continua conferindo o joelho na ponta do pé");
  // hack: desceu pouco
  x=await roda("agachamento_hack", mov(AG_A,AG_RASO));
  t(/desceu pouco \(chegou a 1\d\d°\)/.test(x) && !/calcanhar/.test(x), "hack raso: avisa desceu pouco ("+(x.match(/desceu pouco[^)]*\)/)||[""])[0]+")");
  x=await roda("agachamento_hack", mov(AG_A,AG_B));
  t(!/desceu pouco/.test(x), "hack fundo: sem aviso");
  // leg press: sem aviso de travar; pouca amplitude
  x=await roda("leg_press_45", mov(AG_A,AG_B));
  t(nReps(x)===4 && !/travar|pouca amplitude/.test(x), "leg press: estender tudo e descer fundo não avisa");
  x=await roda("leg_press_45", mov(AG_A,AG_RASO));
  t(/pouca amplitude/.test(x), "leg press raso: pouca amplitude");
  // desenvolvimento: sem "não estendeu em cima"; desceu pouco; antebraço
  x=await roda("desenvolvimento_na_maquina", mov(ajusta(DE_A,{co:[385,455],pu:[365,315]}),DE_B));
  t(nReps(x)===4 && !/não estendeu/.test(x) && !/desceu pouco|antebraço inclinado/.test(x), "desenvolvimento: não travar em cima não avisa");
  x=await roda("desenvolvimento_na_maquina", mov(DE_A, ajusta(DE_B,{co:[440,560],pu:[440,420]})));
  t(/desceu pouco/.test(x), "desenvolvimento raso: desceu pouco");
  x=await roda("desenvolvimento_na_maquina", mov(DE_A, ajusta(DE_B,{pu:[520,550]})));
  t(/antebraço inclinado embaixo/.test(x), "desenvolvimento: antebraço inclinado ("+(x.match(/antebraço inclinado[^)]*\)/)||[""])[0]+")");
  // supinos
  x=await roda("supino_reto_com_barra", mov(SU_A,SU_B));
  t(nReps(x)===4 && /Confiro também: antebraço reto embaixo, descida controlada/.test(x) && !/antebraço inclinado/.test(x), "supino: antebraço em pé sem aviso");
  x=await roda("supino_reto_com_barra", mov(SU_A, ajusta(SU_B,{pu:[440,610]})));
  t(/antebraço inclinado embaixo/.test(x), "supino: antebraço inclinado");
  x=await roda("supino_reto_com_halteres", mov(SU_A, ajusta(SU_B,{qd:[650,655]})));
  t(/quadril saiu do banco/.test(x), "supino com halteres: quadril saiu do banco");
  x=await roda("supino_reto_com_halteres", mov(SU_A,SU_B));
  t(!/quadril saiu/.test(x), "supino com halteres: quadril parado sem aviso");
  // panturrilha: mede pelo tornozelo; pausa embaixo; joelho dobrado
  x=await roda("panturrilha_em_pe", mov(PA_A,PA_B,{pb:1.2}));
  t(nReps(x)===4 && /medidas pelo tornozelo/.test(x), "panturrilha: 4 repetições pelo tornozelo ("+nReps(x)+")");
  t(!/sem pausa|joelho dobrou/.test(x), "panturrilha: com pausa e joelho reto, sem aviso");
  x=await roda("panturrilha_em_pe", mov(PA_A,PA_B,{pb:0}));
  t(/sem pausa embaixo/.test(x), "panturrilha: sem pausa embaixo");
  const dobra=P=>ajusta(P,{jo:[P.jo[0]+70,P.jo[1]]});
  x=await roda("panturrilha_em_pe", mov(dobra(PA_A),dobra(PA_B),{pb:1.2}));
  t(/joelho dobrou/.test(x), "panturrilha: joelho dobrou");
  // rosca: braço à frente até ~30° é tolerado; 45° avisa
  x=await roda("rosca_scott", mov(RO_A, ajusta(RO_A,{co:[440,590],pu:[500,470]})));
  t(nReps(x)===4 && !/cotovelo saiu/.test(x), "rosca: cotovelo 30° à frente não avisa");
  x=await roda("rosca_scott", mov(RO_A, ajusta(RO_A,{co:[480,570],pu:[520,440]})));
  t(/cotovelo saiu do lugar/.test(x), "rosca: cotovelo 45° à frente avisa");
  // elevação pélvica: pausa em cima é dica
  x=await roda("elevacao_pelvica", mov(EP_A,EP_B,{pb:0}));
  t(nReps(x)===4 && /dica: sem pausa em cima/.test(x), "elevação pélvica: sem pausa em cima vira dica");
  x=await roda("elevacao_pelvica", mov(EP_A,EP_B,{pb:1.2}));
  t(!/sem pausa/.test(x), "elevação pélvica: com pausa sem aviso");
  // cadeira extensora: quadril saiu do banco
  x=await roda("cadeira_extensora", mov(EX_A, ajusta(EX_B,{qd:[320,750]})));
  t(nReps(x)===4 && /quadril saiu do banco/.test(x), "extensora: quadril saiu do banco");
  x=await roda("cadeira_extensora", mov(EX_A,EX_B));
  t(!/quadril saiu/.test(x) && !/não estendeu/.test(x), "extensora: quadril parado e perna estendida sem aviso");
  // adutora: sem avisos próprios
  x=await roda("cadeira_adutora", mov(EX_A,EX_B));
  t(/ainda não tem avisos próprios/.test(x), "adutora: só compara as repetições");
  t(!erros.length, "sem erro no console"+(erros.length?": "+erros.slice(0,3).join(" | "):""));
  w.close(); fim();
})();
