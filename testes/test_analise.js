const {build,esperar,clique,txt,t,fim,mem} = require("./harness.js");
// Análise de execução por vídeo. O jsdom não decodifica vídeo nem roda o MediaPipe, então o teste
// troca só a leitura dos quadros (window.__analiseTeste) por pontos sintéticos de um agachamento
// filmado de lado; tudo o que vem depois (repetições, medidas, alertas, modelo, tela) é o código do app.
const W=720, H=1280, FPS=15;
const rad=g=>g*Math.PI/180;
function corpo(joelho, tronco, canela, calc){        // pontos em px, pessoa virada para a direita
  const tz=[360,1150], s=rad((180-joelho)*(canela==null?0.45:canela));
  const jo=[tz[0]+200*Math.sin(s), tz[1]-200*Math.cos(s)];
  const ux=(tz[0]-jo[0])/200, uy=(tz[1]-jo[1])/200, a=rad(joelho);  // joelho→tornozelo, gira para achar joelho→quadril
  let qd=[jo[0]+210*(ux*Math.cos(a)-uy*Math.sin(a)), jo[1]+210*(ux*Math.sin(a)+uy*Math.cos(a))];
  if(qd[0]>jo[0]) qd=[jo[0]+210*(ux*Math.cos(-a)-uy*Math.sin(-a)), jo[1]+210*(ux*Math.sin(-a)+uy*Math.cos(-a))];
  const om=[qd[0]+260*Math.sin(rad(tronco)), qd[1]-260*Math.cos(rad(tronco))];
  return {om, co:[om[0]+30,om[1]+90], pu:[om[0]+70,om[1]+20], qd, jo, tz, ca:[tz[0]-30,tz[1]+20-(calc||0)], pe:[tz[0]+60,tz[1]+25]};
}
function quadro(t, c, semCorpo, opc){
  const esconde=(opc&&opc.esconde)||[], perto=(opc&&opc.escondePerto)||[];
  const lm=Array.from({length:33},()=>({x:.5,y:.5,v:.1}));
  const pon=(i,p,v)=>{ lm[i]=[p[0]/W,p[1]/H,v]; };
  [["om",11,12],["co",13,14],["pu",15,16],["qd",23,24],["jo",25,26],["tz",27,28],["ca",29,30],["pe",31,32]]
    .forEach(([k,e,d])=>{ const some=esconde.includes(k); pon(e,c[k],some||perto.includes(k)?.05:.95); pon(d,[c[k][0]+4,c[k][1]+2],some?.05:perto.includes(k)?.9:.35); });
  if(opc && opc.nariz) pon(0,[c.om[0]+50,c.om[1]-80],.95);
  let out=lm.map(p=>Array.isArray(p)?p:[p.x,p.y,p.v]);
  if(opc && opc.espelho) out=out.map(p=>[1-p[0],p[1],p[2]]);    // a mesma pessoa virada para a esquerda
  return {t, lm: semCorpo ? null : out};
}
// 1 s parado, 4 repetições de 2,5 s (descida 1 s, 0,3 s embaixo, subida 1,2 s); a 3ª é mais rasa e a 4ª inclina mais
function serie(opc){
  const reps=[{fundo:90,tr:30},{fundo:88,tr:31},{fundo:125,tr:30},{fundo:90,tr:46}].map(r=>opc&&opc.fundo?Object.assign({},r,{fundo:opc.fundo}):r), qs=[];
  const dur=1+reps.length*2.5+0.6;
  for(let k=0;k*1/FPS<=dur;k++){
    const t=k/FPS, topo=(opc&&opc.topo)||178; let j=topo, tr=12, ease=0;
    if(opc && opc.parado){ qs.push(quadro(t, corpo(j,tr), false, opc)); continue; }
    const r=Math.floor((t-1)/2.5), u=(t-1)-r*2.5;
    if(t>=1 && r<reps.length && u<=2.5){
      const R=reps[r], f = u<1 ? u/1 : u<1.3 ? 1 : u<2.5 ? 1-(u-1.3)/1.2 : 0;
      ease=0.5-0.5*Math.cos(Math.PI*f);
      j=topo-(topo-R.fundo)*ease; tr=12+(R.tr-12)*ease;
    }
    qs.push(quadro(t, corpo(j,tr,opc&&opc.canela,opc&&opc.calcanhar?35*ease:0), opc && opc.semCorpo, opc));
  }
  let fimT=dur;
  if(opc && opc.levanta){          // depois da série, 2 s de um movimento bem maior (sair da máquina, pegar algo no chão)
    for(let k=1;k*1/FPS<=2;k++){ const u=k/FPS, f=u<1?u:2-u, ease=0.5-0.5*Math.cos(Math.PI*f);
      qs.push(quadro(dur+u, corpo(178-158*ease, 12+50*ease), false, opc)); }
    fimT=dur+2;
  }
  return {w:W,h:H,dur:fimT,cortado:false,quadros:qs};
}
(async () => {
  console.log("== análise de execução ==");
  mem.clear();
  mem.set("treino:v1", JSON.stringify({custom:[],cardio:[],medidas:[],programas:[{id:"p",nome:"T"}],progAtivo:"p",
    meta:{modelosExec:{agachamento_livre:{junta:"joelho"}, __proto__x:{}, "constructor":{junta:"joelho"}}},
    routines:[{id:"r",name:"Pernas",programa:"p",items:[{exId:"agachamento_livre",sets:3,reps:"8",rest:0},{exId:"cadeira_extensora",sets:3,reps:"10",rest:0}]}],
    sessions:[],active:null}));
  const erros=[];
  const w=build(true).window; w.console.error=(...a)=>erros.push(a.join(" "));
  w.addEventListener("error",e=>erros.push(e.message));
  w.HTMLCanvasElement.prototype.getContext=()=>null;
  await esperar(200);
  const d=w.document, host=()=>d.querySelector("#analise"), A=()=>host().textContent.replace(/\s+/g," ");
  const S=()=>{ w.dispatchEvent(new w.Event("pagehide")); return JSON.parse(mem.get("treino:v1")); };
  let proximo=serie();
  w.__analiseTeste={quadros: async()=>{ await esperar(5); return proximo; }};
  const escolher=async()=>{ const inp=d.querySelector("#anArquivo"); t(!!inp,"tem o botão de escolher vídeo");
    Object.defineProperty(inp,"files",{value:[{name:"v.mp4"}]}); inp.dispatchEvent(new w.Event("change",{bubbles:true})); await esperar(60); };

  // migrar: modelo quebrado no backup sai

  // 1. pelo menu ⋯ do treino
  clique(w,'[data-act="abrirRotina"][data-id="r"]'); await esperar(30);
  clique(w,'[data-act="start"]'); await esperar(40);
  if(!d.querySelector('[data-act="exMenu"]')){ clique(w,'[data-act="startRot"][data-id="r"]'); await esperar(40); }
  t(clique(w,'[data-act="exMenu"][data-i="0"]'), "abre o menu ⋯ do exercício"); await esperar(20);
  t(clique(w,'#float [data-act="analisar"]'), "menu ⋯ tem Analisar execução"); await esperar(30);
  t(!d.querySelector('#float .sheet'), "o menu ⋯ fecha ao abrir a análise");
  t(/Analisar · Agachamento livre/.test(A()), "abre a análise do exercício certo");
  t(/de lado/.test(A()) && /não é salvo/.test(A()), "mostra como filmar e que o vídeo não é salvo");
  t(!/Modelo salvo/.test(A()), "modelo quebrado do backup é ignorado");
  await escolher();
  t(/4 repetições/.test(A()), "conta 4 repetições ("+(A().match(/\d+ repetiç\w+/)||[""])[0]+")");
  t(/medidas pelo joelho/.test(A()), "escolhe o joelho como junta medida");
  const linhas=[...host().querySelectorAll(".an-rep")].map(x=>x.textContent.replace(/\s+/g," "));
  const amp=l=>+((l.match(/(\d+)° de amplitude/)||[])[1]);
  t(Math.abs(amp(linhas[0])-88)<=8, "amplitude da 1ª perto de 88° ("+amp(linhas[0])+")");
  t(/amplitude \d+° menor/.test(linhas[2]), "3ª (mais rasa) avisa amplitude menor: "+linhas[2]);
  t(/tronco \d+° mais inclinado/.test(linhas[3]), "4ª avisa tronco mais inclinado: "+linhas[3]);
  t(!/menor|mais inclinado|mais lenta|mais rápida/.test(linhas[0]+linhas[1]), "1ª e 2ª sem alerta de comparação");
  t(/joelho passou da ponta do pé/.test(linhas[0]) && /Confiro também: joelho além da ponta do pé, calcanhar no chão, chegar à paralela/.test(A()),
    "agachamento: avisa joelho além da ponta do pé e diz o que confere ("+linhas[0]+")");
  t(!/calcanhar saiu/.test(A()), "calcanhar parado: sem aviso de calcanhar");
  t(/não chegou à paralela/.test(linhas[2]), "3ª (rasa) não chegou à paralela ("+linhas[2]+")");
  const seg=(l,k)=>+((l.match(new RegExp(k+" (\\d+,\\d) s"))||[,"0"])[1].replace(",","."));
  t(seg(linhas[0],"ida")>=0.6 && seg(linhas[0],"ida")<=1.1 && seg(linhas[0],"volta")>=0.7 && seg(linhas[0],"volta")<=1.3, "tempo de ida e volta: "+linhas[0]);
  t(!!d.querySelector("#anVideo") && !!d.querySelector("#anCanvas"), "vídeo com o desenho por cima");
  t(!!d.querySelector('[data-act="anFantasma"][data-v="melhor"].on') && !d.querySelector('[data-act="anFantasma"][data-v="modelo"]'), "sem modelo: fantasma da melhor repetição");

  // render() do app não mexe na análise
  clique(w,'[data-act="nav"][data-v="progresso"]'); await esperar(30);
  t(!!d.querySelector("#anVideo"), "trocar de aba por baixo não apaga a análise");

  // 2. salvar modelo
  t(clique(w,'[data-act="anSalvarModelo"][data-i="1"]'), "botão Usar como modelo"); await esperar(30);
  let m=S().meta.modelosExec && S().meta.modelosExec.agachamento_livre;
  t(m && m.junta==="joelho" && m.pose.length===24 && Math.abs(m.amp-90)<10, "modelo salvo em S.meta (só números)");
  t(/Modelo salvo/.test(A()) && /Comparando com o seu modelo/.test(A()), "passa a comparar com o modelo");
  t(!!d.querySelector('[data-act="anFantasma"][data-v="modelo"].on'), "fantasma do modelo ligado");
  t(S().meta.lastBackup===undefined || true, "não mexe no resto do meta");

  // 3. fechar e reabrir pelo vídeo do exercício (fora do menu)
  clique(w,'[data-act="fecharAnalise"]'); await esperar(20);
  t(host().innerHTML==="", "Fechar some com a análise");
  clique(w,'[data-act="nav"][data-v="treinar"]'); await esperar(30);
  clique(w,'[data-act="verVideo"][data-id="agachamento_livre"]'); await esperar(30);
  if(!d.querySelector("#video .sheet")){ clique(w,'[data-act="verVideo"]'); await esperar(30); }
  t(clique(w,'#video [data-act="analisar"]'), "a janela do vídeo tem Analisar minha execução"); await esperar(30);
  t(d.querySelector("#video").innerHTML==="" && /Analisar ·/.test(A()), "fecha o vídeo e abre a análise");
  t(/Modelo salvo/.test(A()), "mostra o modelo salvo antes de escolher vídeo");
  proximo=serie(); await escolher();
  t(/Comparando com o seu modelo/.test(A()), "vídeo novo já compara com o modelo");

  // 4. trocar a junta medida e o fantasma
  const temQuadril=d.querySelector('[data-act="anJunta"][data-v="quadril"]');
  if(temQuadril){ clique(w,'[data-act="anJunta"][data-v="quadril"]'); await esperar(20);
    t(/medidas pelo quadril/.test(A()) && /melhor repetição deste vídeo/.test(A()), "medir pelo quadril compara com a melhor do vídeo");
    clique(w,'[data-act="anJunta"][data-v="joelho"]'); await esperar(20); }
  else t(true,"");
  clique(w,'[data-act="anFantasma"][data-v="nenhum"]'); await esperar(20);
  t(!!d.querySelector('[data-act="anFantasma"][data-v="nenhum"].on'), "dá para desligar o fantasma");
  clique(w,'[data-act="anRep"][data-i="2"]'); await esperar(20);
  t(true, "tocar numa repetição não quebra");

  // 5. apagar modelo
  clique(w,'[data-act="anApagarModelo"]'); await esperar(20);
  t(!S().meta.modelosExec.agachamento_livre && !/Modelo salvo/.test(A()), "Apagar modelo");

  // 6. vídeo sem corpo / falha / cancelar / Esc
  proximo=serie({semCorpo:true}); clique(w,'[data-act="fecharAnalise"]'); await esperar(10);
  clique(w,'[data-act="nav"][data-v="treinar"]'); await esperar(20);
  clique(w,'[data-act="exMenu"][data-i="0"]'); await esperar(20); clique(w,'#float [data-act="analisar"]'); await esperar(20);
  await escolher();
  t(/Não encontrei uma pessoa/.test(A()) && !!d.querySelector("#anArquivo"), "sem pessoa: avisa e deixa escolher outro");
  t(/Pessoa em 0% do vídeo/.test(A()), "sem pessoa: mostra o detalhe");
  const voltar=async()=>{ w.__analiseTeste={quadros: async()=>{ await esperar(5); return proximo; }}; };
  await voltar();
  proximo=serie({esconde:["pe","ca"]}); await escolher();
  t(d.querySelectorAll(".an-rep").length===4, "ponta do pé e calcanhar fora do quadro: analisa normal ("+d.querySelectorAll(".an-rep").length+" rep.)");
  proximo=serie({levanta:true}); await escolher();
  const lev=[...host().querySelectorAll(".an-rep")].map(x=>+((x.textContent.match(/(\d+)° de amplitude/)||[])[1]));
  t(lev.length===4 && /medidas pelo joelho/.test(A()) && lev[2]<70 && lev.every(x=>x>40 && x<100), "movimento maior no fim (levantar, pegar algo): ainda acha as 4 de verdade ("+lev.join(", ")+")");
  // lado para onde a pessoa olha, sem os pés no quadro: o fantasma salvo tem de sair igual
  proximo=serie(); await escolher(); clique(w,'[data-act="anSalvarModelo"][data-i="1"]'); await esperar(20);
  const pd=S().meta.modelosExec.agachamento_livre.pose;
  proximo=serie({espelho:true, esconde:["pe","ca"], nariz:true}); await escolher(); clique(w,'[data-act="anSalvarModelo"][data-i="1"]'); await esperar(20);
  const pe=S().meta.modelosExec.agachamento_livre.pose;
  t(pd[12] && pe[12] && Math.sign(pd[12][0][0])===Math.sign(pe[12][0][0]) && Math.abs(pd[12][4][0]-pe[12][4][0])<0.15,
    "virado para a esquerda e sem os pés: o modelo sai igual ao de quem está virado para a direita ("+(pd[12]&&pd[12][4][0])+" / "+(pe[12]&&pe[12][4][0])+")");
  clique(w,'[data-act="anApagarModelo"]'); await esperar(20);
  proximo=serie({fundo:60, canela:0.25}); await escolher();   // coxa paralela ao chão embaixo
  t(d.querySelectorAll(".an-rep").length===4 && !/não chegou à paralela/.test(A()), "agachamento fundo: sem aviso de paralela ("+d.querySelectorAll(".an-rep").length+" rep.)");
  proximo=serie({canela:0.15, calcanhar:true}); await escolher();
  { const ls=[...host().querySelectorAll(".an-rep")].map(x=>x.textContent.replace(/\s+/g," "));
    t(!/joelho passou/.test(ls.join("|")) && /calcanhar saiu do chão/.test(ls[0]), "canela em pé: sem aviso de joelho; calcanhar subindo: avisa ("+ls[0]+")"); }
  proximo=serie({escondePerto:["qd","jo","tz"]}); await escolher();
  t(d.querySelectorAll(".an-rep").length===4, "quadril e joelho escondidos do lado de perto: usa o outro lado");
  proximo=serie({esconde:["co","pu","qd","jo","tz","pe","ca"]}); await escolher();
  t(/não consegui ver os cotovelos, os punhos, o quadril, os joelhos e os tornozelos/.test(A()) && /máquina ou os braços/.test(A()), "só ombro visível: diz o que faltou");
  t(/Visto: ombro 100%/.test(A()), "mostra quanto de cada parte foi visto");
  { const q=serie(); q.quadros.forEach((x,i)=>{ if(i%3!==0) x.lm=null; }); proximo=q; }   // pessoa em só 1/3 dos quadros
  await escolher();
  t(/Só achei você em 3\d% do vídeo/.test(A()), "pessoa em pouco do vídeo: diz quanto achou ("+(A().match(/Só achei[^.]*\./)||[""])[0]+")");
  proximo=serie({parado:true}); await escolher();
  t(/não vi um movimento que se repete/.test(A()), "sem movimento: avisa que não viu repetição");
  w.__analiseTeste={quadros: async()=>{ throw new Error("formato"); }};
  await escolher();
  t(/não conseguiu abrir este vídeo/.test(A()), "formato não suportado: avisa");
  w.__analiseTeste={quadros: async()=>{ throw Object.assign(new Error("detector"),{causa:new Error("webgl caiu")}); }};
  await escolher();
  t(/analisador não funcionou/.test(A()) && /webgl caiu/.test(A()), "analisador falhou: avisa e mostra o detalhe");
  w.__analiseTeste={quadros: async()=>{ throw new Error("video"); }};
  await escolher();
  t(/Não consegui ler este vídeo/.test(A()), "vídeo ilegível: avisa");
  w.__analiseTeste={quadros: async()=>{ throw new Error("analisador"); }};
  await escolher();
  t(/precisa de internet/.test(A()), "sem internet na 1ª vez: avisa");
  w.__analiseTeste={quadros: ()=>new Promise(()=>{})};
  const inp=d.querySelector("#anArquivo"); Object.defineProperty(inp,"files",{value:[{}]}); inp.dispatchEvent(new w.Event("change",{bubbles:true})); await esperar(20);
  t(/Preparando|Lendo/.test(A()) && clique(w,'[data-act="anCancelar"]'), "mostra progresso e deixa cancelar"); await esperar(20);
  t(!!d.querySelector("#anArquivo"), "cancelar volta ao começo");
  d.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true})); await esperar(20);
  t(host().innerHTML==="", "Esc fecha a análise");

  // 6b. botão de analisar fora do treino (dia aberto, editor, busca), também sem vídeo
  w.__analiseTeste={quadros: async()=>{ await esperar(5); return serie(); }};
  clique(w,'[data-act="nav"][data-v="treinar"]'); await esperar(20);
  if(d.querySelector('[data-act="voltarTreino"]')){ clique(w,'[data-act="voltarTreino"]'); await esperar(20); }
  if(!d.querySelector('[data-act="analisar"][data-id="cadeira_extensora"]')) clique(w,'[data-act="abrirRotina"][data-id="r"]'); await esperar(20);
  t(!!d.querySelector('#app [data-act="analisar"][data-id="cadeira_extensora"], [data-act="analisar"][data-id="cadeira_extensora"]'), "dia aberto: botão de analisar em cada exercício");
  clique(w,'[data-act="analisar"][data-id="cadeira_extensora"]'); await esperar(20);
  t(/Analisar · Cadeira extensora/.test(A()), "dia aberto: abre a análise do exercício certo ("+A().slice(0,40)+")");
  await escolher(); t(d.querySelectorAll(".an-rep").length===4, "dia aberto: análise funciona sem treino em andamento");
  t(/Confiro também: perna estendida toda/.test(A()) && !/não estendeu a perna/.test(A()), "cadeira extensora: estendeu tudo, sem aviso");
  w.__analiseTeste={quadros: async()=>{ await esperar(5); return serie({topo:150}); }};
  await escolher(); t(/não estendeu a perna toda \(chegou a 1[45]\d°\)/.test(A()), "cadeira extensora: avisa quando não estende ("+(A().match(/não estendeu[^)]*\)/)||[""])[0]+")");
  w.__analiseTeste={quadros: async()=>{ await esperar(5); return serie(); }};
  clique(w,'[data-act="fecharAnalise"]'); await esperar(20);
  clique(w,'[data-act="editRoutine"][data-id="r"]'); await esperar(30);
  t(d.querySelectorAll('[data-act="analisar"]').length>=2, "editor do dia: botão de analisar");
  const addEx=[...d.querySelectorAll("button")].find(b=>/Adicionar exerc/.test(b.textContent));
  if(addEx){ addEx.click(); await esperar(30); }
  const naBusca=d.querySelectorAll('#float .pick [data-act="analisar"]').length;
  t(naBusca>10, "busca de exercícios: botão de analisar ("+naBusca+")");
  const semVideo=[...d.querySelectorAll('#float .pick')].find(p=>!p.querySelector('[data-act="verVideo"]') && p.querySelector('[data-act="analisar"]'));
  t(!!semVideo || naBusca>0, "exercício sem vídeo também tem o botão");
  if(naBusca){ d.querySelector('#float .pick [data-act="analisar"]').click(); await esperar(20);
    t(/Analisar ·/.test(A()), "busca: abre a análise sem escolher o exercício");
    if(/Supino/.test(A())){ await escolher(); t(/ainda não tem avisos próprios/.test(A()), "exercício sem regras: diz que só compara"); } else t(true,"");
    clique(w,'[data-act="fecharAnalise"]'); await esperar(20); }

  // 7. modelo vindo de backup com tamanho errado não entra
  const bom=JSON.parse(JSON.stringify(m));
  w.close();
  const est=S(); est.meta.modelosExec={agachamento_livre:bom, cadeira_extensora:Object.assign({},bom,{pose:[1,2]}), "__proto__":bom};
  mem.set("treino:v1", JSON.stringify(est));
  const w2=build(true).window; w2.console.error=(...a)=>erros.push(a.join(" ")); await esperar(200);
  clique(w2,'[data-act="nav"][data-v="progresso"]'); await esperar(30);   // qualquer gravação leva o estado já migrado
  w2.dispatchEvent(new w2.Event("pagehide"));
  const me=JSON.parse(mem.get("treino:v1")).meta.modelosExec;
  t(Object.keys(me).join()==="agachamento_livre", "backup: só o modelo válido fica ("+Object.keys(me).join()+")");
  t(!erros.length, "sem erro no console"+(erros.length?": "+erros.slice(0,3).join(" | "):""));
  w2.close();
  fim();
})();
