(() => {
  const title='Тест на знание парка и курорта', reviewTitle='Проверка тестов';
  let meta={}, timer=0, generation=0, activeChoice=null, interrupted=null, busy=false;
  const html=s=>esc(s);
  const own=()=>S.me?.status==='approved';
  const by=id=>app.querySelector('#'+id);
  const note=(id,s)=>{const x=by(id);if(x)x.textContent=s};
  const btn=(id,label,style='btn')=>'<button class="'+style+'" id="'+id+'" type="button">'+label+'</button>';
  const apply=m=>{
    const hadReview=!!meta.can_review;
    meta=m||{};
    if(window.dwLagunaApply)dwLagunaApply(meta);
    for(const [tab,display] of [['quiz',meta.visible&&meta.can_take],['quiz_review',meta.can_review]]) {
      for(const b of nav.querySelectorAll('[data-tab="'+tab+'"]'))b.hidden=!display;
    }
    if(hadReview&&!meta.can_review&&S.tab==='quiz_review')go('lag_learn');
  };
  window.dwQuizVisible=()=>!!(meta.visible&&meta.can_take);
  window.dwQuizReviewer=()=>!!meta.can_review;
  let syncUid, syncPromise, syncAt=0;
  window.dwQuizSync=()=>{
    if(!own())return Promise.resolve();
    const uid=S.me.id;
    if(syncUid===uid&&syncPromise)return syncPromise;
    if(syncUid===uid&&Date.now()-syncAt<5000)return Promise.resolve();
    syncUid=uid;
    const before=[dwQuizVisible(),dwQuizReviewer()].join();
    const run=(async()=>{
      try{
        const r=await sb.rpc('dw_quiz_meta');
        if(r.error||S.me?.id!==uid)return;
        syncAt=Date.now();
        apply(r.data);
        if(before!==[dwQuizVisible(),dwQuizReviewer()].join()&&S.tab==='more')moreView();
      }catch(_){}
    })();
    syncPromise=run;
    return run.finally(()=>{if(syncPromise===run)syncPromise=null});
  };
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)dwQuizSync()});
  window.addEventListener('offline',()=>{if(S.tab==='quiz'&&activeChoice)interrupted=activeChoice});
  // Во время прохождения актуальный статус приходит в ответах на шаги теста.
  const poll=()=>setTimeout(()=>{if(!document.hidden&&S.tab!=='quiz')dwQuizSync();poll()},26000+Math.random()*9000);
  poll();
  const page=(heading,body)=>{app.innerHTML=head(heading)+'<div class="col" style="max-width:760px;margin:0 auto">'+body+'</div>'};
  const frame=(body)=>'<div class="card pad col">'+body+'</div>';
  const err='<div id="qt-msg" role="status"></div>';
  const bind=(id,fn)=>{const b=by(id);if(b)b.onclick=fn};
  const upcoming='Доступ к прохождению откроется в течение дня. Подробности будут на вечернем брифинге.';
  const clock=t=>new Date(t).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
  const dataFor=(action,question=null,option=null,written=null)=>({p_action:action,p_question:question,p_option:option,p_written:written});

  async function step(action='read',question=null,option=null,written=null) {
    if(busy||S.tab!=='quiz')return;
    const token=generation;
    let r;
    busy=true;
    try{r=await sb.rpc('dw_quiz_step',dataFor(action,question,option,written));}catch(_){r={error:true};}
    finally{busy=false}
    if(token!==generation||S.tab!=='quiz')return;
    if(r.error||!r.data) {
      if((action==='answer'||action==='skip')&&question)interrupted=question;
      if(by('qt-msg'))note('qt-msg',action==='retake'?'Не удалось начать пересдачу. Проверьте связь и нажмите кнопку ещё раз.':'Не удалось подтвердить ответ. Проверьте связь и нажмите «Восстановить».');
      else page(title,frame('<p>Нет связи с тестом.</p>'+btn('qt-refresh','Повторить')));
      if(by('qt-restore'))by('qt-restore').hidden=false;
      bind('qt-restore',()=>step('read'));bind('qt-refresh',()=>step('read'));
      return;
    }
    const v=r.data;
    if(question&&v.position!==question&&interrupted===question)interrupted=null;
    renderEmployee(v);
  }

  function renderEmployee(v) {
    clearInterval(timer);activeChoice=null;apply(v.meta);
    const st=v.state;
    if(st==='submitted'){
      page(title,frame('<b>'+(v.attempt_no===2?'Пересдача отправлена':'Тест отправлен')+'</b><p>Ответы приняты. Итоги объявит руководитель.</p>'+
        (v.can_retake?'<p>Можно пройти тест ещё один раз до окончания приёма. Первая работа сохранится. Билеты не суммируются.</p>'+btn('qt-retake','Пересдать тест'):'')+err));
      bind('qt-retake',async()=>{
        const button=by('qt-retake');
        if(!button||button.disabled||busy)return;
        button.disabled=true;
        try{
          if(confirm('Начать пересдачу? Первая работа останется в истории.')){
            interrupted=null;await step('retake');
          }
        }finally{if(button.isConnected)button.disabled=false;}
      });
      return;
    }
    if(st==='locked'){
      page(title,frame('<b>40 вопросов</b><p>'+html(meta.started?'Приём ответов завершён.':upcoming)+'</p>'+btn('qt-refresh','Проверить статус','btn ghost')+err));
      bind('qt-refresh',()=>step());return;
    }
    if(st==='ready'||st==='between'){
      page(title,frame('<b>'+(st==='ready'?'Готовы начать?':v.attempt_no===2?'Пересдача · вопрос 1 из 40':'Вопрос '+v.position+' из 40')+'</b><p>'+
        (st==='ready'?'30 вопросов по 20 секунд, затем 10 письменных без таймера. После подтверждения изменить ответ нельзя.':'Таймер начнётся, когда вы откроете следующий вопрос.')+
        '</p>'+btn('qt-start',st==='ready'?'Начать':'Открыть вопрос')+err));
      bind('qt-start',()=>step('start'));return;
    }
    if(st==='choice'||st==='expired'){
      const q=v.question, position=q.id;
      activeChoice=position;
      const body='<div class="prow"><b>Вопрос '+position+' из 40</b><span id="qt-clock" class="pill" aria-label="Осталось времени"></span></div>'+
        '<progress style="width:100%" value="'+position+'" max="40"></progress><h2>'+html(q.prompt)+'</h2>'+
        q.options.map((o,i)=>'<label class="card pad prow"><input name="quiz-choice" type="radio" value="'+i+'" '+(st==='expired'?'disabled':'')+'><span>'+html(o)+'</span></label>').join('')+
        (st==='expired'?(v.can_retry&&interrupted===position?btn('qt-retry','Ответить ещё раз'):'')+btn('qt-skip','Перейти дальше','btn ghost'):
        btn('qt-confirm','Подтвердить ответ')+'<button type="button" class="btn ghost" id="qt-restore" hidden>Восстановить</button>')+err;
      page(title,frame('<div class="lag-quiz-choice">'+body+'</div>'));
      bind('qt-restore',()=>step('read'));bind('qt-retry',()=>step('retry',position));bind('qt-skip',()=>step('skip',position));
      bind('qt-confirm',()=>{const chosen=app.querySelector('input[name="quiz-choice"]:checked');if(!chosen)return note('qt-msg','Выберите вариант ответа.');step('answer',position,Number(chosen.value));});
      if(st==='expired'){note('qt-clock','Время вышло');return;}
      const start=performance.now(), duration=Date.parse(v.due_at)-Date.parse(v.server_now);
      const tick=()=>{
        if(S.tab!=='quiz'||!by('qt-clock')){clearInterval(timer);return;}
        const remain=Math.max(0,Math.ceil((duration-performance.now()+start)/1000));
        note('qt-clock','00:'+String(remain).padStart(2,'0'));
        if(!remain){clearInterval(timer);if(by('qt-confirm'))by('qt-confirm').disabled=true;
          if(!busy)step(interrupted===position?'read':'skip',position);
          else note('qt-msg','Проверяем, был ли ответ сохранён…');}
      };
      timer=setInterval(tick,180);tick();return;
    }
    if(st==='written'){
      page(title,frame('<b>31–40. Письменные ответы · без таймера</b>'+v.questions.map((q,i)=>
        '<label class="col"><b>'+q.id+'. '+html(q.prompt)+'</b><textarea rows="3" maxlength="2000" data-qt-written>'+html(v.answers?.[i]||'')+'</textarea></label>').join('')+
        btn('qt-draft','Сохранить черновик','btn ghost')+btn('qt-submit','Отправить тест')+err));
      const fields=[...app.querySelectorAll('[data-qt-written]')];
      const collect=()=>fields.map(x=>x.value.trim());
      bind('qt-draft',()=>step('draft',null,null,collect()));
      bind('qt-submit',()=>{const arr=collect(),i=arr.findIndex(x=>!x);
        if(i>=0){fields[i].focus();return note('qt-msg','Заполните все письменные ответы. Первый пропуск — №'+(31+i)+'.');}
        if(confirm('Отправить тест? Изменить ответы после отправки нельзя.'))step('submit',null,null,arr);
      });
    }
  }

  VIEWS.quiz=async()=>{generation++;clearInterval(timer);page(title,frame('<p>Загружаю тест…</p>'+err));await step();};
  function saveQuizExport({questions,works}){
    const block=k=>({mriya:'Мрия',park:'DreamWood',service:'MRS 001'})[k]||'DreamWood';
    const team=k=>({R:'Рейнджеры',K:'Хранители',M:'Метрополис'})[k]||k||'';
    const header=xs=>xs.map(v=>({v,s:{b:true,color:'#FFFFFF',bg:'#28555B',wrap:true,vt:'m'}}));
    const textCell=v=>({v:v??'',s:{wrap:true,vt:'t'}});
    const stamp=t=>t?new Date(t).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'}):'';
    const attempt=w=>w.attempt_no===2?'Пересдача':'Первая';
    const result=(w,q,i,written)=>written
      ?w.marks?.[i]===true?'Верно':w.marks?.[i]===false?'Неверно':'Не проверено'
      :w.answers?.[q.id]==null?'Пропущен':Number(w.answers[q.id])===q.correct?'Верно':'Неверно';
    const summary=[header(['Сотрудник','Команда','Попытка','Отправлена (МСК)','Проверена (МСК)','Авто / 30','Письменно / 10','Итого / 40','Итог, %','Статус'])];
    works.forEach(w=>summary.push([w.name,team(w.team),attempt(w),stamp(w.submitted_at),stamp(w.reviewed_at),
      w.auto_score,w.score==null?'':w.score-w.auto_score,w.score??'',w.score==null?'':Math.round(w.score*250)/100,w.reviewed_at?'Проверена':'На проверке']));
    const stats=[header(['№','Блок','Вопрос','Попытка','Работ','Верно','Неверно','Пропущено','Не проверено','Верно, % среди оценённых'])];
    const details=[header(['Сотрудник','Команда','Попытка','Отправлена (МСК)','№','Блок','Вопрос','Ответ','Ключ / ориентир','Оценка'])];
    const heights={1:34}, detailHeights={1:28};
    const reportQuestions=(qs,written)=>qs.forEach((q,i)=>{
      const key=written?questions.rubric?.[i]:q.options[q.correct];
      for(const no of [1,2]){
        const rows=works.filter(w=>w.attempt_no===no);
        if(no===2&&!rows.length)continue;
        const counts={'Верно':0,'Неверно':0,'Пропущен':0,'Не проверено':0};
        rows.forEach(w=>{
          const verdict=result(w,q,i,written);counts[verdict]++;
          const answer=written?w.written?.[i]:q.options[w.answers?.[q.id]];
          detailHeights[details.length+1]=Math.min(126,Math.max(31,16*Math.ceil(Math.max(q.prompt.length,(answer||'').length,(key||'').length)/53)));
          details.push([w.name,team(w.team),attempt(w),stamp(w.submitted_at),q.id,block(q.section),textCell(q.prompt),textCell(answer),textCell(key),verdict]);
        });
        const graded=rows.length-counts['Не проверено'];
        const percent=graded?Math.round(counts['Верно']*1000/graded)/10:'';
        heights[stats.length+1]=Math.min(96,Math.max(31,16*Math.ceil(q.prompt.length/52)));
        stats.push([q.id,block(q.section),textCell(q.prompt),no===2?'Пересдача':'Первая',rows.length,
          counts['Верно'],counts['Неверно'],counts['Пропущен'],counts['Не проверено'],
          percent!==''&&percent<60?{v:percent,s:{b:true,bg:'#FFE5B1'}}:percent]);
      }
    });
    reportQuestions(questions.multipleChoice,false);reportQuestions(questions.written,true);
    const bytes=window.makeXlsx([
      {name:'Сводка',cols:[28,18,14,24,24,13,16,14,14,18],rows:summary,heights:{1:32},freeze:{x:1,y:1}},
      {name:'По вопросам',cols:[6,14,62,14,10,10,11,13,14,21],rows:stats,heights,freeze:{x:3,y:1}},
      {name:'Ответы',cols:[28,18,14,24,6,14,60,55,55,15],rows:details,heights:detailHeights,freeze:{x:1,y:1}}
    ]);
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    const a=document.createElement('a');a.href=url;
    a.download='DreamWood-тест-'+new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'})+'.xlsx';
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }

  function quizSummary(rows){
    const people=new Set(rows.map(a=>a.id));
    const scores=new Map();
    for(const a of rows)if(a.reviewed_at&&Number.isFinite(a.score)){
      scores.set(a.id,Math.max(a.score,scores.get(a.id)??0));
    }
    const average=scores.size?[...scores.values()].reduce((a,b)=>a+b,0)/scores.size:null;
    const metric=(label,value)=>'<div class="qt-metric"><b>'+value+'</b><span>'+label+'</span></div>';
    return '<div class="qt-summary"><h2>Сводка тестирования</h2><div class="qt-metrics">'+
      metric('Сотрудников сдали',people.size)+metric('Работ получено',rows.length)+
      metric('Работ на проверке',rows.filter(a=>!a.reviewed_at).length)+
      metric('Средний балл',average===null?'—':average.toLocaleString('ru-RU',{maximumFractionDigits:1})+'/40')+
      '</div>'+(average===null?'':'<p class="muted">Средний по лучшей проверенной попытке каждого сотрудника.</p>')+'</div>';
  }
  function growthHtml(report){
    const first=report.works.filter(w=>w.attempt_no===1);
    const group={mriya:'Мрия',park:'DreamWood',service:'MRS 001'};
    const metrics=[...report.questions.multipleChoice.map(q=>{
      const correct=first.filter(w=>w.answers?.[q.id]===q.correct).length;
      return {q,correct,n:first.length};
    }),...report.questions.written.map((q,i)=>{
      const checked=first.filter(w=>typeof w.marks?.[i]==='boolean');
      return {q,correct:checked.filter(w=>w.marks[i]).length,n:checked.length};
    })].filter(a=>a.n>0&&a.correct<a.n)
      .sort((a,b)=>a.correct/a.n-b.correct/b.n||b.n-a.n||a.q.id-b.q.id).slice(0,5);
    if(!metrics.length)return '<p class="muted">Пока нет оценённых ответов с ошибками для этой сводки.</p>';
    return '<p class="muted">Первые попытки. Письменные ответы без оценки не учитываются.</p><ol class="qt-growth-list">'+
      metrics.map(({q,correct,n})=>'<li><span class="muted">'+html(group[q.section]||'DreamWood')+' · №'+Number(q.id)+'</span><br><b>'+
        html(q.prompt)+'</b><br><span>Верно: '+correct+' из '+n+' ('+Math.round(correct*100/n)+'%)</span></li>').join('')+'</ol>';
  }
  VIEWS.quiz_review=async()=> {
    const uid=S.me?.id, current=()=>S.tab==='quiz_review'&&S.me?.id===uid;
    const status=await sb.rpc('dw_quiz_meta');if(!current())return;
    if(status.error){page(reviewTitle,frame('<p>Не удалось проверить доступ.</p>'+btn('qt-review-retry','Повторить')));bind('qt-review-retry',()=>go('quiz_review'));return;}
    apply(status.data);
    if(!current())return;
    if(!meta.can_review){page(reviewTitle,frame('Работы и результаты доступны только владельцу теста.'));return;}
    const r=await sb.rpc('dw_quiz_reviews_v2');if(!current())return;
    const rows=Array.isArray(r.data)?r.data:[];
    const reviewActions='<div class="qt-review-actions">'+btn('qt-export','Скачать отчёт Excel')+
      btn('qt-growth','Зоны роста','btn ghost')+'</div>';
    const brief=r.error?'<p class="muted">Не удалось загрузить список работ.</p>'+btn('qt-review-retry','Обновить список','btn ghost')
       :quizSummary(rows);
    page(reviewTitle,frame(brief+reviewActions+'<div id="qt-growth-view" hidden aria-live="polite"></div>'+
      '<p class="muted">'+(meta.started?(meta.open?'Приём до '+html(clock(meta.closes_at))+' по Москве.':'Приём завершён.'):'Прохождение ещё не открыто.')+'</p>'+
      (meta.can_open?btn('qt-open','Открыть прохождение'):'')+err)+frame('<b>Работы сотрудников</b>'+(r.error?'':rows.length?rows.map((row,i)=>
        '<button type="button" class="btn ghost" data-qt-review="'+i+'">'+html(row.name||'Сотрудник')+' · '+(row.attempt_no===2?'Пересдача':'Попытка 1')+' · '+(row.reviewed_at?'Проверено '+row.score+'/40':'На проверке')+'</button>').join(''):'<p>Отправленных работ пока нет.</p>')));
    bind('qt-review-retry',()=>go('quiz_review'));
    let request;
    const getReport=()=>{
      if(!request)request=Promise.resolve(sb.rpc('dw_quiz_export')).then(report=>{
        if(report.error||!report.data)throw Error('report');
        return report.data;
      }).catch(e=>{request=null;throw e;});
      return request;
    };
    bind('qt-export',async()=>{
      const button=by('qt-export');button.disabled=true;note('qt-msg','Готовлю Excel…');
      try{
        const report=await getReport();
        if(!current()||!meta.can_review||!button.isConnected)return;
        saveQuizExport(report);note('qt-msg','Отчёт скачан.');
      }catch(_){if(current()&&button.isConnected)note('qt-msg','Не удалось выгрузить отчёт. Попробуй ещё раз.');}
      finally{if(button.isConnected)button.disabled=false;}
    });
    bind('qt-growth',async()=>{
      const button=by('qt-growth'),panel=by('qt-growth-view');
      if(!panel.hidden){panel.hidden=true;button.setAttribute('aria-expanded','false');return;}
      panel.hidden=false;button.setAttribute('aria-expanded','true');
      button.disabled=true;panel.textContent='Считаю статистику…';
      try{
        const report=await getReport();
        if(current()&&meta.can_review&&panel.isConnected)panel.innerHTML=growthHtml(report);
      }catch(_){if(panel.isConnected){panel.hidden=true;button.setAttribute('aria-expanded','false');note('qt-msg','Не удалось открыть статистику. Попробуй ещё раз.');}}
      finally{if(button.isConnected)button.disabled=false;}
    });
    by('qt-growth').setAttribute('aria-controls','qt-growth-view');
    by('qt-growth').setAttribute('aria-expanded','false');
    bind('qt-open',async()=>{
      if(!confirm('Сотрудники смогут начать тест сразу. Открыть прохождение?'))return;
      by('qt-open').disabled=true;
      const x=await sb.rpc('dw_quiz_open');if(!current())return;
      if(x.error){by('qt-open').disabled=false;note('qt-msg','Не удалось открыть тест.');}
      else go('quiz_review');
    });
    app.querySelectorAll('[data-qt-review]').forEach(b=>b.onclick=async()=>{
      const row=rows[Number(b.dataset.qtReview)];
      const detail=await sb.rpc('dw_quiz_reviews_v2',{p_user:row.id,p_attempt:row.attempt_no});
      if(!current())return;
      if(detail.error)return note('qt-msg','Не удалось открыть работу.');
      const x=detail.data;
      const auto=x.questions.multipleChoice.map(q=>{
        const choice=x.answers[q.id];return '<div><b>'+q.id+'. '+html(q.prompt)+'</b><p>'+
          (choice===q.correct?'Верно':choice==null?'Пропущен':'Неверно')+' · '+html(q.options[choice]||'Нет ответа')+
          '</p><p>Ключ: '+html(q.options[q.correct])+'</p></div>';
      }).join('');
      const written=x.questions.written.map((q,i)=>'<div><b>'+q.id+'. '+html(q.prompt)+'</b><p style="white-space:pre-wrap">'+html(x.written[i])+'</p><details><summary>Ориентир для проверки</summary><p>'+html(x.questions.rubric?.[i]||'')+'</p></details>'+
        (x.reviewed_at?'Оценка: '+(x.marks[i]?'верно':'неверно'):
        '<label><input type="radio" name="qt-mark-'+i+'" value="yes"> Верно</label> <label><input type="radio" name="qt-mark-'+i+'" value="no"> Неверно</label>')+'</div>').join('');
      page(reviewTitle,frame(btn('qt-back','К списку','btn ghost')+'<h2>'+html(row.name||'Сотрудник')+'</h2><p>'+(row.attempt_no===2?'Пересдача':'Попытка 1')+' · '+html(clock(row.submitted_at))+' МСК</p><p>Автопроверка: '+x.auto_score+' из 30.</p>'+
        (x.reviewed_at?'<p>Итог: '+x.score+' из 40. Билетов по этому результату: '+x.credited+'.</p>':'')+'<details><summary>Посмотреть вопросы с вариантами</summary>'+auto+'</details>')+
        frame('<h2>Письменные ответы</h2>'+written+(x.reviewed_at?'':btn('qt-grade','Завершить проверку'))+err));
      bind('qt-back',()=>go('quiz_review'));
      bind('qt-grade',async()=>{
        const fields=Array.from({length:10},(_,i)=>app.querySelector('input[name="qt-mark-'+i+'"]:checked'));
        if(fields.some(f=>!f))return note('qt-msg','Оцените все десять письменных ответов.');
        if(!confirm('Зафиксировать итог и начислить дополнительные билеты?'))return;
        by('qt-grade').disabled=true;
        const graded=await sb.rpc('dw_quiz_grade_v2',{p_user:row.id,p_attempt:row.attempt_no,p_marks:fields.map(f=>f.value==='yes')});
        if(!current())return;
        if(graded.error){by('qt-grade').disabled=false;note('qt-msg','Не удалось сохранить проверку.');}
        else go('quiz_review');
      });
    });
  };
})();
