// Временный интерфейс команды анимации. Сервер хранит принадлежность отдельно от парка.
function animationMoscowDay(){const a=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>a.find(x=>x.type===k).value).join('-')}
function animationPetHelper(cfg){
 if(!cfg||!S.uid||S.department!=='animation'||(typeof isAdmin==='function'&&isAdmin()))return;
 let button=document.getElementById('anim-pet-helper');const uid=S.uid,key='dw-animation-pet-position:'+uid;
 if(!button){button=document.createElement('button');button.type='button';button.id='anim-pet-helper';button.className='anim-pet-helper';button.setAttribute('aria-label','Помощник-питомец. Нажми для подсказок или перетащи');document.body.appendChild(button);
  const place=(x,y,save)=>{const rect=button.getBoundingClientRect(),left=Math.max(6,Math.min(innerWidth-rect.width-6,x)),top=Math.max(6,Math.min(innerHeight-rect.height-6,y));Object.assign(button.style,{left:left+'px',top:top+'px',right:'auto',bottom:'auto'});if(save)try{localStorage.setItem(key,JSON.stringify({left,top}))}catch(e){}};
  try{const pos=JSON.parse(localStorage.getItem(key)||'null');if(Number.isFinite(pos?.left)&&Number.isFinite(pos?.top))requestAnimationFrame(()=>place(pos.left,pos.top,false))}catch(e){}
  let down=null,moved=false;button.addEventListener('pointerdown',e=>{if(e.button!==0)return;const rect=button.getBoundingClientRect();down={x:e.clientX,y:e.clientY,left:rect.left,top:rect.top};moved=false;button.setPointerCapture(e.pointerId)});
  button.addEventListener('pointermove',e=>{if(!down)return;const dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.hypot(dx,dy)>6)moved=true;if(moved){document.getElementById('anim-pet-helper-panel')?.remove();place(down.left+dx,down.top+dy,false)}});
  button.addEventListener('pointerup',e=>{if(!down)return;if(moved){const rect=button.getBoundingClientRect();place(rect.left,rect.top,true)}down=null});button.addEventListener('pointercancel',()=>{down=null;moved=false});
  button.addEventListener('click',()=>{if(moved){moved=false;return}const old=document.getElementById('anim-pet-helper-panel');if(old){old.remove();return}const panel=document.createElement('div');panel.id='anim-pet-helper-panel';panel.className='anim-pet-helper-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Подсказки питомца');panel.innerHTML='<b>Привет! Я рядом 💛</b><span>Помогу быстро открыть нужное.</span><button type="button" data-helper-go="pet">🐾 Мой питомец</button><button type="button" data-helper-go="home">📅 Мой день и график</button><button type="button" data-helper-go="gacha">🎁 Мои вещи</button><button type="button" data-helper-close>Закрыть</button>';document.body.appendChild(panel);const rect=button.getBoundingClientRect(),width=panel.offsetWidth,height=panel.offsetHeight;panel.style.left=Math.max(6,Math.min(innerWidth-width-6,rect.left+rect.width/2-width/2))+'px';panel.style.top=Math.max(6,Math.min(innerHeight-height-6,rect.top-height-8))+'px';panel.querySelectorAll('[data-helper-go]').forEach(el=>el.onclick=()=>{panel.remove();window.animationShellOpen?.(el.dataset.helperGo)});panel.querySelector('[data-helper-close]').onclick=()=>{panel.remove();button.focus()}});
 }
 if(!window._animationPetHelperResize){window._animationPetHelperResize=true;window.addEventListener('resize',()=>{const el=document.getElementById('anim-pet-helper');document.getElementById('anim-pet-helper-panel')?.remove();if(!el||!el.style.left)return;const rect=el.getBoundingClientRect();el.style.left=Math.max(6,Math.min(innerWidth-rect.width-6,rect.left))+'px';el.style.top=Math.max(6,Math.min(innerHeight-rect.height-6,rect.top))+'px'})}
 button._petCfg=cfg;button.innerHTML='<span class="anim-pet-helper-art">'+petSvg(cfg,{vb:[0,-70,320,500]})+'</span><span>Подсказки</span>';
}
async function animationTryEnter(){
 const r=await sb.from('animation_memberships').select('status').eq('user_id',S.uid).maybeSingle();
 if(r.error){
  window.__dwReady = true;
  nav.hidden=true;
  app.innerHTML=`<div style="margin-top:30px"><div style="font-size:52px">📡</div><h1>Нет связи с сервером</h1><p class="muted">Не удалось проверить доступ к разделу анимации. Проверь интернет и попробуй ещё раз.</p><button class="btn" id="anim_retry">Повторить</button><p class="muted" style="margin-top:12px">Если адрес долго не открывается, попробуй <a href="https://dreamwod.ru">dreamwod.ru</a> или <a href="https://shubalovesyou.ru">shubalovesyou.ru</a>.</p></div>`;
  app.querySelector('#anim_retry').onclick=()=>animationTryEnter();
  return true;
 }
 if(r.data?.status!=='approved')return false;
 const day=parkToday(),check=await sb.rpc('animation_my_schedule',{p_from:day,p_to:day});
 if(check.error)return false;
 if(await animationRequireProfile())return true;
 await animationHome();return true;
}
async function animationHome(){
 S.department='animation';if(window.animationShellDraw)animationShellDraw('home');else nav.hidden=true;
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit'}).formatToParts(new Date()),current=parts.find(x=>x.type==='year').value+'-'+parts.find(x=>x.type==='month').value,ym=/^\d{4}-(0[1-9]|1[0-2])$/.test(S.animMyMonth||'')?S.animMyMonth:current,[year,mm]=ym.split('-').map(Number),month=mm-1,first=new Date(year,month,1),last=new Date(year,month+1,0);
 const toDay=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const today=animationMoscowDay(),[r,c,rest,gift,quest,alerts,pet]=await Promise.all([sb.rpc('animation_my_schedule',{p_from:toDay(first),p_to:toDay(last)}),sb.from('animation_checkins').select('day').eq('user_id',S.uid).eq('day',today).maybeSingle(),sb.from('animation_rest_confirmations').select('day').eq('user_id',S.uid).eq('day',today).maybeSingle(),sb.rpc('animation_gacha_info'),sb.rpc('animation_quest_status'),sb.rpc('animation_alerts'),sb.rpc('animation_pet_status')]);
 const rows=r.data||[],todayResult=ym===today.slice(0,7)?r:await sb.rpc('animation_my_schedule',{p_from:today,p_to:today}),label=first.toLocaleDateString('ru-RU',{month:'long',year:'numeric'}),work=(todayResult.data||[]).some(x=>x.day===today),confirmed=!!c.data;
 const petColors={fox:'c_or',bear:'c_br',bunny:'c_li',dragon:'c_gr'},petCfg=pet.data?{...PET_DEF,sp:pet.data.species,bc:petColors[pet.data.species]||'c_or',...(gift.data?.equipped||{})}:null;
 if(petCfg&&!pet.error&&!gift.error)animationPetHelper(petCfg);
 const q=quest.data,questCard=q?.ready?`<div class="card pad col"><b>🎯 Задания дня · 4 билета</b>${(q.tasks||[]).map(x=>`<span>${x.done?'✅':'▫️'} ${esc(x.label)}</span>`).join('')}<span class="muted">Выполнено: ${Number(q.done_count)||0} из 5</span>${q.claimed?'<span>✅ Награда получена</span>':q.done?'<button class="btn" id="anim-quest-claim">Получить 4 билета</button>':''}</div>`:'',photoCard=!work&&!todayResult.error&&rest.data?'<div class="card pad col"><b>📷 Задание выходного</b><span>Отправь фото и получи 4 билета после проверки.</span><button class="btn ghost" id="anim-photo">Фото выходного</button></div>':'',alertCard=(alerts.data||[]).filter(x=>x.id).map(x=>`<div class="card pad col"><b>🔔 ${esc(x.title)}</b><span>${esc(x.body)}</span><button class="btn ghost" data-anim-alert="${Number(x.id)}">Понятно</button></div>`).join('');
 app.innerHTML=`<div style="margin-top:24px"><div class="authhd"><span class="alogo">${dwLogo({big:1})}</span>${petCfg&&!document.getElementById('anim-pet-helper')?`<div class="anim-home-pet" aria-label="Твой питомец">${petSvg(petCfg)}</div>`:''}</div><h1>Привет, <span class="gnm ${esc(gift.data?.equipped?.name||'' )}">${esc(firstName())}</span>!</h1><p class="muted">Команда анимации · ${esc(label)}</p>${gift.data?.equipped?.frame?`<span class="avw fr ${esc(gift.data.equipped.frame)}"><span class="av ini" style="width:44px;height:44px">${esc(firstName().slice(0,1))}</span></span>`:``}</div>${alertCard}${questCard}${photoCard}<div class="card pad col"><b>🎭 Мой график</b><label>Месяц<input type="month" id="anim-month" value="${esc(ym)}"></label>${r.error?'<span>Не удалось загрузить график. Проверь связь и попробуй ещё раз.</span>':rows.length?`<span>Рабочие дни: ${rows.map(x=>Number(x.day.slice(8))).join(', ')}</span>`:'<span>На этот месяц рабочие дни ещё не указаны.</span>'}${todayResult.error?'<span class="muted">Не удалось проверить график на сегодня.</span>':work?(c.error?'<span class="muted">Не удалось проверить отметку выхода.</span>':confirmed?'<span>🟢 Выход сегодня подтверждён</span>':'<button class="btn" id="anim-confirm">Подтвердить выход на смену</button>'):(rest.error?'<span class="muted">Не удалось проверить отметку отдыха.</span>':rest.data?'<span>🩷 Отдых сегодня подтверждён</span>':'<button class="btn ghost" id="anim-rest">Сегодня отдыхаю</button>')}<span class="muted">Время смен не указано. Дни без отметки могут ещё уточняться.</span><button class="btn ghost" id="anim-reload">Обновить график</button></div><button class="btn" id="anim-pet">🐾 Мой питомец</button><button class="btn" id="anim-gacha">🎁 Автомат с вещами</button><button class="btn" id="anim-notebook">📝 Мой блокнот</button><button class="btn" id="anim-profile">🪪 Моя анкета</button><button class="btn" id="anim-admissions">🎟️ Мои допуски</button><button class="btn" id="anim-team">👥 Команда</button><button class="btn" id="anim-kb">📚 База знаний</button><button class="btn" id="anim-posts">📰 Новости и программа</button><button class="btn" id="anim-requests">📨 Мои заявки</button><button class="btn" id="anim-world">🌍 Мировая сводка</button><button class="btn ghost" id="anim-out">Выйти</button>`;
 $('#anim-reload').onclick=animationHome;
 $('#anim-month').onchange=e=>{S.animMyMonth=e.target.value;animationHome()};
 const confirm=$('#anim-confirm');if(confirm)confirm.onclick=async()=>{confirm.disabled=true;const z=await sb.rpc('animation_confirm_work');if(z.error){confirm.disabled=false;return alert('Не удалось подтвердить: '+z.error.message)}animationHome()};
 const restButton=$('#anim-rest');if(restButton)restButton.onclick=async()=>{restButton.disabled=true;const z=await sb.rpc('animation_confirm_rest');if(z.error){restButton.disabled=false;return alert('Не удалось подтвердить отдых: '+z.error.message)}animationHome()};
 $('#anim-requests').onclick=()=>animationRequestsView(false);
 $('#anim-posts').onclick=()=>animationPostsView(false);
 $('#anim-kb').onclick=()=>animationKnowledgeView(false);
 $('#anim-team').onclick=animationTeamView;
 $('#anim-profile').onclick=()=>animationProfileView(false);
 $('#anim-admissions').onclick=()=>animationAdmissionsView(false);
 $('#anim-pet').onclick=animationPetView;
 $('#anim-gacha').onclick=animationGachaView;
 const questClaim=$('#anim-quest-claim');if(questClaim)questClaim.onclick=async()=>{questClaim.disabled=true;const z=await sb.rpc('animation_quest_claim');if(z.error){questClaim.disabled=false;return alert(z.error.message)}animationHome()};
 const photo=$('#anim-photo');if(photo)photo.onclick=animationPhotoView;
 app.querySelectorAll('[data-anim-alert]').forEach(b=>b.onclick=async()=>{b.disabled=true;const z=await sb.rpc('animation_mark_alert',{p_id:+b.dataset.animAlert});if(z.error){b.disabled=false;return alert(z.error.message)}animationHome()});
 const giftOk=$('#anim-gift-ok');if(giftOk)giftOk.onclick=async()=>{giftOk.disabled=true;const z=await sb.rpc('animation_gacha_ack_gift');if(z.error){giftOk.disabled=false;return alert('Не удалось закрыть сообщение: '+z.error.message)}animationHome()};
 $('#anim-notebook').onclick=()=>{sb.rpc('animation_mark_activity',{p_kind:'notebook'}).then(()=>{},()=>{});noteView()};
 $('#anim-world').onclick=async()=>{await worldView();const b=document.createElement('button');b.className='btn ghost';b.textContent='← В анимацию';b.onclick=animationHome;app.appendChild(b)};
 $('#anim-out').onclick=()=>sb.auth.signOut().then(()=>{clearCache();S.me=null;boot()});
}
