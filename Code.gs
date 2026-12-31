/**
 * 스타네스트 - Apps Script 서버 (AI 주민이 사는 마을 키우기)
 *
 * 코드를 새로 붙여넣은 뒤 setup을 한 번 실행하세요. 기존 유저와 캐릭터는 그대로 남습니다.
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
  landSizes: [8, 11, 14],                   // 땅 단계별 한 변의 칸 수
  expandCost: [{ wood: 12, stone: 10 }, { wood: 24, stone: 20, star: 5 }],
  energyMax: 20,                            // 채집 기운
  energyMinutes: 2,                         // 기운 1이 차는 시간(분)
  bondLevels: [0, 4, 10, 20],               // 친밀도 단계가 오르는 점수
  bondNames: ['이웃', '친구', '단짝', '가족 같은 사이'],
  bondTalk: 1,                              // 대화 한 번 (주민마다 하루 3번까지)
  bondTalkPerDay: 3,
  bondQuest: 3,                             // 부탁 한 번
  questMinutes: 5,                          // 다음 부탁까지 걸리는 시간(분)
  giftsPerDay: 3,
  giftMax: 5,
  tripsPerDay: 3,                           // 주민 나들이 (같은 마을은 하루 한 번)
  bondTrip: 2,
  chatMax: 200,
  chatPerDay: 60,
};

const MATERIALS = {
  wood: { name: '나뭇가지', weight: 4 },
  leaf: { name: '풀잎', weight: 3 },
  stone: { name: '조약돌', weight: 3 },
  flower: { name: '들꽃', weight: 2 },
  star: { name: '별 조각', weight: 0 },     // 채집 대성공 때만 나옴
};

// 채집 결과: count = 얻는 재료 수, star = 별 조각이 나올 확률
const GATHER = {
  great: { count: 3, star: 0.35 },
  good: { count: 2, star: 0.08 },
  miss: { count: 1, star: 0 },
};

// 채집물마다 나오는 재료 (숫자가 클수록 잘 나옴)
const NODES = {
  rock: { stone: 5, star: 1 },
  tree: { wood: 3, leaf: 2 },
  bush: { flower: 3, leaf: 3 },
  log: { wood: 5, leaf: 1 },
};

// w, d = 차지하는 칸, point = 꾸밈 점수
const FURNITURE = {
  campfire: { name: '모닥불', w: 1, d: 1, point: 5, cost: { wood: 4, stone: 4 } },
  bench: { name: '통나무 의자', w: 1, d: 1, point: 3, cost: { wood: 3 } },
  table: { name: '티 테이블', w: 2, d: 2, point: 7, cost: { wood: 9 } },
  fence: { name: '울타리', w: 1, d: 1, point: 2, cost: { wood: 2 } },
  flowerbed: { name: '꽃밭', w: 1, d: 1, point: 4, cost: { flower: 3, leaf: 2 } },
  tree: { name: '어린 나무', w: 1, d: 1, point: 4, cost: { wood: 2, leaf: 5 } },
  shelf: { name: '책장', w: 1, d: 1, point: 7, cost: { wood: 7, leaf: 3 } },
  lamp: { name: '별빛 등불', w: 1, d: 1, point: 9, cost: { stone: 3, star: 1 } },
  well: { name: '우물', w: 1, d: 1, point: 10, cost: { stone: 10, wood: 4 } },
  tent: { name: '텐트', w: 2, d: 2, point: 14, cost: { wood: 8, leaf: 10 } },
  // cost가 없으면 공방에서 만들 수 없고 업적 보상으로만 얻는다
  telescope: { name: '별 망원경', w: 1, d: 1, point: 15 },
  windmill: { name: '바람개비 탑', w: 1, d: 1, point: 20 },
};

// 업적. stat = 세는 값, gift = 보상 가구
// 주민을 업적으로 부르려면 characters 시트의 unlock 칸에 badge:업적이름 을 적는다
const BADGES = {
  first_quest: { name: '첫 부탁', hint: '주민의 부탁을 한 번 들어주기', stat: 'quest', goal: 1 },
  helper: { name: '부탁 해결사', hint: '주민의 부탁을 5번 들어주기', stat: 'quest', goal: 5 },
  star_catcher: { name: '별 수집가', hint: '채집에서 대성공 10번 하기', stat: 'great', goal: 10 },
  craftsman: { name: '손재주꾼', hint: '가구를 10개 만들기', stat: 'craft', goal: 10, gift: 'telescope' },
  furniture_fan: { name: '가구 박사', hint: '공방 가구를 10종 모두 만들기', stat: 'kinds', goal: 10, gift: 'windmill' },
  best_friend: { name: '단짝 친구', hint: '주민 한 명과 단짝이 되기', stat: 'bond', goal: 10 },
  wide_land: { name: '넓은 마을', hint: '땅을 끝까지 넓히기', stat: 'land', goal: 2 },
  kind_neighbor: { name: '다정한 이웃', hint: '이웃 마을을 3번 응원하기', stat: 'cheer', goal: 3 },
  giver: { name: '나눔의 기쁨', hint: '이웃에게 선물 3번 보내기', stat: 'gift', goal: 3 },
  traveler: { name: '발 넓은 마을', hint: '주민을 이웃 마을에 3번 나들이 보내기', stat: 'trip', goal: 3 },
};

const STARTER = {
  mats: { wood: 6, leaf: 4, stone: 4, flower: 3 },
  furn: { campfire: 1, bench: 1 },
  layout: [{ key: 'campfire', x: 4, y: 4 }],
};

const SHEETS = {
  users: ['userId', 'email', 'nickname', 'createdAt', 'lastLogin', 'streak', 'clears',
    'code', 'land', 'mats', 'furn', 'layout', 'energy', 'energyAt', 'best', 'cheers',
    'stats', 'badges', 'bonds', 'quests', 'unread'],
  characters: ['charId', 'name', 'personality', 'speech', 'greeting', 'imgBasic', 'imgHappy', 'imgTired', 'enabled',
    'imgSurprised', 'imgFocus', 'unlock', 'favorite'], // unlock 예: comfort:12 또는 badge:helper
  collection: ['userId', 'type', 'key', 'charId', 'title', 'text', 'createdAt'],
  chat_logs: ['runId', 'userId', 'role', 'text', 'createdAt'], // runId = 어떤 주민과의 대화인지
  cheers: ['fromUser', 'toUser', 'date'],
  social: ['type', 'fromUser', 'toUser', 'data', 'date', 'createdAt'], // 이웃과 주고받은 일 (소식함)
};

const NUMERIC = ['streak', 'clears', 'land', 'energy', 'energyAt', 'best', 'cheers', 'unread'];

// 이미지가 준비되면 characters 시트에서 바꾸거나 줄을 추가하면 됩니다.
// 순서: id, 이름, 성격, 말투, 첫인사, 해금 조건, 좋아하는 가구, 그림이 있는 표정(없으면 생략)
const TEMP_CHARACTERS = [
  ['luna', '루나', '겁이 많지만 호기심은 못 참는 견습 마법사', '조심스러운 존댓말, 끝을 자주 흐림', '저, 저기... 오늘부터 잘 부탁드려요...!', 'comfort:0', 'shelf'],
  ['kai', '카이', '승부욕 강하고 단순한 열혈 소년', '힘찬 반말, 느낌표가 많음', '왔구나! 여기를 최고의 마을로 만들자!', 'comfort:12', 'campfire'],
  ['mir', '미르', '느긋하고 엉뚱한 아기 용', '나른한 반말, 먹는 얘기를 자주 함', '하암... 모험하면 맛있는 거 먹을 수 있어?', 'comfort:28', 'table'],
  ['sera', '세라', '완벽주의지만 은근히 허당인 기사 지망생', '딱딱한 존댓말, 당황하면 말이 빨라짐', '세라입니다. 계획표는 이미 세워 두었습니다.', 'comfort:50', 'fence'],
  ['dodo', '도도', '인심 좋고 수다스러운 떠돌이 요리사', '구수한 반말, 음식에 빗대어 말함', '부탁을 그렇게 잘 들어준다며? 소문 듣고 왔지!', 'badge:helper', 'well'],
  ['noa', '노아', '밤하늘만 바라보는 조용한 천문학자', '차분한 존댓말, 별 이야기를 자주 함', '이 마을의 별이 유난히 밝더군요. 머물러도 될까요?', 'badge:star_catcher', 'lamp'],
  ['haru', '하루', '구름에서 낮잠 자다 마을에 떨어진 졸린 천사', '느릿한 존댓말만 사용, 말하다가 자주 하품함', '하암... 여기, 구름보다 푹신하네요. 조금만 있다 갈게요...', 'comfort:0', 'tent', ['Basic']],
  ['rapi', '라피', '침착하고 책임감이 강하지만 쉬는 날에는 베개를 놓지 않는 주민', '차분하고 짧은 존댓말만 사용, 가끔 솔직해지면 쑥스러워함', '오늘은 쉬는 날이에요. ...베개는 신경 쓰지 마세요.', 'comfort:0', 'lamp', ['Basic', 'Happy', 'Tired', 'Surprised', 'Focus']],
  ['arcana', '아르카나', '처음 보는 사람에게도 먼저 손을 흔드는 다정하고 명랑한 주민', '밝고 상냥한 존댓말만 사용, 감탄을 자주 함', '안녕하세요! 멀리서 등불이 보여서 와봤어요. 여기 정말 예쁘네요!', 'comfort:12', 'flowerbed', ['Basic']],
  ['marian', '마리안', '차분하고 우아하지만 달콤한 간식 앞에서는 약해지는 주민', '부드럽고 정중한 존댓말만 사용', '초대해 주셔서 고마워요. 티 테이블이 있다면 매일 차를 끓여 드릴게요.', 'comfort:35', 'table', ['Basic']],
  ['scarlet', '홍련', '여유롭고 어른스럽지만 심심하면 장난을 거는 주민', '느긋한 옛 말투(~하는구나, ~하렴)만 사용', '부탁을 잘 들어주는 이가 있다기에 와보았단다. 소문이 사실이로구나.', 'badge:helper', 'lamp', ['Basic']],
];

// ───────────── 2. 처음 설정 ─────────────

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('구글 시트에서 [확장 프로그램 > Apps Script]로 연 프로젝트에서 실행해주세요.');
  Object.keys(SHEETS).forEach(function (name) {
    const cols = SHEETS[name];
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  const rows = readAll_('characters');
  TEMP_CHARACTERS.forEach(function (t) {
    const base = { charId: t[0], name: t[1], personality: t[2], speech: t[3], greeting: t[4], enabled: 'TRUE', unlock: t[5], favorite: t[6] };
    (t[7] || []).forEach(function (face) { base['img' + face] = t[0] + '_' + face.toLowerCase() + '.png'; });
    const c = rows.filter(function (r) { return r.charId === t[0]; })[0];
    if (!c) {
      append_('characters', base);
      return;
    }
    if (c.greeting.indexOf('7일 뒤엔') >= 0) c.greeting = t[4]; // 예전 게임용 첫인사
    Object.keys(base).forEach(function (col) { c[col] = c[col] || base[col]; }); // 빈칸만 채운다
    update_('characters', c);
  });
  addNpcs_();
  console.log('준비 완료! users, characters, collection, chat_logs, cheers, social 시트를 확인하세요. 주민 ' + characters_().length + '명');
}

/** 이웃이 적을 때도 놀러 갈 곳이 있도록 안내용 마을을 만든다. 필요 없으면 users 시트에서 줄을 지우면 된다 */
function addNpcs_() {
  const put = function (key, x, y) { return { key: key, x: x, y: y }; };
  const towns = [
    ['npc-1', '달토끼 (NPC)', 1, [put('tent', 1, 1), put('campfire', 4, 4), put('table', 7, 2), put('lamp', 3, 7), put('flowerbed', 6, 7), put('tree', 9, 5), put('well', 8, 9), put('flowerbed', 1, 6), put('lamp', 10, 1)]],
    ['npc-2', '구름빵 (NPC)', 0, [put('table', 2, 2), put('shelf', 5, 1), put('bench', 5, 5), put('campfire', 3, 6), put('tree', 7, 3)]],
    ['npc-3', '별사탕 (NPC)', 0, [put('tent', 4, 1), put('lamp', 2, 4), put('flowerbed', 6, 5), put('fence', 1, 1), put('fence', 2, 1)]],
  ];
  towns.forEach(function (t) {
    if (findUser_(t[0])) return;
    const u = { userId: t[0], email: '', nickname: t[1], createdAt: now_(), lastLogin: today_(), streak: 1, clears: 0 };
    newVillage_(u);
    u.land = t[2];
    u.furn = JSON.stringify(count_(t[3]));
    u.layout = JSON.stringify(t[3]);
    u.best = comfort_(t[3]);
    append_('users', u);
  });
}

/** Gemini 키가 잘 되는지 편집기에서 확인 */
function testGemini() {
  const text = askGemini_('너는 게임 캐릭터 루나야.', '첫인사를 한 문장으로 해줘.', false);
  console.log(text ? '성공: ' + text : '실패: 위쪽 로그와 GEMINI_API_KEY를 확인하세요.');
}

// ───────────── 3. 요청 받는 곳 ─────────────

/** 배포 주소를 브라우저로 열면 API 문서(api.html)를 보여준다. 주소 끝에 ?ping=1 을 붙이면 서버 상태만 알려준다 */
function doGet(e) {
  if (!(e && e.parameter && e.parameter.ping)) {
    try {
      return HtmlService.createHtmlOutputFromFile('api').setTitle('Starnest API 문서')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1');
    } catch (err) {
      console.warn('api.html 파일이 없어서 서버 상태만 보여줍니다: ' + err.message);
    }
  }
  return respond_(function () { return { message: '서버가 살아 있어요!', version: 8, time: now_() }; });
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
      state: state_, nickname: nickname_, gather: gather_, craft: craft_, saveLayout: saveLayout_,
      expand: expand_, talk: talk_, neighbors: neighbors_, visit: visit_, cheer: cheer_,
      askQuest: askQuest_, doneQuest: doneQuest_, skipQuest: skipQuest_, dex: dex_,
      gift: gift_, trip: trip_, news: news_,
    };
    if (!has_(handlers, req.action)) fail_('BAD_ACTION', '없는 요청이에요.');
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
  locked_(function () {
    const today = today_();
    let user = findUser_(who.userId);
    if (!user) {
      user = {
        userId: who.userId, email: who.email, nickname: '이장' + Math.floor(1000 + Math.random() * 9000),
        createdAt: now_(), lastLogin: today, streak: 1, clears: 0,
      };
      newVillage_(user);
      append_('users', user);
      return;
    }
    if (user.lastLogin === today && user.code) return;
    if (user.lastLogin !== today) {
      user.streak = user.lastLogin === yesterday_() ? user.streak + 1 : 1;
      user.lastLogin = today;
    }
    if (!user.code) newVillage_(user); // 예전 버전에서 가입한 유저
    update_('users', user);
  });
  // 구글 토큰 대신 우리 앱의 출입증을 발급 (최대 6시간)
  const token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put('s_' + token, who.userId, 21600);
  const result = state_(who.userId);
  result.token = token;
  return result;
}

function newVillage_(user) {
  user.code = Utilities.getUuid().slice(0, 8); // 이웃에게 보여줄 공개 번호 (userId 대신 사용)
  user.land = 0;
  user.mats = JSON.stringify(STARTER.mats);
  user.furn = JSON.stringify(STARTER.furn);
  user.layout = JSON.stringify(STARTER.layout);
  user.energy = RULES.energyMax;
  user.energyAt = Date.now();
  user.best = comfort_(STARTER.layout);
  user.cheers = 0;
  user.unread = 0;
  user.stats = user.badges = user.bonds = user.quests = '{}';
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

// ───────────── 5. 마을 ─────────────

function state_(userId) {
  const user = needUser_(userId);
  refill_(user);
  const layout = JSON.parse(user.layout);
  const chars = characters_();
  const got = badgesOf_(user);
  return {
    user: { nickname: user.nickname, streak: user.streak, cheers: user.cheers, unread: user.unread },
    village: {
      land: user.land, size: RULES.landSizes[user.land], layout: layout,
      comfort: comfort_(layout), expandCost: RULES.expandCost[user.land] || null,
    },
    mats: JSON.parse(user.mats),
    furn: JSON.parse(user.furn),
    energy: { now: user.energy, max: RULES.energyMax, minutes: RULES.energyMinutes },
    residents: residents_(user, chars).map(function (r) {
      if (!r.here) return r;
      r.bond = bondView_(user, r.charId);
      r.quest = questView_(user, r.charId);
      return r;
    }),
    badges: { got: Object.keys(got).length, total: Object.keys(BADGES).length },
    catalog: { materials: MATERIALS, furniture: FURNITURE },
  };
}

/** 유저의 데이터를 바꾸는 일은 모두 여기를 거친다. 끝나면 업적과 새 주민을 확인한다 */
function mutate_(userId, fn) {
  const events = { badges: [], arrived: [] };
  locked_(function () {
    const user = needUser_(userId);
    const chars = characters_();
    refill_(user);
    const before = {};
    residents_(user, chars).forEach(function (r) { before[r.charId] = r.here; });
    fn(user);
    events.badges = checkBadges_(user);
    events.arrived = residents_(user, chars).filter(function (r) { return r.here && !before[r.charId]; })
      .map(function (r) { return r.charId; });
    update_('users', user);
  });
  return { state: state_(userId), events: events };
}

function parse_(text) { return text ? JSON.parse(text) : {}; }
function badgesOf_(user) { return parse_(user.badges); }
function bump_(user, key, n) {
  const stats = parse_(user.stats);
  add_(stats, key, n);
  user.stats = JSON.stringify(stats);
}

// ── 업적
function badgeCount_(user, stat) {
  if (stat === 'land') return user.land;
  if (stat === 'kinds') {
    return Object.keys(parse_(user.furn)).filter(function (key) { return has_(FURNITURE, key) && FURNITURE[key].cost; }).length;
  }
  if (stat === 'bond') {
    const bonds = parse_(user.bonds);
    return Object.keys(bonds).reduce(function (max, key) { return Math.max(max, bonds[key].p); }, 0);
  }
  return parse_(user.stats)[stat] || 0;
}
function checkBadges_(user) {
  const got = badgesOf_(user);
  const fresh = [];
  Object.keys(BADGES).forEach(function (key) {
    const b = BADGES[key];
    if (got[key] || badgeCount_(user, b.stat) < b.goal) return;
    got[key] = today_();
    if (b.gift) {
      const furn = parse_(user.furn);
      add_(furn, b.gift, 1);
      user.furn = JSON.stringify(furn);
    }
    fresh.push({ key: key, name: b.name, gift: b.gift || '' });
  });
  user.badges = JSON.stringify(got);
  return fresh;
}

// ── 주민
/** characters 시트의 unlock 칸(comfort:점수, badge:업적)으로 이사 왔는지 정한다 */
function residents_(user, chars) {
  const got = badgesOf_(user);
  return chars.map(function (c) {
    const parts = c.unlock.split(':');
    const badge = parts[0] === 'badge' && has_(BADGES, parts[1]) ? BADGES[parts[1]] : null;
    const need = badge ? 0 : Number(parts[1]) || 0;
    const here = badge ? !!got[parts[1]] : user.best >= need;
    return here
      ? { charId: c.charId, name: c.name, personality: c.personality, greeting: c.greeting, here: true,
        images: { basic: c.imgBasic, happy: c.imgHappy, tired: c.imgTired, surprised: c.imgSurprised, focus: c.imgFocus } }
      : { charId: c.charId, name: '???', here: false,
        hint: badge ? "업적 '" + badge.name + "' 달성" : '꾸밈 점수 ' + need + '점' };
  });
}
function needResident_(user, charId) {
  const r = residents_(user, characters_()).filter(function (x) { return x.here && x.charId === charId; })[0];
  if (!r) fail_('BAD_INPUT', '아직 이사 오지 않은 주민이에요.');
  return findCharacter_(charId);
}

function bondLevel_(points) {
  let level = 0;
  RULES.bondLevels.forEach(function (need, i) { if (points >= need) level = i; });
  return level;
}
function bondView_(user, charId) {
  const p = (parse_(user.bonds)[charId] || { p: 0 }).p;
  const level = bondLevel_(p);
  return { points: p, level: level, name: RULES.bondNames[level], next: RULES.bondLevels[level + 1] || null };
}
/** 친밀도를 올린다. 이번에 단짝이 됐으면 true */
function addBond_(user, charId, n, isTalk) {
  const bonds = parse_(user.bonds);
  const b = bonds[charId] || { p: 0, d: '', t: 0 };
  if (isTalk) {
    if (b.d !== today_()) { b.d = today_(); b.t = 0; }
    if (b.t >= RULES.bondTalkPerDay) return false;
    b.t += 1;
  }
  const before = bondLevel_(b.p);
  b.p += n;
  bonds[charId] = b;
  user.bonds = JSON.stringify(bonds);
  return before < 2 && bondLevel_(b.p) >= 2;
}

function comfort_(layout) {
  return layout.reduce(function (sum, it) { return sum + FURNITURE[it.key].point; }, 0);
}

/** 지난 시간만큼 기운을 채운다 */
function refill_(user) {
  const per = RULES.energyMinutes * 60000;
  const gained = Math.max(0, Math.floor((Date.now() - user.energyAt) / per));
  if (user.energy + gained >= RULES.energyMax) {
    user.energy = RULES.energyMax;
    user.energyAt = Date.now();
  } else {
    user.energy += gained;
    user.energyAt += gained * per;
  }
}

function give_(user, found) {
  const mats = parse_(user.mats);
  const stats = parse_(user.stats);
  stats.seen = stats.seen || {};
  Object.keys(found).forEach(function (key) { add_(mats, key, found[key]); stats.seen[key] = 1; });
  user.mats = JSON.stringify(mats);
  user.stats = JSON.stringify(stats);
}
function randomMats_(count, node) {
  const bag = [];
  Object.keys(MATERIALS).forEach(function (key) {
    const weight = node ? NODES[node][key] || 0 : MATERIALS[key].weight;
    for (let i = 0; i < weight; i++) bag.push(key);
  });
  const found = {};
  for (let i = 0; i < count; i++) add_(found, pick_(bag), 1);
  return found;
}

function gather_(userId, req) {
  if (!has_(GATHER, req.quality)) fail_('BAD_INPUT', '채집 결과가 올바르지 않아요.');
  const rule = GATHER[req.quality];
  const found = randomMats_(rule.count, has_(NODES, req.node) ? req.node : '');
  if (Math.random() < rule.star) add_(found, 'star', 1);
  const result = mutate_(userId, function (user) {
    if (user.energy < 1) fail_('NO_ENERGY', '기운이 없어요. 잠시 쉬었다가 다시 와요.');
    user.energy -= 1;
    give_(user, found);
    if (req.quality === 'great') bump_(user, 'great', 1);
  });
  result.found = found;
  return result;
}

function craft_(userId, req) {
  if (!has_(FURNITURE, req.key) || !FURNITURE[req.key].cost) fail_('BAD_INPUT', '만들 수 없는 가구예요.');
  return mutate_(userId, function (user) {
    pay_(user, FURNITURE[req.key].cost);
    const furn = parse_(user.furn);
    add_(furn, req.key, 1);
    user.furn = JSON.stringify(furn);
    bump_(user, 'craft', 1);
  });
}

function expand_(userId) {
  return mutate_(userId, function (user) {
    const cost = RULES.expandCost[user.land];
    if (!cost) fail_('MAX_LAND', '이미 가장 넓은 땅이에요.');
    pay_(user, cost);
    user.land += 1;
  });
}

function pay_(user, cost) {
  const mats = parse_(user.mats);
  Object.keys(cost).forEach(function (key) {
    if ((mats[key] || 0) < cost[key]) fail_('NOT_ENOUGH', josa_(MATERIALS[key].name, '이', '가') + ' 모자라요.');
    mats[key] -= cost[key];
  });
  user.mats = JSON.stringify(mats);
}

/** 꾸민 마을 저장. 새로 놓은 가구가 있으면 주민이 한마디 한다 */
function saveLayout_(userId, req) {
  let fresh = '';
  const result = mutate_(userId, function (user) {
    const layout = checkLayout_(req.layout, RULES.landSizes[user.land], parse_(user.furn));
    const old = count_(JSON.parse(user.layout));
    const now = count_(layout);
    fresh = Object.keys(now).filter(function (key) { return now[key] > (old[key] || 0); })
      .sort(function (a, b) { return FURNITURE[b].point - FURNITURE[a].point; })[0] || '';
    user.layout = JSON.stringify(layout);
    user.best = Math.max(user.best, comfort_(layout));
  });
  result.comment = null;
  const here = result.state.residents.filter(function (r) { return r.here; });
  if (fresh && here.length && !result.events.arrived.length) {
    const c = findCharacter_(pick_(here).charId);
    const text = useChat_(userId) && askGemini_(persona_(c, result.state.village),
      '친구가 방금 마을에 "' + FURNITURE[fresh].name + '" 가구를 새로 놓았어.' +
      (c.favorite === fresh ? ' 네가 제일 좋아하는 가구야!' : '') +
      ' 그걸 보고 네 성격대로 반응하는 한마디를 40자 이내로 해줘.', false);
    result.comment = { charId: c.charId, text: text || FURNITURE[fresh].name + '! 마을이 더 좋아졌어.' };
  }
  return result;
}

// ── 부탁
function questView_(user, charId) {
  const q = parse_(user.quests)[charId];
  if (!q) return { can: true };
  if (q.wait) {
    const left = Math.ceil((q.wait - Date.now()) / 60000);
    return left > 0 ? { can: false, minutes: left } : { can: true };
  }
  const have = q.kind === 'mat' ? parse_(user.mats)[q.key] || 0 : count_(JSON.parse(user.layout))[q.key] || 0;
  return { active: true, kind: q.kind, key: q.key, n: q.n, have: have, ready: have >= q.n, text: q.text };
}
function setQuest_(user, charId, q) {
  const quests = parse_(user.quests);
  quests[charId] = q;
  user.quests = JSON.stringify(quests);
}

/** 무엇을 부탁할지는 코드가 정하고, 말은 Gemini가 한다 */
function askQuest_(userId, req) {
  const user = needUser_(userId);
  const c = needResident_(user, req.charId);
  if (!questView_(user, c.charId).can) fail_('NOT_YET', '지금은 부탁이 없어요.');
  const layout = JSON.parse(user.layout);
  const placed = count_(layout);
  const q = { kind: 'mat', key: pick_(['wood', 'leaf', 'stone', 'flower']), n: 3 + Math.floor(Math.random() * 3) };
  if (Math.random() < 0.5) {
    const easy = Object.keys(FURNITURE).filter(function (key) { return FURNITURE[key].cost && FURNITURE[key].point <= 7; });
    const liked = has_(FURNITURE, c.favorite) && FURNITURE[c.favorite].cost;
    q.kind = 'furn';
    q.key = liked && Math.random() < 0.5 ? c.favorite : pick_(easy);
    q.n = (placed[q.key] || 0) + 1;
  }
  const what = q.kind === 'mat'
    ? '재료 "' + MATERIALS[q.key].name + '" ' + q.n + '개를 가져다 달라고'
    : '마을에 "' + FURNITURE[q.key].name + '" 가구를 하나 더 놓아 달라고';
  q.text = (useChat_(userId) && askGemini_(persona_(c, { layout: layout }),
    '친구에게 ' + what + ' 부탁해줘. 물건 이름과 개수는 바꾸지 말고, 왜 필요한지 네 성격에 맞는 엉뚱하거나 귀여운 이유를 붙여서 2문장 이내로 말해.', false)) ||
    (q.kind === 'mat' ? MATERIALS[q.key].name + ' ' + q.n + '개만 구해줄 수 있을까?' : '마을에 ' + josa_(FURNITURE[q.key].name, '이', '가') + ' 하나 더 있으면 좋겠어.');
  return mutate_(userId, function (u) {
    if (!questView_(u, c.charId).can) fail_('CONFLICT', '이미 부탁을 받았어요.');
    setQuest_(u, c.charId, q);
  });
}

function doneQuest_(userId, req) {
  const c = needResident_(needUser_(userId), req.charId);
  const reward = randomMats_(3);
  add_(reward, 'star', 1);
  let q;
  let close = false;
  const result = mutate_(userId, function (user) {
    const v = questView_(user, c.charId);
    if (!v.active) fail_('NO_QUEST', '받은 부탁이 없어요.');
    if (!v.ready) fail_('NOT_ENOUGH', '아직 다 준비되지 않았어요.');
    q = v;
    if (v.kind === 'mat') {
      const cost = {};
      cost[v.key] = v.n;
      pay_(user, cost);
    }
    give_(user, reward);
    bump_(user, 'quest', 1);
    close = addBond_(user, c.charId, RULES.bondQuest, false);
    setQuest_(user, c.charId, { wait: Date.now() + RULES.questMinutes * 60000 });
  });
  const name = q.kind === 'mat' ? MATERIALS[q.key].name : FURNITURE[q.key].name;
  const text = (useChat_(userId) && askGemini_(persona_(c, result.state.village),
    '친구가 네 부탁을 들어줬어. 네가 했던 부탁: "' + q.text + '"\n받은 것: ' + name +
    '\n그걸로 무엇을 했고 어떤 일이 있었는지, 추억 일기처럼 네 말투로 3문장으로 말해줘.', false)) ||
    '친구 덕분에 ' + josa_(name, '을', '를') + ' 얻었다. 오래 기억하고 싶은 날이다.';
  const title = c.name + '의 부탁: ' + name;
  saveMemory_(userId, 'q:' + Utilities.getUuid(), c.charId, title, text);
  result.memory = { charId: c.charId, title: title, text: text };
  result.reward = reward;
  if (close) result.secret = secret_(userId, c, result.state.village);
  return result;
}

function skipQuest_(userId, req) {
  return mutate_(userId, function (user) {
    if (!questView_(user, String(req.charId)).active) fail_('NO_QUEST', '받은 부탁이 없어요.');
    setQuest_(user, String(req.charId), { wait: Date.now() + RULES.questMinutes * 60000 });
  });
}

/** 단짝이 되면 들려주는 비밀 이야기 */
function secret_(userId, c, village) {
  const text = askGemini_(persona_(c, village),
    '친구와 단짝이 됐어. 지금까지 아무에게도 말하지 않은 너의 귀엽고 따뜻한 비밀이나 꿈을 4문장으로 털어놓아줘.', false) ||
    '사실은 말이야... 이 마을에 와서 처음으로, 매일 아침이 기다려져.';
  const title = c.name + '의 비밀 이야기';
  saveMemory_(userId, 's:' + c.charId, c.charId, title, text);
  return { charId: c.charId, title: title, text: text };
}
function saveMemory_(userId, key, charId, title, text) {
  locked_(function () {
    append_('collection', { userId: userId, type: 'memory', key: key, charId: charId, title: title, text: text, createdAt: now_() });
  });
}

// ── 도감
function dex_(userId) {
  const user = needUser_(userId);
  const chars = characters_();
  const furn = parse_(user.furn);
  const seen = parse_(user.stats).seen || {};
  const mats = parse_(user.mats);
  const got = badgesOf_(user);
  const furniture = Object.keys(FURNITURE).map(function (key) { return { key: key, got: !!furn[key] }; });
  const materials = Object.keys(MATERIALS).map(function (key) { return { key: key, got: !!(seen[key] || mats[key]) }; });
  const residents = residents_(user, chars).map(function (r, i) {
    if (!r.here) return r;
    r.bond = bondView_(user, r.charId);
    r.favorite = r.bond.level >= 1 && has_(FURNITURE, chars[i].favorite) ? FURNITURE[chars[i].favorite].name : '';
    return r;
  });
  const badges = Object.keys(BADGES).map(function (key) {
    const b = BADGES[key];
    const guest = chars.some(function (c) { return c.unlock === 'badge:' + key; });
    return { key: key, name: b.name, hint: b.hint, got: !!got[key], now: Math.min(b.goal, badgeCount_(user, b.stat)), goal: b.goal,
      reward: b.gift ? FURNITURE[b.gift].name : guest ? '새 주민' : '' };
  });
  const all = furniture.concat(materials, badges);
  return {
    furniture: furniture, materials: materials, residents: residents, badges: badges,
    // 예전 7일 게임의 추억은 빼고 보여준다
    memories: readAll_('collection').filter(function (x) {
      return x.userId === userId && x.type === 'memory' && /^[qst]:/.test(x.key);
    }).reverse().slice(0, 50).map(function (x) { return { charId: x.charId, title: x.title, text: x.text, date: x.createdAt.slice(0, 10) }; }),
    progress: {
      got: all.filter(function (x) { return x.got; }).length + residents.filter(function (r) { return r.here; }).length,
      total: all.length + residents.length,
    },
  };
}

/** 가구 크기가 바뀌어 겹치거나 땅을 벗어난 것은 가방으로 돌려놓는다 */
function tidy_(layout, size) {
  const taken = {};
  return layout.filter(function (it) {
    const f = FURNITURE[it.key];
    if (!f || it.x + f.w > size || it.y + f.d > size) return false;
    const spots = [];
    for (let i = it.x; i < it.x + f.w; i++) for (let j = it.y; j < it.y + f.d; j++) spots.push(i + ',' + j);
    if (spots.some(function (s) { return taken[s]; })) return false;
    spots.forEach(function (s) { taken[s] = true; });
    return true;
  });
}

/** 가진 가구만, 땅 안에, 겹치지 않게 놓였는지 확인 */
function checkLayout_(input, size, furn) {
  if (!Array.isArray(input) || input.length > size * size) fail_('BAD_LAYOUT', '배치를 저장할 수 없어요.');
  const taken = {};
  const used = {};
  return input.map(function (it) {
    if (!it || !has_(FURNITURE, it.key)) fail_('BAD_LAYOUT', '없는 가구가 있어요.');
    const f = FURNITURE[it.key];
    const x = Number(it.x);
    const y = Number(it.y);
    if (Math.floor(x) !== x || Math.floor(y) !== y || x < 0 || y < 0 || x + f.w > size || y + f.d > size) {
      fail_('BAD_LAYOUT', '땅 밖에는 놓을 수 없어요.');
    }
    add_(used, it.key, 1);
    if (used[it.key] > (furn[it.key] || 0)) fail_('BAD_LAYOUT', '가진 것보다 많이 놓았어요.');
    for (let i = x; i < x + f.w; i++) {
      for (let j = y; j < y + f.d; j++) {
        if (taken[i + ',' + j]) fail_('BAD_LAYOUT', '가구가 서로 겹쳐요.');
        taken[i + ',' + j] = true;
      }
    }
    return { key: it.key, x: x, y: y };
  });
}
function count_(layout) {
  const n = {};
  layout.forEach(function (it) { add_(n, it.key, 1); });
  return n;
}

function talk_(userId, req) {
  const message = clean_(req.message, RULES.chatMax);
  if (!message) fail_('BAD_INPUT', '할 말을 적어주세요.');
  const user = needUser_(userId);
  const c = needResident_(user, req.charId);
  const village = { layout: JSON.parse(user.layout) };
  if (!useChat_(userId)) fail_('CHAT_LIMIT', '오늘은 이야기를 많이 나눴어요. 내일 또 얘기해요.');
  const room = userId + ':' + c.charId;
  const history = readAll_('chat_logs').filter(function (x) { return x.runId === room; }).slice(-10)
    .map(function (x) { return (x.role === 'user' ? '친구: ' : c.name + ': ') + x.text; }).join('\n');
  const reply = askGemini_(persona_(c, village),
    '지금 사이: ' + bondView_(user, c.charId).name + '\n[지난 대화]\n' + (history || '없음') + '\n\n[방금 친구가 한 말]\n' + message +
    '\n\n' + c.name + '의 대답만 1~3문장으로 써줘.', false);
  if (!reply) return { line: '(' + josa_(c.name, '이', '가') + ' 고개를 끄덕이며 귀 기울이고 있다.)' };
  locked_(function () {
    append_('chat_logs', { runId: room, userId: userId, role: 'user', text: message, createdAt: now_() });
    append_('chat_logs', { runId: room, userId: userId, role: 'character', text: reply, createdAt: now_() });
  });
  let close = false;
  const result = mutate_(userId, function (u) { close = addBond_(u, c.charId, RULES.bondTalk, true); });
  result.line = reply;
  if (close) result.secret = secret_(userId, c, village);
  return result;
}

/** 하루 AI 사용 횟수를 센다. 한도를 넘으면 false */
function useChat_(userId) {
  const cache = CacheService.getScriptCache();
  const key = 'c_' + today_() + userId;
  const used = Number(cache.get(key)) || 0;
  if (used >= RULES.chatPerDay) return false;
  cache.put(key, String(used + 1), 21600);
  return true;
}

// ───────────── 6. 이웃 ─────────────

function neighbors_(userId) {
  const today = today_();
  const cheered = {};
  readAll_('cheers').forEach(function (x) { if (x.fromUser === userId && x.date === today) cheered[x.toUser] = true; });
  return {
    list: readAll_('users').filter(function (u) { return u.code; }).map(function (u) {
      // 이메일과 userId는 밖으로 내보내지 않는다
      return { code: u.code, nickname: u.nickname, comfort: comfort_(JSON.parse(u.layout)), cheers: u.cheers,
        me: u.userId === userId, cheered: !!cheered[u.userId] };
    }).sort(function (a, b) { return b.comfort - a.comfort || b.cheers - a.cheers; }).slice(0, 30),
  };
}

function visit_(userId, req) {
  const u = findCode_(req.code);
  const layout = JSON.parse(u.layout);
  return {
    code: u.code, nickname: u.nickname, cheers: u.cheers,
    village: { size: RULES.landSizes[u.land], layout: layout, comfort: comfort_(layout) },
    residents: residents_(u, characters_()).filter(function (r) { return r.here; }),
    left: socialLeft_(userId, u.userId),
  };
}

function cheer_(userId, req) {
  let cheers = 0;
  locked_(function () {
    const u = findCode_(req.code);
    if (u.userId === userId) fail_('BAD_INPUT', '내 마을은 응원할 수 없어요.');
    const today = today_();
    const done = readAll_('cheers').some(function (x) {
      return x.fromUser === userId && x.toUser === u.userId && x.date === today;
    });
    if (done) fail_('ALREADY', '오늘은 이미 응원했어요. 내일 또 와주세요.');
    append_('cheers', { fromUser: userId, toUser: u.userId, date: today });
    u.cheers += 1;
    cheers = u.cheers;
    tell_('cheer', userId, u, {});
    update_('users', u);
    npcReply_('cheer', userId, u);
  });
  const result = mutate_(userId, function (user) { bump_(user, 'cheer', 1); });
  result.cheers = cheers;
  return result;
}

/** 상대의 소식함에 남긴다. 상대(u)의 저장은 부른 쪽에서 한다 */
function tell_(type, fromId, u, data) {
  append_('social', { type: type, fromUser: fromId, toUser: u.userId, data: JSON.stringify(data), date: today_(), createdAt: now_() });
  u.unread += 1;
}

function socialLeft_(userId, targetId) {
  const today = today_();
  const mine = readAll_('social').filter(function (x) { return x.fromUser === userId && x.date === today; });
  const trips = mine.filter(function (x) { return x.type === 'trip'; });
  return {
    gifts: Math.max(0, RULES.giftsPerDay - mine.filter(function (x) { return x.type === 'gift'; }).length),
    trips: trips.some(function (x) { return x.toUser === targetId; }) ? 0 : Math.max(0, RULES.tripsPerDay - trips.length),
    giftMax: RULES.giftMax,
  };
}

/** 안내용 마을(NPC)은 응원과 선물에 바로 답례한다 */
function npcReply_(type, userId, npc, me) {
  if (npc.userId.indexOf('npc-') !== 0) return;
  const user = me || needUser_(userId);
  if (type === 'gift') {
    const found = randomMats_(1);
    const key = Object.keys(found)[0];
    const reply = {};
    reply[key] = 2;
    give_(user, reply);
    tell_('gift', npc.userId, user, { key: key, n: 2 });
  } else {
    tell_('cheer', npc.userId, user, {});
    user.cheers += 1;
  }
  if (!me) update_('users', user);
}

/** 재료 선물 */
function gift_(userId, req) {
  const n = Number(req.n);
  if (!has_(MATERIALS, req.key) || Math.floor(n) !== n || n < 1 || n > RULES.giftMax) fail_('BAD_INPUT', '선물을 다시 골라주세요.');
  const result = mutate_(userId, function (user) {
    const u = findCode_(req.code);
    if (u.userId === userId) fail_('BAD_INPUT', '내 마을에는 선물할 수 없어요.');
    if (!socialLeft_(userId, u.userId).gifts) fail_('LIMIT', '오늘 보낼 수 있는 선물을 다 보냈어요.');
    const cost = {};
    cost[req.key] = n;
    pay_(user, cost);
    give_(u, cost);
    tell_('gift', userId, u, { key: req.key, n: n });
    update_('users', u);
    bump_(user, 'gift', 1);
    npcReply_('gift', userId, u, user);
  });
  result.left = socialLeft_(userId, findCode_(req.code).userId);
  return result;
}

/** 내 주민이 이웃 마을에 놀러 간다. Gemini가 쓴 이야기가 두 마을의 도감에 모두 남는다 */
function trip_(userId, req) {
  const u = findCode_(req.code);
  if (u.userId === userId) fail_('BAD_INPUT', '이웃 마을을 골라주세요.');
  const c = needResident_(needUser_(userId), req.charId);
  if (!socialLeft_(userId, u.userId).trips) fail_('LIMIT', '오늘은 이 마을에 더 나들이를 보낼 수 없어요.');
  const hosts = residents_(u, characters_()).filter(function (r) { return r.here; });
  const others = hosts.filter(function (r) { return r.charId !== c.charId; });
  if (!hosts.length) fail_('BAD_INPUT', '아직 그 마을에는 주민이 없어요.');
  const hostView = pick_(others.length ? others : hosts);
  const h = findCharacter_(hostView.charId);
  const things = Object.keys(count_(JSON.parse(u.layout))).map(function (key) { return FURNITURE[key].name; }).join(', ');
  const twin = h.charId === c.charId;
  const text = (useChat_(userId) && askGemini_(
    '너는 전체 이용가 마을 꾸미기 게임 "스타네스트"의 이야기 작가야. 연애, 선정적, 폭력적인 내용 없이 따뜻하고 유쾌한 이야기를 한국어로 써.',
    c.name + ' (성격: ' + c.personality + ' / 말투: ' + c.speech + ')이(가) 이웃 마을에 놀러 가서 ' +
    (twin ? '자기와 꼭 닮은 주민' : h.name + ' (성격: ' + h.personality + ' / 말투: ' + h.speech + ')') + '을(를) 만났어.\n그 마을에 있는 것: ' + (things || '넓은 풀밭') +
    '.\n둘 사이에 일어난 작은 사건을 4~5문장으로 써줘. 각자의 말투가 드러나는 짧은 대사를 하나씩 넣고, 그 마을에 있는 물건을 하나 이상 등장시켜. 제목 없이 이야기만 써.', false)) ||
    josa_(c.name, '은', '는') + ' 이웃 마을에서 ' + (twin ? '자신과 꼭 닮은 주민' : josa_(h.name, '을', '를')) + ' 만났다. 둘은 해가 질 때까지 마을을 구경하고, 다음에 또 만나기로 약속했다.';

  const id = Utilities.getUuid();
  let nickname = '';
  const result = mutate_(userId, function (user) {
    const t = findCode_(req.code);
    if (!socialLeft_(userId, t.userId).trips) fail_('LIMIT', '이미 나들이를 다녀왔어요.');
    nickname = user.nickname;
    const save = function (owner, charId, title) {
      append_('collection', { userId: owner, type: 'memory', key: 't:' + id, charId: charId, title: title, text: text, createdAt: now_() });
    };
    save(userId, c.charId, c.name + '의 나들이: ' + t.nickname + '의 마을');
    save(t.userId, h.charId, nickname + '네 ' + josa_(c.name, '이', '가') + ' 놀러 온 날');
    tell_('trip', userId, t, { name: c.name, host: h.name });
    update_('users', t);
    bump_(user, 'trip', 1);
    addBond_(user, c.charId, RULES.bondTrip, false);
  });
  result.memory = { charId: c.charId, title: c.name + '의 나들이', text: text, friend: hostView };
  result.left = socialLeft_(userId, u.userId);
  return result;
}

/** 소식함. 열면 모두 읽은 것으로 바뀐다 */
function news_(userId) {
  const users = {};
  readAll_('users').forEach(function (u) { users[u.userId] = u; });
  const list = readAll_('social').filter(function (x) { return x.toUser === userId && users[x.fromUser]; }).reverse().slice(0, 30)
    .map(function (x) {
      return { type: x.type, nickname: users[x.fromUser].nickname, code: users[x.fromUser].code, data: JSON.parse(x.data), at: x.createdAt.slice(5, 16) };
    });
  const unread = users[userId] ? users[userId].unread : 0;
  if (unread) {
    locked_(function () {
      const user = needUser_(userId);
      user.unread = Math.max(0, user.unread - unread);
      update_('users', user);
    });
  }
  return { list: list, fresh: unread };
}

function findCode_(code) {
  const u = code && readAll_('users').filter(function (x) { return x.code === String(code); })[0];
  if (!u) fail_('BAD_INPUT', '마을을 찾을 수 없어요.');
  return u;
}

// ───────────── 7. Gemini ─────────────

function persona_(c, village) {
  const n = count_(village.layout);
  const things = Object.keys(n).map(function (key) { return FURNITURE[key].name + ' ' + n[key] + '개'; }).join(', ');
  return '너는 마을 꾸미기 게임 "스타네스트"의 주민 "' + c.name + '"야. 작은 판타지 마을에서 살고 있어.\n' +
    '성격: ' + c.personality + '\n말투: ' + c.speech + ' (이 말투를 처음부터 끝까지 똑같이 지켜)\n' +
    '지금 마을에 있는 것: ' + (things || '아직 아무것도 없음') + '. 없는 물건이 있다고 말하지 마.\n' +
    '규칙: 한국어로만 말하고 짧게 답해. 전체 이용가 게임이니 연애, 선정적, 폭력적인 내용은 피하고 자연스럽게 다른 얘기로 돌려. ' +
    '상대는 이 마을을 가꾸는 친구야. 재료나 점수를 줄 수 있다고 말하지 마. ' +
    '상대가 정말로 많이 힘들거나 위험해 보이면 역할극을 멈추고, 가까운 사람이나 상담전화 109에 도움을 받으라고 따뜻하게 말해.';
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
function needUser_(userId) {
  const user = findUser_(userId);
  if (!user || !user.code) fail_('AUTH', '다시 로그인해주세요.');
  user.layout = JSON.stringify(tidy_(JSON.parse(user.layout), RULES.landSizes[user.land]));
  return user;
}
function characters_() {
  return readAll_('characters').filter(function (c) { return c.enabled.toUpperCase() === 'TRUE'; });
}
function findCharacter_(charId) {
  const c = readAll_('characters').filter(function (x) { return x.charId === charId; })[0];
  if (!c) fail_('CONFIG', '캐릭터를 찾을 수 없어요: ' + charId);
  return c;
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
function has_(obj, key) { return Object.prototype.hasOwnProperty.call(obj, String(key)); }
function add_(obj, key, n) { obj[key] = (obj[key] || 0) + n; }
function clean_(text, max) {
  return String(text === undefined || text === null ? '' : text).replace(/\s+/g, ' ').replace(/^[\s=+]+/, '').trim().slice(0, max);
}
/** 받침에 맞는 조사 붙이기 */
function josa_(word, withFinal, without) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (code >= 0 && code < 11172 && code % 28 ? withFinal : without);
}
function pick_(list) { return list[Math.floor(Math.random() * list.length)]; }
function prop_(name) { return PropertiesService.getScriptProperties().getProperty(name); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function yesterday_() { return Utilities.formatDate(new Date(Date.now() - 86400000), TZ, 'yyyy-MM-dd'); }
