const C='dw-v202';
const PREWARM=['./','index.html','styles.css?v=202','app.js?v=202','dgx.js?v=202','attract.js?v=202','ext1.js?v=202','ext2.js?v=202','ext3.js?v=202','ext4.js?v=202','myfiles.js?v=202','today.js?v=202','roted.js?v=202','xlsx.js?v=202','stickers/logo.webp','stickers/acorn.svg','stickers/balloon.svg','stickers/butterfly.svg','stickers/cherry.svg','stickers/cupcake.svg','stickers/drum.svg','stickers/flower.svg','stickers/leaf.svg','stickers/moon.svg','stickers/mushroom.svg','stickers/paw.svg','stickers/pumpkin.svg','stickers/rainbow.svg','stickers/snow.svg','stickers/star.svg','stickers/sun.svg','stickers/umbrella.svg','stickers/drop.svg','stickers/mountain.svg','stickers/wind.svg','stickers/city.svg','stickers/dome.svg','stickers/mascot-hi.webp','stickers/mascot-balloon.webp','stickers/pushok.webp','stickers/sunglasses.webp','stickers/cloud.webp','stickers/tree.webp','stickers/smile.webp','stickers/sparkle.webp','stickers/burst.webp','stickers/bird.webp','stickers/heart.webp','stickers/thumb.webp','stickers/gold/mentor.webp','stickers/gold/gem-1.svg','stickers/gold/gem-2.svg','stickers/gold/gem-3.svg','stickers/gold/gem-4.svg','stickers/gold/gem-5.svg','stickers/gold/gem-6.svg','stickers/gold/gem-7.svg','stickers/gold/gem-8.svg','stickers/gold/gem-9.svg','rep.js?v=202','plan.js?v=202','grow.js?v=202','pet.js?v=202','game.js?v=202','gacha.js?v=202','gacha2.js?v=202','gacha3.js?v=202','gacha4.js?v=202','companion.js?v=202','prof.js?v=202','pet25d.js?v=202','gold.js?v=202','brief.js?v=202','fx.js?v=202','qc.js?v=202','push.js?v=202','tour.js?v=202','personnel.js?v=202','admissions.js?v=202','daily_manager.js?v=202','handover.js?v=202','animation_staging.js?v=202','animation_home.js?v=202','animation_shell.js?v=202','animation_requests.js?v=202','animation_posts.js?v=202','animation_team.js?v=202','animation_personnel.js?v=202','animation_pet.js?v=202','animation_gacha.js?v=202','animation_knowledge.js?v=202','animation_photo.js?v=202','world.js?v=202','competitors.js?v=202','pet_world.js?v=202','replacement.js?v=202','config.js?v=202','logo.js?v=202','quiz.js?v=202','stickers/laguna-landscape.webp','laguna.css?v=202','laguna.js?v=202','manifest.webmanifest','icons/icon.svg'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(C);
  // Сначала оболочка, затем небольшие порции: установка кэша не блокирует обычную загрузку страницы.
  await c.addAll(PREWARM.slice(0,2));
  for(let i=2;i<PREWARM.length;i+=4){
    await Promise.allSettled(PREWARM.slice(i,i+4).map(async url=>{
      if(!await c.match(url))await c.add(url);
    }));
  }
  await self.skipWaiting();
})()));
// Новая версия подхватывается при следующем открытии, не прерывая текущий тест перезагрузкой.
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(async ks=>{
  await Promise.all(ks.filter(k=>/^dw-v\d+$/.test(k)&&k!==C).map(k=>caches.delete(k)));
  await self.clients.claim();
})));
// Сначала свежая страница; при слабой связи доступна сохранённая копия.
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);
if(q.method!=='GET'||u.origin!==location.origin||/^\/(api|sb)\//.test(u.pathname))return;
e.respondWith((async()=>{
  const c=await caches.open(C),hit=await c.match(q,{ignoreSearch:q.mode==='navigate'});
  if(hit&&q.mode!=='navigate'&&/[?&]v=\d+/.test(u.search))return hit; // версионные файлы не меняются: отдаём сразу из памяти, без ожидания сети
  const net=fetch(q).then(r=>{if(r&&r.ok){c.put(q,r.clone())}return r});
  if(!hit)return q.mode==='navigate'?net.catch(async()=>await c.match('index.html')||Response.error()):net;
  // На новом открытии даём свежей странице больше времени, но оставляем офлайн-копию.
  const slow=new Promise(res=>setTimeout(()=>res(hit),q.mode==='navigate'?3400:1220));
  e.waitUntil(net.catch(()=>{}));
  return Promise.race([net.catch(()=>hit),slow]);
})())});

self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(_){d={title:'Дримвуд',body:e.data?e.data.text():''}}
const u=!!d.urgent;
e.waitUntil(self.registration.showNotification(d.title||'Дримвуд',{body:d.body||'',icon:'icons/icon-192.png',badge:'icons/icon-192.png',tag:d.tag||undefined,renotify:true,silent:false,requireInteraction:u,vibrate:u?[600,200,600,200,600,200,600,200,600]:[200,100,200],timestamp:Date.now(),data:{link:d.link||null}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const link=e.notification.data&&e.notification.data.link;
e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{const c=cs[0];if(c){c.focus();if(link)c.postMessage({go:link});return}return self.clients.openWindow('./'+(link?'?go='+encodeURIComponent(link):''))}))});
















