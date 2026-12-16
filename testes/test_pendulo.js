const {build,esperar,clique,t,fim,mem} = require("./harness.js");
(async () => {
  console.log("== agachamento pêndulo ==");
  const w=build(true).window; await esperar(200);
  clique(w,'[data-act="newRoutine"]'); await esperar(30);
  clique(w,'[data-act="pickRoutine"]'); await esperar(30);
  clique(w,'#float [data-act="mus"][data-m="Quadríceps"]'); await esperar(30);
  const l=[...w.document.querySelectorAll('#float [data-act="choose"]')].map(x=>x.textContent);
  t(l.some(x=>/Agachamento pêndulo/.test(x)), "Agachamento pêndulo está em Quadríceps");
  const q=w.document.querySelector("#pq"); q.value="pendulo"; q.dispatchEvent(new w.Event("input",{bubbles:true})); await esperar(30);
  const b=[...w.document.querySelectorAll('#float [data-act="choose"]')].map(x=>x.textContent);
  t(b.length===1 && /pêndulo/.test(b[0]), "busca 'pendulo' (sem acento) acha só ele (viu "+b.length+")");
  fim();
})();
