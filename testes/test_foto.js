const fs=require("fs"),path=require("path"),{JSDOM}=require("jsdom");
const {esperar,clique,digitar,txt,mem,t,fim}=require("./harness.js");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const pedidos=[]; let resposta={status:200,corpo:null,atraso:10};
const ok=o=>({candidates:[{content:{parts:[{text:typeof o==="string"?o:JSON.stringify(o)}]}}]});
function app(chave){
  const dom=new JSDOM(`<!doctype html><html><head></head><body>${html}</body></html>`,{runScripts:"dangerously",pretendToBeVisual:true,url:"https://x.test/",
    beforeParse(w){ w.storage={get:async k=>{ if(!mem.has(k)) throw new Error("v"); return {key:k,value:mem.get(k)}; },set:async(k,v)=>{mem.set(k,v);return{key:k,value:v};}};
      if(chave) w.localStorage.setItem("treino:gemini",JSON.stringify({chave}));
      w.fetch=async(url,o)=>{ pedidos.push({url,o}); const r=resposta; await new Promise(k=>setTimeout(k,r.atraso)); if(r.status==="rede") throw new Error("x");
        return {ok:r.status===200,status:r.status,json:async()=>r.corpo}; };
    }});
  return {w:dom.window};
}
const ler=()=>JSON.parse(mem.get("treino:v1"));
const $=(a,s)=>a.w.document.querySelector(s);
async function abrir(chave){ mem.clear(); mem.set("treino:v1",JSON.stringify({custom:[],sessions:[],cardio:[],medidas:[],routines:[],active:null,meta:{aba:"dieta"}})); const a=app(chave); await esperar(300); clique(a.w,'[data-act="novaRef"]'); await esperar(100); return a; }
async function foto(a,espera){ const i=$(a,"#rFoto"); const f=new a.w.File([new Uint8Array([255,216,255,1,2,3])],"f.jpg",{type:"image/jpeg"});
  Object.defineProperty(i,"files",{value:[f],configurable:true}); i.dispatchEvent(new a.w.Event("change",{bubbles:true})); await esperar(espera||300); }
const CHAVE="AIza-teste-0123456789abcdef";
(async()=>{
  console.log("== sem chave ==");
  let a=await abrir("");
  t($(a,"#iaChave") && !$(a,"#rFoto"),"pede a chave antes");
  digitar(a.w,$(a,"#iaChave"),"curta"); clique(a.w,'[data-act="iaSalvarChave"]'); await esperar(100);
  t($(a,"#iaChave"),"chave curta recusada");
  digitar(a.w,$(a,"#rNome"),"frango 150 g"); digitar(a.w,$(a,"#iaChave"),CHAVE); clique(a.w,'[data-act="iaSalvarChave"]'); await esperar(150);
  t($(a,"#rFoto") && $(a,"#rNome").value==="frango 150 g","com chave aparece o botão da foto e o texto fica");

  console.log("== estimativa ==");
  resposta={status:200,atraso:10,corpo:ok({descricao:"Prato com frango",itens:[{alimento:"arroz",porcao:"150 g"},{alimento:"frango",porcao:"150 g"}],kcal:612.4,p:48,c:60,g:14})};
  await foto(a);
  t($(a,"#r_kcal").value==="612" && $(a,"#r_p").value==="48" && $(a,"#r_c").value==="60" && $(a,"#r_g").value==="14","preenche kcal e macros");
  t($(a,"#rNome").value==="frango 150 g","não troca o nome que o usuário escreveu");
  const ped=pedidos[pedidos.length-1], corpo=JSON.parse(ped.o.body);
  t(ped.url.includes("/models/gemini-3.5-flash:generateContent") && !ped.url.includes(CHAVE),"endereço certo, sem a chave na URL");
  t(ped.o.headers["x-goog-api-key"]===CHAVE,"chave vai no cabeçalho");
  t(corpo.contents[0].parts[0].inline_data.data==="/9j/AQID" && corpo.contents[0].parts[1].text.includes("frango 150 g"),"manda a foto e a dica");
  t(txt(a.w).includes("arroz 150 g"),"mostra os itens estimados");
  digitar(a.w,$(a,"#r_kcal"),"700"); clique(a.w,'[data-act="refLivre"]'); await esperar(100);
  clique(a.w,'[data-act="salvarRef"]'); await esperar(600);
  let r=ler().refeicoes[0]; t(r.kcal===700 && r.livre===true && r.p===48,"salva com a correção do usuário");
  t(!mem.get("treino:v1").includes(CHAVE),"chave fora do estado salvo (e do backup)");

  console.log("== respostas ruins ==");
  clique(a.w,'[data-act="novaRef"]'); await esperar(100);
  for(const [st,corpo,msg] of [[429,null,"Limite gratuito"],[403,null,"Confira a chave"],[404,null,"Modelo não encontrado"],[500,null,"falhou (500)"],["rede",null,"Confira a internet"],
      [200,ok({erro:"sem comida"}),"identificar comida"],[200,ok("isto não é json"),"Não consegui estimar"],[200,{},"Não consegui estimar"]]){
    resposta={status:st,corpo,atraso:5}; await foto(a,200);
    t(txt(a.w).includes(msg) && $(a,"#r_kcal").value==="","aviso: "+msg);
  }
  resposta={status:200,atraso:5,corpo:ok('```json\n{"descricao":"<img src=x onerror=alert(1)>","itens":[{"alimento":"<b>x</b>"}],"kcal":-5,"p":"muito","c":99999,"g":10}\n```')};
  await foto(a);
  t($(a,"#r_kcal").value==="" && $(a,"#r_p").value==="" && $(a,"#r_c").value==="" && $(a,"#r_g").value==="10","números absurdos ficam em branco");
  t(!$(a,".sheet img") && !$(a,".sheet b"),"texto da IA não vira HTML");

  console.log("== fechar no meio ==");
  resposta={status:200,atraso:250,corpo:ok({descricao:"Pizza",kcal:900,p:30,c:100,g:40,itens:[]})};
  clique(a.w,'[data-act="fecharRef"]'); await esperar(100); clique(a.w,'[data-act="novaRef"]'); await esperar(100);
  await foto(a,30); t($(a,"#rFoto").disabled && txt(a.w).includes("Analisando"),"mostra que está analisando");
  clique(a.w,'[data-act="fecharRef"]'); await esperar(100); clique(a.w,'[data-act="novaRef"]'); await esperar(400);
  t($(a,"#r_kcal").value==="" && !$(a,"#rFoto").disabled,"resposta atrasada não cai em outro formulário");
  fim();
})();
