/**
 * 일곱밤 (일곱 날의 모험가) - Apps Script 서버
 *
 * 처음 한 번: setup 실행 -> 시트 5개와 임시 캐릭터 생성
 *
 * 스크립트 속성 (프로젝트 설정 > 스크립트 속성)
 *   GEMINI_API_KEY    Gemini 키 (없으면 미리 써둔 문장으로 동작)
 *   GOOGLE_CLIENT_ID  구글 로그인 Client ID
 *   GEMINI_MODEL      (선택) 기본값: gemini-3.5-flash-lite
 *   DEV_MODE          (개발용) true 이면 구글 로그인 없이 devLogin 가능. 배포 전 꼭 삭제
 */

// ───────────── 1. 게임 설정: 수치를 바꾸려면 여기만 고치세요 ─────────────

const TZ = 'Asia/Seoul';

const RULES = {
  days: 7,
  actionsPerDay: 3,
  startStat: 10,
  startMood: 60,
  bonusPerClear: 2,
  bonusMax: 10,
  eventDays: [3, 5],
  eventGain: 4,
  itemChance: 0.5,
  startCharacters: 2, // 처음부터 열려 있는 캐릭터 수. 엔딩을 볼 때마다 +1
  chatMax: 200,
};

const ACTIONS = {
  train: { name: '훈련', stat: 'hp', gain: 6, mood: -8 },
  study: { name: '공부', stat: 'intel', gain: 6, mood: -8 },
  art: { name: '예술', stat: 'sense', gain: 6, mood: -8 },
  walk: { name: '산책', mood: 12 },
  chat: { name: '대화', mood: 8 },
};

const REACTIONS = {
  train: ['후우, 조금 더 강해진 것 같아!', '팔이 후들후들해...', '한 번 더 해볼까?'],
  study: ['아하, 이런 뜻이었구나!', '글자가 춤을 추고 있어...', '새로운 걸 알았어!'],
  art: ['이 색, 마음에 들어.', '콧노래가 절로 나오네~', '조금 서툴러도 괜찮지?'],
  walk: ['바람이 시원하다!', '저기 구름 좀 봐.', '걷길 잘했어.'],
  tired: ['조금... 쉬고 싶어...', '오늘은 너무 지쳤어.'],
};

const ENDINGS = {
  hero: { name: '전설의 영웅', hint: '치우치지 않은 마음', hidden: true },
  wanderer: { name: '방랑자', hint: '너무 지쳐버렸어...' },
  knight: { name: '왕국 기사', hint: '땀은 배신하지 않아' },
  mage: { name: '대마법사', hint: '책 속에 길이 있다' },
  bard: { name: '음유시인', hint: '마음을 울리는 노래' },
};

const ITEMS = {
  map: { name: '낡은 지도', hint: '길을 잃어도 괜찮아' },
  stone: { name: '반짝이는 돌', hint: '밤에 더 빛나는 것' },
  feather: { name: '푸른 깃털', hint: '하늘에서 떨어진 선물' },
  key: { name: '녹슨 열쇠', hint: '어딘가의 문' },
  shell: { name: '노래하는 조개', hint: '귀에 대면 들려' },
  clover: { name: '네잎클로버', hint: '행운의 풀잎' },
  coin: { name: '옛 왕국의 금화', hint: '지금은 쓸 수 없는 돈' },
  letter: { name: '병 속의 편지', hint: '누군가의 안부' },
  gear: { name: '작은 톱니바퀴', hint: '무엇의 부품일까' },
  star: { name: '별 조각', hint: '소원을 빌어봐' },
};

const ACHIEVEMENTS = {
  first_ending: { name: '첫 번째 여정', hint: '엔딩을 한 번 보기' },
  streak_3: { name: '꾸준한 모험가', hint: '3일 연속 접속하기' },
  calm: { name: '늘 맑음', hint: '기분을 50 아래로 떨어뜨리지 않고 엔딩 보기' },
  all_endings: { name: '모든 길을 걷다', hint: '엔딩 5종을 모두 보기' },
};

const SHEETS = {
  users: ['userId', 'email', 'nickname', 'createdAt', 'lastLogin', 'streak', 'clears'],
  characters: ['charId', 'name', 'personality', 'speech', 'greeting', 'imgBasic', 'imgHappy', 'imgTired', 'enabled'],
  runs: ['runId', 'userId', 'charId', 'phase', 'day', 'actionsLeft', 'hp', 'intel', 'sense', 'mood', 'minMood',
    'nHp', 'nIntel', 'nSense', 'lastStat', 'todayLog', 'event', 'ending', 'story', 'createdAt', 'updatedAt'],
  collection: ['userId', 'type', 'key', 'charId', 'title', 'text', 'createdAt'],
  chat_logs: ['runId', 'userId', 'role', 'text', 'createdAt'],
};

const NUMERIC = ['streak', 'clears', 'day', 'actionsLeft', 'hp', 'intel', 'sense', 'mood', 'minMood', 'nHp', 'nIntel', 'nSense'];

// 이미지가 준비되면 characters 시트에서 바꾸거나 줄을 추가하면 됩니다.
const TEMP_CHARACTERS = [
  ['luna', '루나', '겁이 많지만 호기심은 못 참는 견습 마법사', '조심스러운 존댓말, 끝을 자주 흐림', '저, 저기... 오늘부터 잘 부탁드려요...!'],
  ['kai', '카이', '승부욕 강하고 단순한 열혈 소년', '힘찬 반말, 느낌표가 많음', '왔구나! 7일 뒤엔 내가 최고가 될 거야!'],
  ['mir', '미르', '느긋하고 엉뚱한 아기 용', '나른한 반말, 먹는 얘기를 자주 함', '하암... 모험하면 맛있는 거 먹을 수 있어?'],
  ['sera', '세라', '완벽주의지만 은근히 허당인 기사 지망생', '딱딱한 존댓말, 당황하면 말이 빨라짐', '세라입니다. 계획표는 이미 세워 두었습니다.'],
];

// ───────────── 2. 처음 설정 ─────────────

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('구글 시트에서 [확장 프로그램 > Apps Script]로 연 프로젝트에서 실행해주세요.');
  Object.keys(SHEETS).forEach(function (name) {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, sh.getMaxRows(), SHEETS[name].length).setNumberFormat('@');
      sh.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
  });
  if (readAll_('characters').length === 0) {
    TEMP_CHARACTERS.forEach(function (c) {
      append_('characters', {
        charId: c[0], name: c[1], personality: c[2], speech: c[3], greeting: c[4], enabled: 'TRUE',
      });
    });
  }
  console.log('준비 완료! 시트 5개를 확인하세요.');
}

/** Gemini 키가 잘 되는지 편집기에서 확인 */
function testGemini() {
  const text = askGemini_('너는 게임 캐릭터 루나야.', '첫인사를 한 문장으로 해줘.', false);
  console.log(text ? '성공: ' + text : '실패: 위쪽 로그와 GEMINI_API_KEY를 확인하세요.');
}

// ───────────── 3. 요청 받는 곳 ─────────────

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'ping';
  return respond_(function () {
    if (action === 'ping') return { message: '서버가 살아 있어요!', time: now_() };
    if (action === 'ranking') return { ranking: ranking_(null).top };
    fail_('BAD_ACTION', '없는 요청이에요: ' + action);
  });
}

function doPost(e) {
  return respond_(function () {
    let req;
    try {
      req = JSON.parse(e.postData.contents);
    } catch (err) {
      fail_('BAD_JSON', '요청 형식이 올바르지 않아요.');
    }
    if (!req || typeof req !== 'object') fail_('BAD_JSON', '요청 형식이 올바르지 않아요.');
    if (req.action === 'login') return login_(verifyGoogle_(req.idToken));
    if (req.action === 'devLogin') {
      if (prop_('DEV_MODE') !== 'true') fail_('FORBIDDEN', '개발 모드가 꺼져 있어요.');
      return login_({ userId: 'dev-user', email: 'dev@example.com' });
    }
    const handlers = {
      state: state_, start: start_, act: act_, endDay: endDay_, choose: choose_,
      abandon: abandon_, dex: dex_, nickname: nickname_,
      ranking: function (userId) { return ranking_(userId); },
    };
    if (!Object.prototype.hasOwnProperty.call(handlers, req.action)) fail_('BAD_ACTION', '없는 요청이에요.');
    return handlers[req.action](session_(req.token), req);
  });
}

function respond_(fn) {
  let body;
  try {
    body = { ok: true, data: fn() };
  } catch (err) {
    if (!err.code) console.error(err.stack || err);
    body = {
      ok: false,
      code: err.code || 'SERVER_ERROR',
      message: err.code ? err.message : '서버에서 문제가 생겼어요. 잠시 후 다시 시도해주세요.',
    };
  }
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

// ───────────── 4. 로그인 ─────────────

function verifyGoogle_(idToken) {
  const clientId = prop_('GOOGLE_CLIENT_ID');
  if (!clientId) fail_('CONFIG', 'GOOGLE_CLIENT_ID가 설정되지 않았어요.');
  if (!idToken) fail_('AUTH', '로그인 정보가 없어요.');
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
    { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) fail_('AUTH', '로그인이 만료됐어요. 다시 로그인해주세요.');
  const info = JSON.parse(res.getContentText());
  const issuerOk = info.iss === 'https://accounts.google.com' || info.iss === 'accounts.google.com';
  if (info.aud !== clientId || !issuerOk || Number(info.exp) * 1000 < Date.now()) {
    fail_('AUTH', '이 앱의 로그인 정보가 아니에요.');
  }
  return { userId: String(info.sub), email: info.email || '' };
}

function login_(who) {
  const rewards = locked_(function () {
    const today = today_();
    let user = findUser_(who.userId);
    if (!user) {
      user = {
        userId: who.userId, email: who.email, nickname: '모험가' + Math.floor(1000 + Math.random() * 9000),
        createdAt: now_(), lastLogin: today, streak: 1, clears: 0,
      };
      append_('users', user);
    } else if (user.lastLogin !== today) {
      user.streak = user.lastLogin === yesterday_() ? user.streak + 1 : 1;
      user.lastLogin = today;
      update_('users', user);
    }
    return user.streak >= 3 ? collect_(who.userId, 'achievement', 'streak_3', '', ACHIEVEMENTS.streak_3.name, '') : [];
  });
  // 구글 토큰 대신 우리 앱의 출입증을 발급 (최대 6시간)
  const token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put('s_' + token, who.userId, 21600);
  const result = state_(who.userId);
  result.token = token;
  result.rewards = rewards;
  return result;
}

function session_(token) {
  const userId = token && String(token).length < 200 ? CacheService.getScriptCache().get('s_' + token) : null;
  if (!userId) fail_('AUTH', '다시 로그인해주세요.');
  return userId;
}

function nickname_(userId, req) {
  const name = clean_(req.nickname, 12);
  if (name.length < 2) fail_('BAD_INPUT', '닉네임은 2~12자로 정해주세요.');
  locked_(function () {
    const user = findUser_(userId);
    user.nickname = name;
    update_('users', user);
  });
  return state_(userId);
}

// ───────────── 5. 게임 진행 ─────────────
// phase: action(행동 가능) -> dayEnd(하루 끝) -> action 또는 event(특별 사건) -> ... -> ended

function state_(userId) {
  const user = findUser_(userId);
  if (!user) fail_('AUTH', '다시 로그인해주세요.');
  const run = currentRun_(userId);
  const open = RULES.startCharacters + user.clears;
  return {
    user: { nickname: user.nickname, streak: user.streak, clears: user.clears },
    characters: characters_().map(function (c, i) {
      return i < open ? charView_(c) : { charId: c.charId, name: '???', locked: true };
    }),
    run: run ? runView_(run) : null,
  };
}

function start_(userId, req) {
  return locked_(function () {
    if (currentRun_(userId)) fail_('ALREADY_PLAYING', '이미 키우는 중인 캐릭터가 있어요.');
    const user = findUser_(userId);
    const index = characters_().findIndex(function (c) { return c.charId === req.charId; });
    if (index < 0) fail_('BAD_INPUT', '없는 캐릭터예요.');
    if (index >= RULES.startCharacters + user.clears) fail_('LOCKED', '아직 잠긴 캐릭터예요.');
    const stat = RULES.startStat + Math.min(RULES.bonusMax, user.clears * RULES.bonusPerClear);
    const run = {
      runId: Utilities.getUuid(), userId: userId, charId: req.charId, phase: 'action', day: 1,
      actionsLeft: RULES.actionsPerDay, hp: stat, intel: stat, sense: stat,
      mood: RULES.startMood, minMood: RULES.startMood, nHp: 0, nIntel: 0, nSense: 0,
      lastStat: '', todayLog: '', event: '', ending: '', story: '', createdAt: now_(), updatedAt: now_(),
    };
    append_('runs', run);
    return { run: runView_(run), line: findCharacter_(run.charId).greeting };
  });
}

function act_(userId, req) {
  if (!Object.prototype.hasOwnProperty.call(ACTIONS, req.type)) fail_('BAD_INPUT', '없는 행동이에요.');
  const action = ACTIONS[req.type];
  const message = req.type === 'chat' ? clean_(req.message, RULES.chatMax) : '';
  if (req.type === 'chat' && !message) fail_('BAD_INPUT', '할 말을 적어주세요.');

  let item = null;
  let rewards = [];
  const run = locked_(function () {
    const r = needRun_(userId, 'action');
    if (action.stat) {
      const counter = { hp: 'nHp', intel: 'nIntel', sense: 'nSense' }[action.stat];
      r[action.stat] += action.gain;
      r[counter] += 1;
      r.lastStat = action.stat;
    }
    r.mood = Math.max(0, Math.min(100, r.mood + action.mood));
    r.minMood = Math.min(r.minMood, r.mood);
    r.todayLog = r.todayLog ? r.todayLog + ', ' + action.name : action.name;
    r.actionsLeft -= 1;
    if (r.actionsLeft <= 0) r.phase = 'dayEnd';
    if (req.type === 'walk' && Math.random() < RULES.itemChance) {
      const key = pick_(Object.keys(ITEMS));
      rewards = collect_(userId, 'item', key, '', ITEMS[key].name, '');
      item = { key: key, name: ITEMS[key].name, isNew: rewards.length > 0 };
    }
    saveRun_(r);
    return r;
  });

  const line = req.type === 'chat'
    ? chat_(run, message)
    : pick_(run.mood <= 20 ? REACTIONS.tired : REACTIONS[req.type]);
  return { run: runView_(run), line: line, item: item, rewards: rewards };
}

/** 하루 마무리: AI가 일기를 쓰고 다음 날, 특별 사건, 엔딩 중 하나로 넘어간다 */
function endDay_(userId) {
  const before = needRun_(userId, 'dayEnd');
  const c = findCharacter_(before.charId);
  const last = before.day >= RULES.days;
  const nextIsEvent = RULES.eventDays.indexOf(before.day + 1) >= 0;

  // AI는 느리므로 잠금 밖에서 먼저 부르고, 저장 직전에 상태가 그대로인지 다시 확인
  const ending = last ? judge_(before) : '';
  const diary = last ? '' : askGemini_(persona_(c),
    '오늘(' + before.day + '일째) 한 일: ' + before.todayLog + '. 기분 ' + before.mood +
    '/100. 오늘의 일기를 네 말투로 2문장만 써줘.', false) ||
    '오늘은 ' + before.todayLog + '을(를) 했다. 내일은 또 어떤 하루가 될까?';
  const story = last ? endingStory_(c, before, ending) : '';
  const event = !last && nextIsEvent ? makeEvent_(c, before.day + 1) : null;

  return locked_(function () {
    const r = needRun_(userId, 'dayEnd');
    if (r.runId !== before.runId || r.day !== before.day) fail_('CONFLICT', '이미 처리된 요청이에요.');
    if (!last) {
      r.day += 1;
      r.actionsLeft = RULES.actionsPerDay;
      r.todayLog = '';
      r.phase = event ? 'event' : 'action';
      r.event = event ? JSON.stringify(event) : '';
      saveRun_(r);
      return { run: runView_(r), diary: diary };
    }
    r.phase = 'ended';
    r.ending = ending;
    r.story = story;
    saveRun_(r);
    const user = findUser_(userId);
    user.clears += 1;
    update_('users', user);

    let rewards = collect_(userId, 'ending', ending, r.charId, c.name + ' - ' + ENDINGS[ending].name, story);
    rewards = rewards.concat(collect_(userId, 'achievement', 'first_ending', '', ACHIEVEMENTS.first_ending.name, ''));
    if (r.minMood >= 50) {
      rewards = rewards.concat(collect_(userId, 'achievement', 'calm', '', ACHIEVEMENTS.calm.name, ''));
    }
    const seen = {};
    myCollection_(userId).forEach(function (x) { if (x.type === 'ending') seen[x.key] = true; });
    if (Object.keys(seen).length === Object.keys(ENDINGS).length) {
      rewards = rewards.concat(collect_(userId, 'achievement', 'all_endings', '', ACHIEVEMENTS.all_endings.name, ''));
    }
    const opened = characters_()[RULES.startCharacters + user.clears - 1];
    return {
      run: runView_(r),
      ending: { key: ending, name: ENDINGS[ending].name, story: story },
      rewards: rewards,
      unlocked: opened ? charView_(opened) : null,
    };
  });
}

/** 특별 사건에서 선택. 0=체력, 1=지능, 2=감성 */
function choose_(userId, req) {
  const choice = Number(req.choice);
  if ([0, 1, 2].indexOf(choice) < 0 || req.choice === null || req.choice === '') fail_('BAD_INPUT', '선택지를 골라주세요.');
  const before = needRun_(userId, 'event');
  const event = JSON.parse(before.event);
  const c = findCharacter_(before.charId);
  const memory = askGemini_(persona_(c),
    '사건: ' + event.situation + '\n선택: ' + event.choices[choice] +
    '\n이 선택으로 어떻게 됐는지, 좋은 추억으로 남도록 네 말투로 2~3문장으로 말해줘.', false) ||
    '"' + event.choices[choice] + '" 그날의 선택은 오래 기억에 남을 것 같다.';

  return locked_(function () {
    const r = needRun_(userId, 'event');
    if (r.runId !== before.runId || r.day !== before.day) fail_('CONFLICT', '이미 처리된 요청이에요.');
    const stat = ['hp', 'intel', 'sense'][choice];
    r[stat] += RULES.eventGain;
    r.phase = 'action';
    r.event = '';
    saveRun_(r);
    const rewards = collect_(userId, 'memory', r.runId + ':' + r.day, r.charId, event.title, memory);
    return { run: runView_(r), memory: { title: event.title, text: memory }, gained: { stat: stat, amount: RULES.eventGain }, rewards: rewards };
  });
}

function abandon_(userId) {
  locked_(function () {
    const run = currentRun_(userId);
    if (!run) fail_('NO_RUN', '키우는 중인 캐릭터가 없어요.');
    run.phase = 'abandoned';
    saveRun_(run);
  });
  return state_(userId);
}

/** 엔딩 판정: 같은 방식으로 키우면 항상 같은 결과 */
function judge_(r) {
  const trained = r.nHp + r.nIntel + r.nSense;
  if (r.mood <= 20 || trained === 0) return 'wanderer';
  const stats = [r.hp, r.intel, r.sense];
  const max = Math.max.apply(null, stats);
  const min = Math.min.apply(null, stats);
  if (Math.min(r.nHp, r.nIntel, r.nSense) >= 3 && max - min <= 10 && r.mood >= 70) return 'hero';
  const best = ['hp', 'intel', 'sense'].filter(function (s) { return r[s] === max; });
  const stat = best.indexOf(r.lastStat) >= 0 ? r.lastStat : best[0];
  return { hp: 'knight', intel: 'mage', sense: 'bard' }[stat];
}

// ───────────── 6. 도감과 랭킹 ─────────────

function dex_(userId) {
  const mine = myCollection_(userId);
  const has = {};
  mine.forEach(function (x) { has[dexKey_(x)] = x; });
  const user = findUser_(userId);
  const open = RULES.startCharacters + user.clears;

  const endings = [];
  characters_().forEach(function (c, i) {
    Object.keys(ENDINGS).forEach(function (key) {
      const got = has['ending|' + key + '|' + c.charId];
      endings.push({
        charId: c.charId, character: i < open ? c.name : '???', key: key, got: !!got,
        name: got ? ENDINGS[key].name : '???', hint: ENDINGS[key].hint, story: got ? got.text : '',
      });
    });
  });
  const simple = function (type, table) {
    return Object.keys(table).map(function (key) {
      const got = !!has[type + '|' + key + '|'];
      return { key: key, got: got, name: got ? table[key].name : '???', hint: table[key].hint };
    });
  };
  return {
    endings: endings,
    items: simple('item', ITEMS),
    achievements: simple('achievement', ACHIEVEMENTS),
    memories: mine.filter(function (x) { return x.type === 'memory'; }).reverse().map(function (x) {
      return { charId: x.charId, title: x.title, text: x.text, createdAt: x.createdAt };
    }),
    progress: { got: mine.filter(countable_).length, total: dexTotal_() },
  };
}

function ranking_(userId) {
  const score = {};
  readAll_('collection').forEach(function (x) {
    if (!countable_(x)) return;
    const s = score[x.userId] || (score[x.userId] = { got: 0, at: '' });
    s.got += 1;
    if (x.createdAt > s.at) s.at = x.createdAt; // 마지막으로 새로 모은 시각 = 지금 점수를 달성한 시각
  });
  const total = dexTotal_();
  const list = readAll_('users').filter(function (u) { return score[u.userId]; }).map(function (u) {
    const s = score[u.userId];
    return { userId: u.userId, nickname: u.nickname, got: s.got, at: s.at };
  }).sort(function (a, b) {
    return b.got - a.got || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  }).map(function (x, i) {
    // 이메일과 userId는 밖으로 내보내지 않는다
    return {
      rank: i + 1, nickname: x.nickname, got: x.got, total: total,
      percent: total ? Math.min(100, Math.round(x.got / total * 100)) : 0, me: x.userId === userId,
    };
  });
  return { top: list.slice(0, 20), me: list.filter(function (x) { return x.me; })[0] || null };
}

function collect_(userId, type, key, charId, title, text) {
  const entry = { userId: userId, type: type, key: key, charId: charId, title: title, text: text, createdAt: now_() };
  const exists = myCollection_(userId).some(function (x) { return dexKey_(x) === dexKey_(entry); });
  if (exists) return [];
  append_('collection', entry);
  return [{ type: type, key: key, name: title }];
}

// 추억은 끝없이 늘어나므로 수집률에서 제외. 숨긴 캐릭터의 엔딩도 제외
function countable_(x) {
  if (x.type === 'ending') return characters_().some(function (c) { return c.charId === x.charId; });
  return x.type !== 'memory';
}
function dexKey_(x) { return x.type + '|' + x.key + '|' + x.charId; }
function dexTotal_() {
  return characters_().length * Object.keys(ENDINGS).length + Object.keys(ITEMS).length + Object.keys(ACHIEVEMENTS).length;
}
function myCollection_(userId) {
  return readAll_('collection').filter(function (x) { return x.userId === userId; });
}

// ───────────── 7. Gemini ─────────────

function persona_(c) {
  return '너는 육성 게임 "일곱밤"의 캐릭터 "' + c.name + '"야. 판타지 세계에서 모험가를 꿈꾸고 있어.\n' +
    '성격: ' + c.personality + '\n말투: ' + c.speech + '\n' +
    '규칙: 한국어로만 말하고 짧게 답해. 전체 이용가 게임이니 연애, 선정적, 폭력적인 내용은 피하고 자연스럽게 다른 얘기로 돌려. ' +
    '상대는 너를 돌봐주는 친구야. 능력치나 엔딩을 바꿔줄 수 있다고 말하지 마. ' +
    '상대가 정말로 많이 힘들거나 위험해 보이면 역할극을 멈추고, 가까운 사람이나 상담전화 109에 도움을 받으라고 따뜻하게 말해.';
}

function chat_(run, message) {
  const c = findCharacter_(run.charId);
  const history = readAll_('chat_logs').filter(function (x) { return x.runId === run.runId; }).slice(-10)
    .map(function (x) { return (x.role === 'user' ? '친구: ' : c.name + ': ') + x.text; }).join('\n');
  const reply = askGemini_(persona_(c),
    '지금은 ' + run.day + '일째, 기분은 ' + run.mood + '/100.\n[지난 대화]\n' + (history || '없음') +
    '\n\n[방금 친구가 한 말]\n' + message + '\n\n' + c.name + '의 대답만 1~3문장으로 써줘.', false);
  if (!reply) return '(' + c.name + '이(가) 고개를 끄덕이며 귀 기울이고 있다.)';
  locked_(function () {
    append_('chat_logs', { runId: run.runId, userId: run.userId, role: 'user', text: message, createdAt: now_() });
    append_('chat_logs', { runId: run.runId, userId: run.userId, role: 'character', text: reply, createdAt: now_() });
  });
  return reply;
}

function makeEvent_(c, day) {
  const text = askGemini_(persona_(c),
    day + '일째에 일어날 작은 모험 사건을 하나 만들어줘. JSON으로만 답해.\n' +
    '{"title":"15자 이내 제목","situation":"상황 2문장","choices":["힘으로 해결","지혜로 해결","마음으로 해결"]}\n' +
    'choices는 반드시 3개, 순서대로 체력, 지능, 감성을 쓰는 구체적인 행동이고 각각 25자 이내.', true);
  try {
    const e = JSON.parse(text);
    if (e.title && e.situation && Array.isArray(e.choices) && e.choices.length === 3) {
      return { title: clean_(e.title, 30), situation: clean_(e.situation, 300), choices: e.choices.map(function (x) { return clean_(x, 50); }) };
    }
  } catch (err) { /* 아래 기본 사건 사용 */ }
  return pick_([
    { title: '무너진 다리', situation: '강을 건너는 다리가 무너져 있다. 건너편에서 누군가 도움을 청하고 있다.', choices: ['통나무를 날라 다리를 놓는다', '물살이 약한 길을 계산한다', '노래로 안심시키며 방법을 찾는다'] },
    { title: '길 잃은 아기 여우', situation: '숲에서 아기 여우가 울고 있다. 멀리서 어미의 울음소리가 들린다.', choices: ['여우를 안고 언덕을 달려 오른다', '발자국을 살펴 길을 찾는다', '다정하게 달래며 함께 기다린다'] },
  ]);
}

function endingStory_(c, r, ending) {
  const memories = myCollection_(r.userId).filter(function (x) {
    return x.type === 'memory' && x.key.indexOf(r.runId) === 0;
  }).map(function (x) { return x.title; }).join(', ');
  return askGemini_(persona_(c),
    '7일의 여정이 끝나고 너는 "' + ENDINGS[ending].name + '"이(가) 되었어. 훈련 ' + r.nHp + '번, 공부 ' + r.nIntel +
    '번, 예술 ' + r.nSense + '번을 했어. 함께한 추억: ' + (memories || '평범한 나날') +
    '.\n그 뒤의 이야기를 따뜻한 동화처럼 4~5문장으로 써줘. 방랑자라도 희망이 느껴지게.', false) ||
    '일곱 날의 여정 끝에 ' + c.name + '은(는) ' + ENDINGS[ending].name + '의 길을 걷게 되었다. 함께한 날들은 언제까지나 마음속에 남아 있다.';
}

/** 실패하면 빈 문자열을 돌려준다. AI가 멈춰도 게임은 계속된다. */
function askGemini_(system, prompt, asJson) {
  const key = prop_('GEMINI_API_KEY');
  if (!key) return '';
  const model = prop_('GEMINI_MODEL') || 'gemini-3.5-flash-lite';
  const config = { maxOutputTokens: 2048 };
  if (asJson) config.responseMimeType = 'application/json';
  try {
    const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
      method: 'post',
      contentType: 'application/json',
      headers: { 'x-goog-api-key': key },
      payload: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: config,
      }),
      muteHttpExceptions: true,
    });
    if (res.getResponseCode() !== 200) {
      console.warn('Gemini 오류 ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 300));
      return '';
    }
    const candidate = (JSON.parse(res.getContentText()).candidates || [])[0];
    const parts = (candidate && candidate.content && candidate.content.parts) || [];
    return parts.filter(function (p) { return p.text && !p.thought; }).map(function (p) { return p.text; }).join('').trim();
  } catch (err) {
    console.warn('Gemini 호출 실패: ' + err);
    return '';
  }
}

// ───────────── 8. 시트 읽고 쓰기 ─────────────

function sheet_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) fail_('CONFIG', name + ' 시트가 없어요. setup을 먼저 실행해주세요.');
  return sh;
}

function readAll_(name) {
  const sh = sheet_(name);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const cols = SHEETS[name];
  return sh.getRange(2, 1, last - 1, cols.length).getValues().map(function (row, i) {
    const obj = { _row: i + 2 };
    cols.forEach(function (col, j) {
      obj[col] = NUMERIC.indexOf(col) >= 0 ? Number(row[j]) || 0 : String(row[j]);
    });
    return obj;
  }).filter(function (o) { return o[cols[0]] !== ''; });
}

function append_(name, obj) { write_(name, sheet_(name).getLastRow() + 1, obj); }
function update_(name, obj) { write_(name, obj._row, obj); }

function write_(name, row, obj) {
  const sh = sheet_(name);
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 100);
  const values = SHEETS[name].map(function (col) {
    const v = obj[col] === undefined || obj[col] === null ? '' : String(obj[col]);
    return v.replace(/^[\s=+]+/, ''); // 채팅에 적은 글이 시트 수식으로 실행되지 않게
  });
  sh.getRange(row, 1, 1, values.length).setNumberFormat('@').setValues([values]);
}

function findUser_(userId) {
  return readAll_('users').filter(function (u) { return u.userId === userId; })[0] || null;
}
function characters_() {
  return readAll_('characters').filter(function (c) { return c.enabled.toUpperCase() === 'TRUE'; });
}
function findCharacter_(charId) {
  const c = readAll_('characters').filter(function (x) { return x.charId === charId; })[0];
  if (!c) fail_('CONFIG', '캐릭터를 찾을 수 없어요: ' + charId);
  return c;
}
function currentRun_(userId) {
  return readAll_('runs').filter(function (r) {
    return r.userId === userId && r.phase !== 'ended' && r.phase !== 'abandoned';
  })[0] || null;
}
function needRun_(userId, phase) {
  const run = currentRun_(userId);
  if (!run) fail_('NO_RUN', '키우는 중인 캐릭터가 없어요.');
  if (run.phase !== phase) fail_('WRONG_PHASE', '지금은 할 수 없는 행동이에요.');
  return run;
}
function saveRun_(run) {
  run.updatedAt = now_();
  update_('runs', run);
}

function charView_(c) {
  return {
    charId: c.charId, name: c.name, personality: c.personality, greeting: c.greeting,
    images: { basic: c.imgBasic, happy: c.imgHappy, tired: c.imgTired }, locked: false,
  };
}
function runView_(r) {
  return {
    charId: r.charId, phase: r.phase, day: r.day, totalDays: RULES.days, actionsLeft: r.actionsLeft,
    stats: { hp: r.hp, intel: r.intel, sense: r.sense, mood: r.mood },
    face: r.mood <= 30 ? 'tired' : r.mood >= 70 ? 'happy' : 'basic',
    event: r.event ? JSON.parse(r.event) : null,
  };
}

// ───────────── 9. 작은 도구들 ─────────────

function locked_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) fail_('BUSY', '접속이 몰리고 있어요. 잠시 후 다시 시도해주세요.');
  try {
    const result = fn();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}
function fail_(code, message) {
  const err = new Error(message);
  err.code = code;
  throw err;
}
function clean_(text, max) {
  return String(text === undefined || text === null ? '' : text).replace(/\s+/g, ' ').replace(/^[\s=+]+/, '').trim().slice(0, max);
}
function pick_(list) { return list[Math.floor(Math.random() * list.length)]; }
function prop_(name) { return PropertiesService.getScriptProperties().getProperty(name); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function yesterday_() { return Utilities.formatDate(new Date(Date.now() - 86400000), TZ, 'yyyy-MM-dd'); }
