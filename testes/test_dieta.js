const fs=require("fs"),path=require("path"),{JSDOM}=require("jsdom");
const {esperar,clique,digitar,txt,mem,t,fim}=require("./harness.js");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
function app(comPonte){
  const enviados=[]; const ponte={postMessage:m=>enviados.push(JSON.parse(m)),onmessage:null};
  const dom=new JSDOM(`<!doctype html><html><head></head><body>${html}</body></html>`,{runScripts:"dangerously",pretendToBeVisual:true,url:"https://x.test/",
    beforeParse(w){ w.storage={get:async k=>{ if(!mem.has(k)) throw new Error("v"); return {key:k,value:mem.get(k)}; },set:async(k,v)=>{mem.set(k,v);return{key:k,value:v};}};
      if(comPonte) w.TreinoPonte=ponte; }});
  return {w:dom.window,enviados,ponte};
}
const ler=()=>JSON.parse(mem.get("treino:v1"));
const $=(a,s)=>a.w.document.querySelector(s), $$=(a,s)=>[...a.w.document.querySelectorAll(s)];
const base=ex=>JSON.stringify(Object.assign({custom:[],sessions:[],cardio:[],medidas:[],routines:[],active:null,meta:{semResumo:true,aba:"dieta"}},ex||{}));
async function abrir(ex,ponte){ mem.clear(); mem.set("treino:v1",base(ex)); const a=app(ponte); await esperar(300); return a; }
(async()=>{
  console.log("== aba e água ==");
  let a=await abrir();
  t($$(a,"nav button").length===6 && txt(a.w).includes("Dieta"),"nav tem 6 abas, com Dieta");
  t(txt(a.w).includes("0 ml de 3,5 L"),"começa em 0 ml de 3,5 L: "+txt(a.w).slice(0,120));
  clique(a.w,'[data-act="aguaAdd"][data-ml="750"]'); await esperar(500);
  t(txt(a.w).includes("750 ml de 3,5 L"),"+garrafa 750 ml soma");
  clique(a.w,'[data-act="aguaAdd"][data-ml="500"]'); await esperar(500);
  t(txt(a.w).includes("1,25 L de 3,5 L"),"1,25 L formatado");
  t(ler().agua.length===2 && ler().agua.reduce((x,r)=>x+r.ml,0)===1250,"salvou 2 registros (1250 ml)");
  digitar(a.w,$(a,"#aguaOutro"),"330"); clique(a.w,'[data-act="aguaOutro"]'); await esperar(500);
  t(ler().agua.length===3 && txt(a.w).includes("1,58 L"),"outro valor 330 ml: "+ (txt(a.w).match(/[\d,]+ L de/)||[])[0]);
  digitar(a.w,$(a,"#aguaOutro"),"0"); clique(a.w,'[data-act="aguaOutro"]'); await esperar(200);
  digitar(a.w,$(a,"#aguaOutro"),"abc"); clique(a.w,'[data-act="aguaOutro"]'); await esperar(200);
  digitar(a.w,$(a,"#aguaOutro"),"99999"); clique(a.w,'[data-act="aguaOutro"]'); await esperar(300);
  t(ler().agua.length===3,"0, texto e 99999 ml são recusados");
  clique(a.w,'[data-act="aguaDesfazer"]'); await esperar(500);
  t(ler().agua.length===2 && !ler().agua.some(r=>r.ml===330),"desfazer remove o último");
  clique(a.w,'[data-act="aguaRm"]'); await esperar(500);
  t(ler().agua.length===1,"✕ remove um registro");
  for(let i=0;i<4;i++){ clique(a.w,'[data-act="aguaAdd"][data-ml="1000"]'); await esperar(60); }
  await esperar(500); t(txt(a.w).includes("Meta batida"),"passou da meta: 'Meta batida'");
  t($(a,'[role="progressbar"]').getAttribute("aria-valuenow")==="100","barra limitada a 100%");

  console.log("== dias ==");
  clique(a.w,'[data-act="dietaDia"][data-v="-1"]'); await esperar(100);
  t(txt(a.w).includes("Ontem") && txt(a.w).includes("0 ml de"),"ontem está vazio");
  t($(a,'[data-act="dietaDia"][data-v="1"]').disabled===false,"› liberado em ontem");
  clique(a.w,'[data-act="aguaAdd"][data-ml="200"]'); await esperar(500);
  const reg=ler().agua.find(r=>r.ml===200); const d=new Date(reg.t);
  const ont=new Date(); ont.setDate(ont.getDate()-1);
  t(d.toDateString()===ont.toDateString(),"registro de ontem fica em ontem");
  clique(a.w,'[data-act="dietaDia"][data-v="1"]'); await esperar(100);
  t(txt(a.w).includes("Hoje") && $(a,'[data-act="dietaDia"][data-v="1"]').disabled,"volta para hoje e › trava");

  console.log("== refeições ==");
  clique(a.w,'[data-act="novaRef"]'); await esperar(100);
  clique(a.w,'[data-act="salvarRef"]'); await esperar(100);
  t(ler().refeicoes.length===0 && $(a,"#rNome"),"sem nome não salva e folha continua aberta");
  digitar(a.w,$(a,"#rNome"),"Arroz, frango e salada"); digitar(a.w,$(a,"#r_kcal"),"650"); digitar(a.w,$(a,"#r_p"),"45,5"); digitar(a.w,$(a,"#r_c"),"70");
  clique(a.w,'[data-act="salvarRef"]'); await esperar(500);
  let r0=ler().refeicoes[0];
  t(r0 && r0.nome==="Arroz, frango e salada" && r0.kcal===650 && r0.p===45.5 && r0.c===70 && r0.g===undefined,"salvou com macros opcionais (gorduras vazia)");
  t(txt(a.w).includes("650 kcal") && txt(a.w).includes("P 45,5"),"total do dia aparece");
  clique(a.w,'[data-act="novaRef"]'); await esperar(100);
  digitar(a.w,$(a,"#rNome"),"Lanche livre"); clique(a.w,'[data-act="salvarRef"]'); await esperar(500);
  t(ler().refeicoes.length===2 && ler().refeicoes[1].kcal===undefined,"refeição só com texto");
  clique(a.w,'[data-act="novaRef"]'); await esperar(100);
  digitar(a.w,$(a,"#rNome"),"X"); digitar(a.w,$(a,"#r_kcal"),"abc"); clique(a.w,'[data-act="salvarRef"]'); await esperar(150);
  t(ler().refeicoes.length===2 && $(a,"#rNome"),"kcal inválida é recusada");
  digitar(a.w,$(a,"#r_kcal"),"99999"); clique(a.w,'[data-act="salvarRef"]'); await esperar(150);
  t(ler().refeicoes.length===2,"kcal absurda é recusada");
  clique(a.w,'[data-act="fecharRef"]'); await esperar(100);
  clique(a.w,'[data-act="novaRef"]'); await esperar(100);
  t($$(a,'[data-act="refUsar"]').length===2,"recentes aparecem como chips");
  clique(a.w,'[data-act="refUsar"]'); await esperar(100);
  t($(a,"#rNome").value.length>0,"chip preenche o nome");
  clique(a.w,'[data-act="fecharRef"]'); await esperar(100);
  clique(a.w,'[data-act="editRef"]'); await esperar(100);
  t($(a,"#rNome") && $(a,'[data-act="apagarRef"]'),"editar abre com 'Apagar'");
  digitar(a.w,$(a,"#rNome"),"Almoço editado"); clique(a.w,'[data-act="salvarRef"]'); await esperar(500);
  t(ler().refeicoes.length===2 && ler().refeicoes.some(r=>r.nome==="Almoço editado"),"edição mantém quantidade e muda o nome");
  clique(a.w,'[data-act="editRef"]'); await esperar(100); clique(a.w,'[data-act="apagarRef"]'); await esperar(100);
  clique(a.w,'[data-act="dlgSim"]'); await esperar(500);
  t(ler().refeicoes.length===1,"apagar com confirmação");

  console.log("== configuração ==");
  clique(a.w,'[data-act="abrirCfgDieta"]'); await esperar(100);
  t($$(a,'[data-act="rmGarrafa"]').length===5,"5 garrafas padrão");
  digitar(a.w,$(a,"#cMeta"),"2500"); digitar(a.w,$(a,"#cKcal"),"2200"); clique(a.w,'[data-act="salvarMetasDieta"]'); await esperar(500);
  t(ler().meta.dieta.metaAgua===2500 && ler().meta.dieta.metaKcal===2200,"metas salvas");
  digitar(a.w,$(a,"#cMeta"),"100"); clique(a.w,'[data-act="salvarMetasDieta"]'); await esperar(300);
  t(ler().meta.dieta.metaAgua===2500,"meta de 100 ml recusada");
  digitar(a.w,$(a,"#cGNome"),"Minha garrafa"); digitar(a.w,$(a,"#cGMl"),"850"); clique(a.w,'[data-act="addGarrafa"]'); await esperar(500);
  t(ler().meta.dieta.garrafas.length===6 && ler().meta.dieta.garrafas.some(g=>g.nome==="Minha garrafa"&&g.ml===850),"garrafa própria criada (850 ml)");
  digitar(a.w,$(a,"#cGNome"),""); digitar(a.w,$(a,"#cGMl"),"10"); clique(a.w,'[data-act="addGarrafa"]'); await esperar(200);
  digitar(a.w,$(a,"#cGNome"),"Z"); digitar(a.w,$(a,"#cGMl"),"9999"); clique(a.w,'[data-act="addGarrafa"]'); await esperar(200);
  t(ler().meta.dieta.garrafas.length===6,"garrafa sem nome ou com volume absurdo é recusada");
  clique(a.w,'[data-act="fecharCfgDieta"]'); await esperar(100);
  t(!!$(a,'[data-act="aguaAdd"][data-ml="850"]') && txt(a.w).includes("de 2,5 L"),"botão novo e meta 2,5 L na aba");
  clique(a.w,'[data-act="abrirCfgDieta"]'); await esperar(100);
  clique(a.w,'[data-act="rmGarrafa"]'); await esperar(500);
  t(ler().meta.dieta.garrafas.length===5,"remover garrafa");
  clique(a.w,'[data-act="padraoGarrafas"]'); await esperar(500);
  t(ler().meta.dieta.garrafas.length===5 && ler().meta.dieta.garrafas.every(g=>g.nome!=="Minha garrafa"),"restaurar padrão");
  const gs=ler().meta.dieta.garrafas; for(const g of gs){ clique(a.w,'[data-act="rmGarrafa"]'); await esperar(100); }
  clique(a.w,'[data-act="fecharCfgDieta"]'); await esperar(500);
  t(ler().meta.dieta.garrafas.length===0 && !$(a,'[data-act="aguaAdd"]'),"sem garrafas: só o campo 'outro valor'");

  console.log("== backup ==");
  let copiado=null; Object.defineProperty(a.w.navigator,"clipboard",{value:{writeText:async x=>{copiado=x;}},configurable:true});
  clique(a.w,'[data-act="abrirConfig"]'); await esperar(50); clique(a.w,'[data-act="copyBackup"]'); await esperar(100);
  const j=JSON.parse(copiado).data; t(j.agua.length>0 && j.refeicoes.length===1 && j.meta.dieta.metaAgua===2500,"backup leva água, refeições e metas");
  const bk=copiado; a=await abrir({}); 
  clique(a.w,'[data-act="abrirConfig"]'); await esperar(50); clique(a.w,'[data-act="pasteOpen"]'); await esperar(50);
  a.w.document.querySelector("#bkTa").value=bk; clique(a.w,'[data-act="pasteApply"]'); await esperar(400);
  t(ler().agua.length===j.agua.length && ler().refeicoes.length===1,"restaurar traz de volta");

  console.log("== ponte (widget) ==");
  a=await abrir({agua:[{id:"a",t:Date.now(),ml:500}]},true);
  let env=a.enviados.filter(m=>m.t==="aguaHoje"); const u=env[env.length-1];
  t(u && u.ml===500 && u.meta===3500 && u.garrafas.length===5 && /^\d{4}-\d\d-\d\d$/.test(u.dia),"página informa o total de hoje ao widget");
  const n0=a.enviados.length; a.ponte.onmessage({data:JSON.stringify({t:"agua",itens:[{uuid:"u1",ml:750,timestamp:Date.now()-1000},{uuid:"u2",ml:250,timestamp:Date.now()-500}]})}); await esperar(600);
  t(ler().agua.length===3 && ler().agua.reduce((x,r)=>x+r.ml,0)===1500,"widget soma 750+250");
  const conf=a.enviados.filter(m=>m.t==="confirmar").pop(); t(conf && conf.uuids.length===2,"confirma os dois uuids");
  t(a.enviados.filter(m=>m.t==="aguaHoje").pop().ml===1500,"reenvia o total atualizado (1500)");
  a.ponte.onmessage({data:JSON.stringify({t:"agua",itens:[{uuid:"u1",ml:750,timestamp:Date.now()}]})}); await esperar(400);
  t(ler().agua.length===3,"uuid repetido não duplica");
  a.ponte.onmessage({data:JSON.stringify({t:"agua",itens:[{uuid:"x1",ml:0,timestamp:Date.now()},{uuid:"x2",ml:99999,timestamp:Date.now()},{uuid:"x3",ml:"a",timestamp:Date.now()},{uuid:"x4",ml:300,timestamp:"z"},null,{ml:200}]})}); await esperar(400);
  t(ler().agua.length===3,"itens inválidos ignorados");
  t(a.enviados.filter(m=>m.t==="confirmar").pop().uuids.includes("x1"),"inválidos são confirmados para sair da fila");
  a.ponte.onmessage({data:"lixo"}); a.ponte.onmessage({data:JSON.stringify({t:"agua",itens:null})}); await esperar(50); t(true,"malformada não quebra");
  const sem=await abrir({},false); t(true,"sem ponte (PWA) abre normal");

  console.log("== refeição livre ==");
  const d0=new Date(); d0.setHours(12,0,0,0); const seg=new Date(d0); seg.setDate(d0.getDate()-((d0.getDay()+6)%7));
  const domAnt=new Date(seg); domAnt.setDate(seg.getDate()-1);
  a=await abrir({refeicoes:[{id:"s",t:seg.getTime(),nome:"Pizza",livre:true},{id:"v",t:domAnt.getTime(),nome:"Burger",livre:true},{id:"q",t:d0.getTime(),nome:"X",livre:"sim"}]});
  t(txt(a.w).includes("nesta semana: 1 de 2"),"conta só a semana atual (seg a dom), padrão 2");
  clique(a.w,'[data-act="novaRef"]'); await esperar(100);
  digitar(a.w,$(a,"#rNome"),"Sorvete"); clique(a.w,'[data-act="refLivre"]'); await esperar(150);
  t($(a,"#rNome").value==="Sorvete" && $(a,'[data-act="refLivre"]').getAttribute("aria-pressed")==="true","marcar 'livre' não apaga o que foi digitado");
  clique(a.w,'[data-act="salvarRef"]'); await esperar(500);
  t(ler().refeicoes.some(r=>r.nome==="Sorvete"&&r.livre===true) && txt(a.w).includes("2 de 2"),"salva marcada e contador vai a 2 de 2");
  clique(a.w,'[data-act="novaRef"]'); await esperar(100);
  digitar(a.w,$(a,"#rNome"),"Coxinha"); clique(a.w,'[data-act="refLivre"]'); await esperar(100); clique(a.w,'[data-act="salvarRef"]'); await esperar(500);
  t(txt(a.w).includes("3 de 2 · 1 acima"),"acima do limite aparece");
  clique(a.w,'[data-act="abrirCfgDieta"]'); await esperar(100);
  digitar(a.w,$(a,"#cLivres"),"abc"); clique(a.w,'[data-act="salvarMetasDieta"]'); await esperar(200);
  digitar(a.w,$(a,"#cLivres"),"0"); clique(a.w,'[data-act="salvarMetasDieta"]'); await esperar(500);
  t(ler().meta.dieta.limiteLivres===0,"limite 0 salvo");
  clique(a.w,'[data-act="fecharCfgDieta"]'); await esperar(100);
  t(/nesta semana: 3(?! de)/.test(txt(a.w)),"sem limite mostra só a contagem");
  clique(a.w,'[data-act="aguaAdd"]'); await esperar(500);
  t(ler().refeicoes.find(r=>r.id==="q").livre===undefined && ler().meta.dieta.limiteLivres===0,"valor inválido de livre é descartado; limite preservado");

  console.log("== dados hostis ==");
  a=await abrir({agua:[null,"x",{t:1,ml:"a"},{id:"b",t:Date.now(),ml:-5},{id:"c",t:Date.now(),ml:99999},{id:"d",t:Date.now(),ml:300.4}],
    refeicoes:[null,{t:"x"},{id:"e",t:Date.now(),nome:"",kcal:"muito",p:-1,c:9999,g:20},{id:"f",t:Date.now(),nome:"  Pizza  ",kcal:800}],
    meta:{aba:"dieta",dieta:{metaAgua:"x",metaKcal:-3,garrafas:[null,{nome:"",ml:5},{nome:"Boa",ml:500},{nome:"Grande",ml:99999}]}}});
  await esperar(200); clique(a.w,'[data-act="nav"][data-v="treinar"]'); await esperar(500); clique(a.w,'[data-act="nav"][data-v="dieta"]'); await esperar(500);
  const s=ler();
  t(s.agua.length===1 && s.agua[0].ml===300,"água: só o registro válido (300 ml)");
  t(s.refeicoes.length===2 && s.refeicoes[0].nome==="Refeição" && s.refeicoes[0].kcal===undefined && s.refeicoes[0].p===undefined && s.refeicoes[0].c===undefined && s.refeicoes[0].g===20,"refeição: nome padrão, números ruins descartados, bom mantido");
  t(s.refeicoes[1].nome==="Pizza","nome aparado");
  t(s.meta.dieta.metaAgua===undefined && s.meta.dieta.garrafas.length===1 && s.meta.dieta.garrafas[0].nome==="Boa","config: meta ruim some, garrafas ruins saem");
  const tx=txt(a.w); t(!tx.includes("NaN") && !tx.includes("undefined") && tx.includes("300 ml de 3,5 L"),"tela sem NaN e com meta padrão");
  mem.clear(); mem.set("treino:v1",base({meta:{aba:"dieta",dieta:"lixo"}})); a=app(false); await esperar(300);
  t(!txt(a.w).includes("NaN") && txt(a.w).includes("de 3,5 L"),"meta.dieta inválida cai no padrão");
  fim();
})();
