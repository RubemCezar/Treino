// O widget troca o valor de um botão: a página grava e devolve ao widget
const {JSDOM}=require("jsdom"), fs=require("fs");
const {esperar,t,fim,mem}=require("./harness.js");
(async()=>{
  const enviados=[], ponte={postMessage:s=>enviados.push(JSON.parse(s))};
  const html=fs.readFileSync(__dirname+"/../index.html","utf8");
  const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://rubemcezar.github.io/Treino/",pretendToBeVisual:true,
    beforeParse(w){ w.TreinoPonte=ponte; w.scrollTo=()=>{}; }});
  await esperar(300);
  const ultima=()=>enviados.filter(m=>m.t==="aguaHoje").pop();
  ponte.onmessage({data:JSON.stringify({t:"garrafas",itens:[{i:0,ml:750},{i:99,ml:100},{i:1,ml:0}]})}); await esperar(500);
  t(ultima().garrafas[0].ml===750,"valor novo volta para o widget");
  t(ultima().garrafas[1].ml===300 && ultima().garrafas.length===5,"posição ou valor inválido é ignorado");
  const n=enviados.filter(m=>m.t==="aguaHoje").length;
  ponte.onmessage({data:JSON.stringify({t:"garrafas",itens:[{i:0,ml:750}]})}); await esperar(100);
  t(enviados.filter(m=>m.t==="aguaHoje").length===n+1,"troca repetida também é respondida");
  fim();
})();
