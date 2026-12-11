// Общие компоненты: шторки, список зон парка, сжатие изображений и ссылки на вложения
const PARK_ZONES=['Данделион','Карусель','Джипы','Шахта','Кон-Тики','Плющ','Дерево приключений','Бабл хаус','Лес Чудес','Веревочный лагерь','Золото','Гольф','Альфа','Боулинг','Кино','VR-арена','Аквазона Кит','Визги-брызги','Купол','Сухие горки','Студия волшебных образов','Квесты/Роботы','Терраса','Бильярд','Няня 1','Няня 2','Детский клуб','Общая территория','Другое'];
const fileUrlCache=new Map();

// универсальное окно
function uiSheet(title,render,onClose,cls){
  const ov=document.createElement('div');ov.className='ov';
  const close=(refresh=true)=>{ov.remove();document.body.style.overflow='';if(refresh){if(onClose)onClose();}};
  const paint=async()=>{
    ov.innerHTML=`<div class="sheet ${cls||''}"><div class="sh"><button class="x" id="bk" aria-label="Назад">←</button><b>${title}</b><span></span></div><div class="sb col" id="sbd"></div></div>`;
    ov.querySelector('#bk').onclick=()=>close();
    await render(ov.querySelector('#sbd'),paint,close);
  };
  ov.onclick=e=>{if(e.target===ov)close()};
  document.body.appendChild(ov);document.body.style.overflow='hidden';paint();return ov;
}

// ---------- файлы ----------
const DRV_K={dg:'dg',inc:'inc',repairs:'repairs',wo:'wo',my:'my'};
// отправка файла на Google Drive через /api/upload. Возвращает {id} или {err, off} (off — Drive не настроен, нужен запасной путь)
async function driveSend(bucket,rec,file){
  if(S.driveOff)return {off:1};
  try{
    const ses=(await sb.auth.getSession()).data.session;if(!ses)return {off:1};
    const r=await fetch('/api/upload',{method:'POST',headers:{authorization:'Bearer '+ses.access_token,'x-kind':DRV_K[bucket],'x-rec':rec,'x-name':encodeURIComponent(file.name||'file'),'content-type':file.type||'application/octet-stream'},body:file});
    const j=await r.json().catch(()=>({}));
    if(r.ok&&j.id)return {id:j.id};
    if(r.status===501||r.status===404||r.status===405){S.driveOff=1;return {off:1}}
    if(r.status===413)return {err:j.message||'Файл слишком большой'};
    return {off:1,err:j.message||('Drive: '+r.status)};
  }catch(e){return {off:1,err:String(e.message||e)}}
}
async function uiUrl(path,bucket='dg'){
  const key=bucket+'/'+path,c=fileUrlCache.get(key);if(c&&c.exp>Date.now())return c.url;
  if(path.startsWith('drive:')){
    try{const ses=(await sb.auth.getSession()).data.session;
      const r=await fetch(`/api/link?k=${DRV_K[bucket]}&id=${encodeURIComponent(path.slice(6))}`,{headers:{authorization:'Bearer '+ses.access_token}});
      const j=await r.json();if(!r.ok||!j.url)return null;fileUrlCache.set(key,{url:j.url,exp:Date.now()+3300e3});return j.url}catch(e){return null}
  }
  const r=await sb.storage.from(bucket).createSignedUrl(path,3600);if(r.error)return null;
  fileUrlCache.set(key,{url:r.data.signedUrl,exp:Date.now()+3300e3});return r.data.signedUrl;
}
// файл не открылся (например, он лежит на Диске, а «сервер файлов» на этом сайте не настроен) — показываем это, а не прячем
function uiMiss(y){return `<div class="card pad muted" style="border-radius:14px">${/^video\//.test(y.mime||'')?'🎬':'📷'} ${esc(y.name||'файл')}<br><small>Не открылось на этом сайте. Если файл лежит на Диске, откройте заявку через dreamwood.pages.dev.</small></div>`}
function uiShrink(file,max=1600){
  return new Promise(res=>{
    if(!/^image\/(jpeg|png|webp)/.test(file.type))return res(file);
    const img=new Image(),u=URL.createObjectURL(file);
    img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      c.toBlob(b=>{URL.revokeObjectURL(u);res(b?new File([b],file.name.replace(/\.\w+$/,'')+'.jpg',{type:'image/jpeg'}):file)},'image/jpeg',.82)};
    img.onerror=()=>{URL.revokeObjectURL(u);res(file)};img.src=u;
  });
}
