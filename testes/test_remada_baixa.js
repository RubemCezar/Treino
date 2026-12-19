const {build,esperar,clique,t,fim} = require("./harness.js");
(async () => {
  console.log("== remada baixa: pegada aberta e fechada ==");
  const w=build(true).window; await esperar(200);
  clique(w,'[data-act="newRoutine"]'); await esperar(30);
  clique(w,'[data-act="pickRoutine"]'); await esperar(30);
  clique(w,'#float [data-act="mus"][data-m="Costas"]'); await esperar(30);
  const l=[...w.document.querySelectorAll('#float [data-act="choose"]')].map(x=>x.textContent);
  t(l.some(x=>/Remada baixa na polia pegada aberta/.test(x)), "Remada baixa na polia pegada aberta está em Costas");
  t(l.some(x=>/Remada baixa na polia pegada fechada/.test(x)), "Remada baixa na polia pegada fechada está em Costas");
  t(l.some(x=>/^\s*Remada baixa na polia(?!\s*pegada)/.test(x)), "Remada baixa na polia original continua existindo");
  const q=w.document.querySelector("#pq"); q.value="remada baixa"; q.dispatchEvent(new w.Event("input",{bubbles:true})); await esperar(30);
  const b=[...w.document.querySelectorAll('#float [data-act="choose"]')].map(x=>x.textContent);
  t(b.length===3, "busca 'remada baixa' acha 3 (viu "+b.length+")");
  fim();
})();
