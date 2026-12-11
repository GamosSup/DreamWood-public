(() => {
  let phase=false, flags={};
  const tags={
    lag_shift:['Смена','Ротации, график и чек-листы',[
      ['rot','🔄','Ротации','Посты, подмены и план на дождь'],['sch','📅','Мой график','Смены, выходные и отгулы'],
      ['shift','✅','Чек-листы смены','Открытие и закрытие'],['handover','📝','Передача смены','Записи для руководителей']]],
    lag_park:['Парк','Аттракционы, события и работа с гостями',[
      ['attract','🎡','Аттракционы','Статусы, допуски и ограничения'],['park','📰','Новости и афиша','События парка'],
      ['rot','☔','План на дождь','Общий план во вкладке ротаций'],['ap','📨','Обращения','Заявки и происшествия']]],
    lag_learn:['Обучение','Знания для работы на смене',[
      ['quiz','📝','Тест на знание парка и курорта','15 вопросов о «Мрии», 15 о парке и 10 по сервису'],
      ['quiz_review','📋','Проверка тестов','Сводка, результаты и выгрузка Excel'],['kb','📚','База знаний','Регламенты и инструкции'],
      ['newbie','🌱','Первая неделя','Чек-лист и наставник']]]
  };
  const paths={today:'m3 11 9-7 9 7v9h-6v-6H9v6H3Z',lag_shift:'M20 8a8 8 0 0 0-14-2L3 9m0-5v5h5m-4 7a8 8 0 0 0 14 2l3-3m0 5v-5h-5',lag_park:'M5 10a7 7 0 1 1 14 0 7 7 0 1 1-14 0Zm2 11 5-11 5 11M5 10h14',lag_learn:'M3 5h7a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H3Zm18 0h-7a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h7Z',ap:'M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.8-.9L3 20l1-5.1a8.4 8.4 0 1 1 17-3.4Zm-12 1.5h.01M12 12h.01M15 12h.01',game:'M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0Zm-3 2h3m10 0h3M4 4h3m10 0h3v3a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3Z',more:'M5 6h14M5 12h14M5 18h14'};
  function icons(){
    for(const [id,d] of Object.entries(paths)){
      for(const b of nav.querySelectorAll('[data-tab="'+id+'"]')){
        if(b.querySelector('.lag-icon'))continue;
        const t=[...b.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());
        if(!t)continue;
        const wrap=document.createElement('span');wrap.className='lag-legacy-icon';wrap.setAttribute('aria-hidden','true');
        t.replaceWith(wrap);wrap.append(t);
        wrap.insertAdjacentHTML('afterend','<svg class="lag-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>');
      }
    }
  }
  window.dwLagunaApply = m => {
    if(!m)return;
    const was=phase;phase=!!m.style_live;flags=m;
    if(phase){document.documentElement.dataset.laguna='1';icons();}
    else delete document.documentElement.dataset.laguna;
    for(const id of ['lag_shift','lag_park','lag_learn']){
      for(const b of nav.querySelectorAll('[data-tab="'+id+'"]'))b.hidden=!phase;
    }
    if(!was&&phase&&S.tab==='today')mountToday();
    if(phase&&S.tab==='today')syncReviewLink();
    if(was!==phase)paintBadges();
  };
  window.dwLagunaActive=()=>phase;
  window.dwLagunaGroup=t=>{
    if(!phase)return '';
    if(['rot','sch','shift','handover'].includes(t))return 'lag_shift';
    if(['attract','park','ap'].includes(t))return 'lag_park';
    if(['quiz','quiz_review','kb','newbie'].includes(t))return 'lag_learn';
    return '';
  };
  for(const [key,[title,desc,items]] of Object.entries(tags)){
    VIEWS[key]=async()=>{
      if(!phase&&window.dwQuizSync)await dwQuizSync();
      if(S.tab!==key)return;
      if(!phase)return go('today');
      const available=items.filter(([id])=>VIEWS[id]&&(id!=='handover'||isManager())&&
        (id!=='quiz'||flags.can_take)&&(id!=='quiz_review'||flags.can_review));
      app.innerHTML=head(title,desc)+'<div class="lag-hub">'+available.map(([id,ic,n,d])=>
        '<button class="lag-tile" type="button" data-lag-go="'+id+'"><span class="lag-symbol" aria-hidden="true">'+ic+
        '</span><span><b>'+esc(n)+'</b><small>'+esc(d)+'</small></span></button>').join('')+'</div>';
      app.querySelectorAll('[data-lag-go]').forEach(x=>x.onclick=()=>go(x.dataset.lagGo));
    };
  }
  function syncReviewLink(){
    const b=app.querySelector('#lag-review-summary');
    if(b)b.hidden=!flags.can_review;
  }
  function mountToday(){
    if(!phase||S.tab!=='today'||app.querySelector('.lag-today')||!app.querySelector('.td-actions'))return;
    const h=app.querySelector(':scope > h1');
    const status=app.querySelector(':scope > .td-status'),rot=app.querySelector(':scope > .lag-post'),quick=app.querySelector('.td-actions');
    const panel=document.createElement('div');panel.className='lag-today-grid';
    const work=document.createElement('div');work.className='lag-stack';
    const actions=document.createElement('div');actions.className='lag-stack';
    (h||quick).after(panel);panel.append(work,actions);
    if(h&&h.textContent==='Сегодня')h.textContent='Сегодня в парке';
    if(status){
      work.append(status);
      if(rot)status?.after(rot);
    }
    if(rot&&!status)work.append(rot);
    const b=document.createElement('section');b.className='card pad col lag-today';
    b.innerHTML='<div class="col"><span class="lag-eyebrow">НОВЫЙ РАЗДЕЛ</span><h2>Тест на знание парка и курорта</h2><p>«Мрия», DreamWood и стандарты сервиса.</p>'+
      '<button class="btn" type="button" id="lag-review-summary" hidden>Сводка и выгрузка тестов</button>'+
      '<button class="btn ghost" type="button" id="lag-open-learn">Открыть обучение</button></div><img src="stickers/mascot-balloon.webp" alt="" width="90" height="90" decoding="async">';
    b.querySelector('#lag-open-learn').onclick=()=>go('lag_learn');
    b.querySelector('#lag-review-summary').onclick=()=>{if(flags.can_review)go('quiz_review');};
    actions.append(b,quick);
    syncReviewLink();
    const managed=['td_alert','td_brief'].map(id=>app.querySelector('#'+id)).filter(Boolean);
    if(managed.length){
      const tools=document.createElement('div');tools.className='lag-manager';tools.setAttribute('role','group');tools.setAttribute('aria-label','Действия руководителя');
      panel.before(tools);tools.append(...managed);
    }
  }
  window.dwLagunaToday=mountToday;
  window.addEventListener('focus',()=>{if(window.dwQuizSync)dwQuizSync()});
})();
