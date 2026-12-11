const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function loadSnippet(file, startMarker, endMarker, extra = {}) {
  const src = read(file);
  const i = src.indexOf(startMarker);
  assert.ok(i >= 0, `${file}: marker ${startMarker} not found`);
  const j = src.indexOf(endMarker, i);
  assert.ok(j > i, `${file}: end marker ${endMarker} not found`);
  const sandbox = { console, ...extra };
  vm.createContext(sandbox);
  vm.runInContext('window=this;', sandbox);
  vm.runInContext(src.slice(i, j) + '\n;this.__exports={...this};', sandbox);
  return sandbox.__exports;
}

function lum(hex) {
  const rgb = hex.replace('#', '').match(/../g).map(h => parseInt(h, 16) / 255)
    .map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

test('XSS: благодарность принимает только стикер из белого списка', () => {
  const { safeThxSticker } = loadSnippet('grow.js', 'const THX_ST=', 'const THX_PH=');
  assert.equal(safeThxSticker('🌟'), '🌟');
  assert.equal(safeThxSticker('<img src=x onerror=alert(1)>'), '💛');
  assert.equal(safeThxSticker('"><script>alert(1)</script>'), '💛');
  assert.equal(safeThxSticker(null), '💛');
});

test('XSS: ни одна благодарность не выводит сырой x.sticker', () => {
  for (const f of ['grow.js', 'today.js', 'prof.js']) {
    assert.ok(!/\$\{(?:x\.sticker|x\.sticker\|\|'💛')\}/.test(read(f)), `${f}: найден сырой вывод x.sticker`);
  }
});

test('XSS: фон питомца проходит проверку по списку GM_BGS', () => {
  const { safeCosBg } = loadSnippet('game.js', 'const GM_BGS=', 'const GM_COSL');
  assert.equal(safeCosBg('bg_forest'), 'bg_forest');
  assert.equal(safeCosBg('x" onpointerenter="alert(1)'), 'bg_meadow');
  assert.equal(safeCosBg('"><img src=x onerror=alert(1)>'), 'bg_meadow');
});

test('XSS: название блока ротации и фон питомца экранируются в шаблонах', () => {
  assert.ok(!/\$\{bl\.title\}/.test(read('app.js')), 'app.js: сырой bl.title');
  for (const f of ['pet25d.js', 'game.js']) {
    assert.ok(!/data-sc="\$\{bg\}"/.test(read(f)), `${f}: сырой bg в data-sc`);
  }
});

test('CSV: формулы и даты с =,+,-,@ нейтрализуются', () => {
  const { csvSafeCell } = loadSnippet('ext1.js', 'function csvSafeCell', 'function downloadCSV');
  assert.equal(csvSafeCell('=HYPERLINK("https://evil","x")'), "'=HYPERLINK(\"https://evil\",\"x\")");
  assert.equal(csvSafeCell('  +7 978 123-45-67'), "'  +7 978 123-45-67");
  assert.equal(csvSafeCell('@mention'), "'@mention");
  assert.equal(csvSafeCell('-5'), "'-5");
  assert.equal(csvSafeCell('Поломка карусели'), 'Поломка карусели');
  assert.equal(csvSafeCell(42), '42');
  assert.equal(csvSafeCell(''), '');
});

test('Время: parkToday возвращает московскую дату независимо от часового пояса машины', () => {
  const realNow = Date.now;
  // 2026-12-01 22:30 UTC = 2026-12-02 01:30 MSK
  class MockDate extends Date { constructor(...a) { super(...(a.length ? a : ['2026-12-01T22:30:00Z'])); } }
  const { parkToday } = loadSnippet('app.js', 'const DW_MSK_FMT=', 'window.parkToday=parkToday;', { Date: MockDate });
  Date.now = () => Date.parse('2026-12-01T22:30:00Z');
  try {
    assert.equal(parkToday(), '2026-12-02');
  } finally {
    Date.now = realNow;
  }
});

test('Гонка: заметка ротации сохраняет захваченный день и проверяет живой textarea', () => {
  const src = read('roted.js');
  const sv = src.slice(src.indexOf('const day=S.day,ta='), src.indexOf('function myShift'));
  assert.ok(/const day=S\.day/.test(sv), 'день не захвачен при рендере');
  assert.ok(/day,note:ta\.value/.test(sv), 'upsert не использует захваченные day и textarea');
  assert.ok(/ta\.isConnected/.test(sv), 'нет проверки isConnected');
});

test('Лоток: ошибка сохранения не даёт +5 сек и повторяет замороженный запрос', () => {
  const src = read('gold.js');
  const fn = src.slice(src.indexOf('async function goldFinish'), src.indexOf('function goldResult'));
  assert.ok(!/R\.time\s*=\s*5/.test(fn), 'goldFinish всё ещё добавляет +5 сек при ошибке');
  assert.ok(/JSON\.stringify\(payload\)|p_run:R\.id/.test(fn), 'payload не заморожен');
});

test('Дизайн: контраст цвета ошибки во всех тёмных карточках >= 4.5:1', () => {
  const css = read('styles.css');
  assert.ok(/--danger-text:/.test(css), 'нет токена --danger-text');
  const darkBase = css.match(/html\[data-dark="1"\]\{([^}]+)\}/)[1];
  const baseDanger = darkBase.match(/--danger-text:(#[0-9a-fA-F]{6})/)[1];
  const darkBlocks = [...css.matchAll(/html\[data-theme="[^"]+"\]\[data-dark="1"\]\{([^}]+)\}/g)];
  assert.ok(darkBlocks.length >= 2, 'не найдены тёмные тематические блоки');
  for (const m of darkBlocks) {
    const card = m[1].match(/--card:(#[0-9a-fA-F]{6})/);
    if (!card) continue;
    const danger = (m[1].match(/--danger-text:(#[0-9a-fA-F]{6})/) || [null, baseDanger])[1];
    const bg = m[1].match(/--bg:(#[0-9a-fA-F]{6})/)[1];
    assert.ok(contrast(danger, card[1]) >= 4.5, `контраст на карточке ${card[1]}: ${contrast(danger, card[1]).toFixed(2)}`);
    assert.ok(contrast(danger, bg) >= 4.5, `контраст на фоне ${bg}: ${contrast(danger, bg).toFixed(2)}`);
  }
});

test('Доступность входа: main-лендмарк, required, показ пароля и понятные запасные адреса', () => {
  assert.ok(/<main id="app">/.test(read('index.html')), 'нет <main id="app">');
  const app = read('app.js');
  const auth = app.slice(app.indexOf('function authView'), app.indexOf('const loginView'));
  assert.ok(/id="ph"[^>]*required/.test(auth), 'поле телефона без required');
  assert.ok(/id="pw"[^>]*required/.test(auth), 'поле пароля без required');
  assert.ok(/id="pw-show"/.test(auth), 'нет кнопки показа пароля');
  assert.ok(!/>запасной адрес<\/a>/.test(auth), 'остались одинаковые ссылки «запасной адрес»');
});

test('DreamGile: раздел удалён из навигации, маршрутов, колокольчика и канбана', () => {
  const html = read('index.html');
  const app = read('app.js');
  assert.ok(!/data-tab="dg"/.test(html), 'в index.html осталась кнопка Задачи (dg)');
  assert.ok(!/dgx\.js/.test(html), 'index.html всё ещё подключает dgx.js');
  assert.ok(!/\bdg\s*:\s*dgView/.test(app), 'в VIEWS остался маршрут dg');
  assert.ok(!/dg_tasks/.test(app), 'refreshUnread всё ещё запрашивает dg_tasks');
  assert.ok(!/function dgView|function dgCard|function dgLoad/.test(app), 'в app.js остался канбан DreamGile');
  assert.ok(!/\bdgxSheet\b/.test(app), 'в app.js осталось старое имя dgxSheet');
});

test('DreamGile: общие шторки, зоны и кэш сотрудников сохранены без префикса dg', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'ui_sheet.js')), 'нет общего модуля ui_sheet.js');
  const ui = read('ui_sheet.js');
  const app = read('app.js');
  const ext1 = read('ext1.js');
  assert.ok(!/dgxSheet|dgxUrl|dgxMiss|dgxShrink|dgxMount|dgxUpload/.test(ui), 'ui_sheet.js ещё содержит dgx-функции');
  assert.ok(!/dgxIntake|dgxBoardSettings|dgxRecurring|dg_boards/.test(ui), 'ui_sheet.js ещё содержит настройки доски DreamGile');
  assert.ok(/function uiSheet/.test(ui) && /function uiUrl/.test(ui), 'в ui_sheet.js нет uiSheet/uiUrl');
  assert.ok(/const PARK_ZONES=/.test(ui), 'зоны парка не вынесены в PARK_ZONES');
  assert.ok(/const pname=id=>\(S\.allPeople\|\|\[\]\)/.test(app), 'pname не использует S.allPeople');
  assert.ok(/S\.allPeople\s*=/.test(ext1) && !/S\.dg\b/.test(ext1), 'ensurePeople не переведён на S.allPeople');
  assert.ok(/PARK_ZONES/.test(read('attract.js')) && !/DGX_ZONES/.test(read('attract.js')), 'attract.js не использует PARK_ZONES');
  assert.ok(!/S\.dg\b/.test(read('today.js')) && !/S\.dg\b/.test(read('brief.js')), 'today.js/brief.js ещё ссылаются на S.dg');
});

test('UX «Сегодня»: карточка рабочего дня показывает реальную зону и время смены', () => {
  const src = read('today.js');
  const statusBlock = src.slice(src.indexOf('// статус дня'), src.indexOf("h+='<div id=\"dqbox\">'"));
  assert.ok(!/Создаём чудеса вместе/.test(statusBlock), 'осталась заглушка «Создаём чудеса вместе»');
  assert.ok(/mine\.map\(/.test(statusBlock) && /td-shift-meta/.test(statusBlock), 'в карточке статуса не выводятся зона и время смены');
  assert.ok(/Отметиться на смене/.test(statusBlock), 'кнопка отметки не называется глаголом «Отметиться на смене»');
  assert.ok(/Повторить/.test(statusBlock), 'при ошибке статуса дня нет кнопки «Повторить»');
});

test('UX «Ротации»: переключатель вида и расписание идут до сворачиваемой карточки смены и картинки', () => {
  const src = read('roted.js');
  const body = src.slice(src.indexOf('if(rot.rain)h+='), src.indexOf('if(rot.legend&&secs.length)'));
  assert.ok(!/\$\{(?:openDesk|mOpen)\}/.test(body + src.slice(src.indexOf('if(mgr){'), src.indexOf('if(!rot){'))), 'дополнительные панели не должны автоматически раскрывать первый экран');
  const iModes = body.indexOf('rot-modes');
  const iMy = body.indexOf('rot-my');
  const iSched = body.indexOf('rot-schedule');
  const iImg = body.indexOf('rot-img');
  assert.ok(iModes >= 0 && iMy > iModes, 'карточка «Твоя смена» должна быть сворачиваемой и стоять после выбора режима');
  assert.ok(iSched > iMy, 'расписание должно идти сразу после компактных контролов');
  assert.ok(iImg > iSched, 'большая картинка ротации должна быть после расписания в details.rot-img');
});

test('Мобильная плотность: SVG шапки ограничен, команды ротаций в одну строку', () => {
  const css = read('styles.css');
  assert.ok(/#app>\.top \.brand \.lg \.dwl\{width:64px;height:36px/.test(css), 'SVG логотипа растягивает мобильную шапку');
  assert.ok(/\.tabs\.rot-teams\{flex-wrap:nowrap;overflow-x:auto/.test(css), 'команды ротаций занимают несколько рядов');
});

test('UX «Профиль»: вкладки профиля находятся наверху до карточки уровня', () => {
  const src = read('game.js');
  const fn = src.slice(src.indexOf('async function gameView(){'), src.indexOf('async function gmPaint(){'));
  assert.ok(fn.indexOf('gmtabs') > 0 && fn.indexOf('gmtabs') < fn.indexOf('gmHero(me)'), 'вкладки профиля должны рендериться до gmHero');
});

test('UX «Задания дня» и «Ротация»: вместо «Потяни вниз» есть рабочая кнопка «Повторить»', () => {
  const gx = read('gacha.js');
  assert.ok(!/Потяни вниз/.test(gx), 'в gacha.js остался текст «Потяни вниз»');
  assert.ok(/id="dq_retry"/.test(gx) && /dq_retry/.test(gx), 'нет кнопки повтора загрузки заданий дня');
  const rt = read('roted.js');
  const rotCard = rt.slice(rt.indexOf('function todayRotationCard'), rt.indexOf('function myShiftCard'));
  assert.ok(/Повторить/.test(rotCard), 'в todayRotationCard нет кнопки «Повторить» при ошибке');
});

test('Дизайн: кнопки удаления не используют тёмно-красный #9b2c2c inline', () => {
  for (const f of ['app.js', 'ui_sheet.js', 'ext1.js', 'ext2.js', 'ext3.js', 'ext4.js', 'myfiles.js']) {
    assert.ok(!/style="color:#9b2c2c/i.test(read(f)), `${f}: остался inline #9b2c2c`);
  }
  assert.ok(/\.btn\.ghost\.danger\{[^}]*var\(--danger-text\)/.test(read('styles.css')), 'нет стиля .btn.ghost.danger');
});

test('Устойчивость: аварийный экран при зависании загрузки index.html', () => {
  const html = read('index.html');
  assert.ok(/dw-boot-help/.test(html), 'нет блока аварийной помощи');
  assert.ok(/12000/.test(html), 'нет таймаута watchdog');
  assert.ok(/__dwReady/.test(html), 'watchdog не проверяет готовность приложения');
  assert.ok(/__dwReady\s*=\s*true/.test(read('app.js')), 'app.js не выставляет __dwReady');
});

test('Идемпотентность: гача сохраняет незавершённый запрос и предлагает повтор', () => {
  const src = read('gacha.js');
  assert.ok(/dw_gx_pending/.test(src), 'нет сохранения незавершённой крутки');
  assert.ok(/gxPending/.test(src), 'нет хелперов gxPending');
  const fn = src.slice(src.indexOf('const pull=gold=>'), src.indexOf('paint();\n}\n\n// ---------- ежедневные'));
  assert.ok(src.includes('const req=pending?pending.req:gxReq()'), 'крутка не переиспользует сохранённый req');
});

test('Анимация: сбой связи при проверке членства не показывает «Ждём подтверждения»', () => {
  const src = read('animation_home.js');
  const fn = src.slice(src.indexOf('async function animationTryEnter'), src.indexOf('async function animationHome'));
  assert.ok(/if\(r\.error\)\{[\s\S]*__dwReady\s*=\s*true/.test(fn), 'ошибка членства не показывает экран повтора');
});

test('Сервер и a11y: секрет /api/push, _headers в сборке и закрытие окон по Escape', () => {
  const push = read('functions/api/push.js');
  assert.ok(/PUSH_TRIGGER_SECRET/.test(push) && /x-push-secret/.test(push), 'push не поддерживает секрет триггера');
  assert.ok(/65536/.test(push), 'push без лимита размера тела');
  const headers = read('_headers');
  assert.ok(/X-Content-Type-Options:\s*nosniff/.test(headers), 'нет nosniff в _headers');
  assert.ok(/frame-ancestors/.test(headers), 'нет защиты от встраивания в _headers');
  assert.ok(/_headers/.test(read('tools/build-public.cjs')), 'build-public не копирует _headers');
  assert.ok(/e\.key==='Escape'/.test(read('app.js')), 'app.js не закрывает оверлеи по Escape');
});
