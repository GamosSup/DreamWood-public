const C='dw-v204';
const PREWARM=['./','index.html','styles.css?v=204','app.js?v=204','dgx.js?v=204','attract.js?v=204','ext1.js?v=204','ext2.js?v=204','ext3.js?v=204','ext4.js?v=204','myfiles.js?v=204','today.js?v=204','roted.js?v=204','xlsx.js?v=204','stickers/logo.webp','stickers/acorn.svg','stickers/balloon.svg','stickers/butterfly.svg','stickers/cherry.svg','stickers/cupcake.svg','stickers/drum.svg','stickers/flower.svg','stickers/leaf.svg','stickers/moon.svg','stickers/mushroom.svg','stickers/paw.svg','stickers/pumpkin.svg','stickers/rainbow.svg','stickers/snow.svg','stickers/star.svg','stickers/sun.svg','stickers/umbrella.svg','stickers/drop.svg','stickers/mountain.svg','stickers/wind.svg','stickers/city.svg','stickers/dome.svg','stickers/mascot-hi.webp','stickers/mascot-balloon.webp','stickers/pushok.webp','stickers/sunglasses.webp','stickers/cloud.webp','stickers/tree.webp','stickers/smile.webp','stickers/sparkle.webp','stickers/burst.webp','stickers/bird.webp','stickers/heart.webp','stickers/thumb.webp','stickers/gold/mentor.webp','stickers/gold/gem-1.svg','stickers/gold/gem-2.svg','stickers/gold/gem-3.svg','stickers/gold/gem-4.svg','stickers/gold/gem-5.svg','stickers/gold/gem-6.svg','stickers/gold/gem-7.svg','stickers/gold/gem-8.svg','stickers/gold/gem-9.svg','rep.js?v=204','plan.js?v=204','grow.js?v=204','pet.js?v=204','game.js?v=204','gacha.js?v=204','gacha2.js?v=204','gacha3.js?v=204','gacha4.js?v=204','companion.js?v=204','prof.js?v=204','pet25d.js?v=204','gold.js?v=204','brief.js?v=204','fx.js?v=204','qc.js?v=204','push.js?v=204','tour.js?v=204','personnel.js?v=204','admissions.js?v=204','daily_manager.js?v=204','handover.js?v=204','animation_staging.js?v=204','animation_home.js?v=204','animation_shell.js?v=204','animation_requests.js?v=204','animation_posts.js?v=204','animation_team.js?v=204','animation_personnel.js?v=204','animation_pet.js?v=204','animation_gacha.js?v=204','animation_knowledge.js?v=204','animation_photo.js?v=204','world.js?v=204','competitors.js?v=204','pet_world.js?v=204','replacement.js?v=204','config.js?v=204','logo.js?v=204','quiz.js?v=204','stickers/laguna-landscape.webp','laguna.css?v=204','laguna.js?v=204','manifest.webmanifest','icons/icon.svg'];
const BUILD=C.slice('dw-v'.length);
const CORE=['styles.css','laguna.css','logo.js','config.js','app.js','quiz.js','laguna.js'];
const scope=self.registration.scope;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function warm(cache,url){
  const key=new URL(url,scope).href;
  if(!await cache.match(key))await cache.add(key);
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(C);
  const root=new URL('./',scope).href;
  const page=await fetch(root,{cache:'reload'});
  if(!page.ok||!(await page.clone().text()).includes('app.js?v='+BUILD))throw new Error('Shell not ready');
  await Promise.all([
    c.put(root,page.clone()),c.put(new URL('index.html',scope).href,page),
    ...CORE.map(name=>warm(c,name+'?v='+BUILD))
  ]);
  await self.skipWaiting();
})()));
// Остальное загружается небольшими порциями уже после подключения новой версии.
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  await self.clients.claim();
  const old=(await caches.keys()).filter(k=>/^dw-v\d+$/.test(k)&&k!==C)
    .sort((a,b)=>parseInt(b.slice(4),10)-parseInt(a.slice(4),10));
  await Promise.all(old.slice(1).map(k=>caches.delete(k)));
})()));
let restWarm;
async function warmRest(){
  const c=await caches.open(C);
  const rest=PREWARM.slice(2).filter(url=>!CORE.some(name=>url===name+'?v='+BUILD));
  await pause(900);
  for(let i=0;i<rest.length;i+=3){
    await Promise.allSettled(rest.slice(i,i+3).map(url=>warm(c,url)));
    await pause(100);
  }
}
self.addEventListener('message',e=>{
  if(e.data?.type!=='dw-warm')return;
  if(!restWarm)restWarm=warmRest().catch(()=>{restWarm=null});
  e.waitUntil(restWarm);
});
// Сначала свежая страница; при слабой связи доступна сохранённая копия.
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);
if(q.method!=='GET'||u.origin!==location.origin||/^\/(api|sb)\//.test(u.pathname))return;
e.respondWith((async()=>{
  const c=await caches.open(C),hit=await c.match(q,{ignoreSearch:q.mode==='navigate'});
  if(hit&&q.mode!=='navigate'&&/[?&]v=\d+/.test(u.search))return hit; // версионные файлы не меняются: отдаём сразу из памяти, без ожидания сети
  const fresh=q.mode==='navigate'&&u.searchParams.has('refresh');
  const net=fetch(q,fresh?{cache:'reload'}:undefined).then(r=>{
    if(r&&r.ok){c.put(q,r.clone()).catch(()=>{});return r;}
    return hit&&r.status>=500?hit:r;
  });
  if(!hit)return q.mode==='navigate'?net.catch(async()=>await c.match(new URL('index.html',scope).href)||Response.error()):
    net.catch(async()=>await caches.match(q)||Response.error());
  // На новом открытии даём свежей странице больше времени, но оставляем офлайн-копию.
  const slow=new Promise(res=>setTimeout(()=>res(hit),fresh?6500:q.mode==='navigate'?3400:1220));
  e.waitUntil(net.catch(()=>{}));
  return Promise.race([net.catch(()=>hit),slow]);
})())});

self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(_){d={title:'Дримвуд',body:e.data?e.data.text():''}}
const u=!!d.urgent;
e.waitUntil(self.registration.showNotification(d.title||'Дримвуд',{body:d.body||'',icon:'icons/icon-192.png',badge:'icons/icon-192.png',tag:d.tag||undefined,renotify:true,silent:false,requireInteraction:u,vibrate:u?[600,200,600,200,600,200,600,200,600]:[200,100,200],timestamp:Date.now(),data:{link:d.link||null}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const link=e.notification.data&&e.notification.data.link;
e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{const c=cs[0];if(c){c.focus();if(link)c.postMessage({go:link});return}return self.clients.openWindow('./'+(link?'?go='+encodeURIComponent(link):''))}))});
















