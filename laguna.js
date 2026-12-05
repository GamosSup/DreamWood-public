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
      ['quiz_review','📋','Проверка тестов','Отправленные работы и оценки'],['kb','📚','База знаний','Регламенты и инструкции'],
      ['newbie','🌱','Первая неделя','Чек-лист и наставник']]]
  };
  window.dwLagunaApply = m => {
    if(!m)return;
    const was=phase;phase=!!m.style_live;flags=m;
    if(phase)document.documentElement.dataset.laguna='1';
    else delete document.documentElement.dataset.laguna;
    for(const id of ['lag_shift','lag_park','lag_learn']){
      for(const b of nav.querySelectorAll('[data-tab="'+id+'"]'))b.hidden=!phase;
    }
    if(!was&&phase&&S.tab==='today')mountToday();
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
  function mountToday(){
    if(!phase||S.tab!=='today'||app.querySelector('.lag-today')||!app.querySelector('.td-actions'))return;
    const b=document.createElement('section');b.className='card pad col lag-today';
    b.innerHTML='<div class="col"><b>Солнечная лагуна</b><div class="muted">Новый раздел «Обучение» и подарок в гардеробе питомца.</div>'+
      '<button class="btn" type="button">Открыть обучение</button></div><img src="stickers/mascot-balloon.webp" alt="" width="90" height="90" loading="lazy" decoding="async">';
    b.querySelector('button').onclick=()=>go('lag_learn');
    app.querySelector('.td-actions').after(b);
  }
  window.dwLagunaToday=mountToday;
  window.addEventListener('focus',()=>{if(window.dwQuizSync)dwQuizSync()});
})();
