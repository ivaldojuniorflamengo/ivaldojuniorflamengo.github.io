// Robô de cortes · passo 2: para cada vídeo da fila, abre o formulário em modo automático e espera o resultado.
// A página faz tudo (programa, transcrição, checklist, cortes, Notion, Doc e WhatsApp); aqui só se registra o resultado.
const fs=require("fs"), path=require("path"); const { chromium }=require("playwright");
const ARQ=path.join(__dirname,"estado.json");
const PAGINA=process.env.PAGINA||"https://ivaldojuniorflamengo.github.io/fluxo-divulgacao-teste/";
const TESTE=(process.env.TESTE||"1")!=="0";
const CODIGO=process.env.FLUXO_CODIGO||"";
(async()=>{
  const fila=JSON.parse(process.env.FILA||"[]"); if(!fila.length) return;
  if(!CODIGO){ console.log("Falta o código de acesso (segredo FLUXO_CODIGO no GitHub). Nada foi rodado."); process.exitCode=1; return; }
  const est=JSON.parse(fs.readFileSync(ARQ,"utf8")); est.videos=est.videos||{};
  const b=await chromium.launch();
  for(const x of fila){
    const pg=await b.newPage();
    await pg.addInitScript(c=>{ try{ localStorage.setItem("fluxo-divulgacao-acesso",JSON.stringify({code:c,nome:"Robô de cortes"})); }catch(e){} },CODIGO);
    const q=new URLSearchParams({auto:"1",v:x.v,titulo:x.titulo||"",pub:x.pub||"",desc:(x.desc||"").slice(0,1500),tentativa:String(x.tentativa),...(x.ultima?{ultima:"1"}:{}),...(TESTE?{teste:"1"}:{})});
    console.log(`\n▶ ${x.v} · ${x.titulo} (tentativa ${x.tentativa})`);
    let A={status:"erro",motivo:"tempo esgotado"};
    try{
      await pg.goto(PAGINA+"?"+q.toString(),{waitUntil:"domcontentloaded",timeout:60000});
      const t0=Date.now();
      while(Date.now()-t0<55*60e3){ const s=await pg.evaluate(()=>window.__auto&&{...window.__auto}).catch(()=>null); if(s&&s.status&&s.status!=="rodando"){ A=s; break; } await pg.waitForTimeout(5000); }
    }catch(e){ A={status:"erro",motivo:e.message}; }
    await pg.close();
    const r=est.videos[x.v]||{}; r.titulo=x.titulo; r.tentativas=x.tentativa; r.status=A.status; r.programa=A.programa||r.programa; r.quando=new Date().toISOString();
    if(A.status==="sem_transcricao"){ r.status=x.ultima?"desistiu":"aguardando_legenda"; r.proxima=new Date(Date.now()+25*60e3).toISOString(); }
    if(A.motivo) r.motivo=String(A.motivo).slice(0,200);
    est.videos[x.v]=r;
    console.log(`  resultado: ${r.status}${r.programa?" · "+r.programa:""}${r.motivo?" · "+r.motivo:""}`); (A.etapas||[]).forEach(e=>console.log("   · "+e));
    fs.writeFileSync(ARQ,JSON.stringify(est,null,2)+"\n");
  }
  await b.close();
})();
