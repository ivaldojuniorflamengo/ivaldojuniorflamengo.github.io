// Robô de cortes · passo 1: olha o canal da FlamengoTV e monta a fila de vídeos novos para analisar.
// Roda a cada 10 minutos (GitHub Actions). Não precisa de chave: usa o feed público do canal no YouTube.
// Entram: vídeos longos (não Shorts), que não sejam live, publicados depois de "desde" e ainda não resolvidos.
const fs=require("fs"), path=require("path");
const CANAL="UCOa-WaNwQaoyFHLCDk7qKIw"; // youtube.com/@flamengo (FlamengoTV)
const ARQ=path.join(__dirname,"estado.json");
const MAX_TENTATIVAS=4; // sem transcrição: nova tentativa a cada ~30 minutos, 4 vezes (cerca de 2 horas)
(async()=>{
  const est=JSON.parse(fs.readFileSync(ARQ,"utf8")); est.videos=est.videos||{};
  const manual=(process.argv[2]||"").trim(); const agora=Date.now(); const fila=[];
  const xml=await (await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CANAL}`)).text();
  const ent=[...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m=>{ const e=m[1], g=r=>(e.match(r)||[])[1]||"";
    const dec=t=>t.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">");
    return {v:g(/<yt:videoId>([^<]+)/),titulo:dec(g(/<title>([^<]*)/)),pub:g(/<published>([^<]+)/),link:g(/<link rel="alternate" href="([^"]+)"/),desc:dec(g(/<media:description>([\s\S]*?)<\/media:description>/))}; });
  for(const x of ent){
    const r=est.videos[x.v]||{};
    if(manual){ if(x.v===manual) fila.push({...x,tentativa:(r.tentativas||0)+1}); continue; }
    if(!/\/watch\?v=/.test(x.link)) continue;                          // Shorts ficam de fora
    if(/AO VIVO|🔴|\bLIVE\b/i.test(x.titulo)) continue;                 // lives ficam de fora
    if(new Date(x.pub)<new Date(est.desde)) continue;                   // só depois que o robô foi ligado
    if(["ok","fora_do_fluxo","ja_existe","erro","desistiu"].includes(r.status)) continue;
    if((r.tentativas||0)>=MAX_TENTATIVAS) continue;
    if(r.proxima&&new Date(r.proxima).getTime()>agora) continue;
    fila.push({...x,tentativa:(r.tentativas||0)+1});
  }
  if(manual&&!fila.length) fila.push({v:manual,titulo:"",pub:"",link:"https://www.youtube.com/watch?v="+manual,desc:"",tentativa:1});
  const ultimas=fila.map(f=>({...f,ultima:f.tentativa>=MAX_TENTATIVAS}));
  console.log(`Feed: ${ent.length} vídeos recentes · na fila: ${ultimas.length}`); ultimas.forEach(f=>console.log(` - ${f.v} · ${f.titulo} · tentativa ${f.tentativa}`));
  if(process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT,`fila=${JSON.stringify(ultimas)}\n`);
})().catch(e=>{ console.error("Erro ao ler o canal:",e.message); if(process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT,"fila=[]\n"); });
