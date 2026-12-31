// API 문서에 보여줄 내용. Code.gs의 기능과 함께 고친다
// kind: read 조회 / write 변경 / ai Gemini 사용, params: [이름, 설명, 입력 방식]
const CHAR = ['charId', '우리 마을 주민', 'resident']
const CODE = ['code', '이웃 마을의 공개 번호', 'neighbor']
const CHANGED = [['state', '바뀐 뒤의 내 마을 전체'], ['events', '새로 달성한 업적과 이사 온 주민']]

export const GROUPS = [
  ['로그인', '구글 계정을 확인하고 출입증을 준다', [
    { action: 'ping', method: 'GET', kind: 'read', name: '서버 상태 확인', open: true, params: [], out: [['message', '서버 인사말'], ['version', '서버 버전'], ['time', '서버 시각']] },
    { action: 'login', kind: 'write', name: '구글 소셜 로그인', open: true, manual: '구글 버튼을 눌러야 받을 수 있는 값이라 여기서는 실행할 수 없어요. 게임 첫 화면에서 로그인해 주세요.',
      params: [['idToken', '구글이 발급한 로그인 증명', 'text']], out: [['token', '6시간 동안 쓰는 출입증'], ['user, village, ...', 'state와 같은 내 마을 전체']] },
    { action: 'devLogin', kind: 'write', name: '테스트 계정 로그인 (개발용)', open: true, manual: '개발할 때만 쓰는 기능이에요. 서버의 DEV_MODE 설정이 켜져 있을 때만 되고, 게임 첫 화면의 테스트 계정 버튼이 사용해요.',
      params: [], out: [['token', '6시간 동안 쓰는 출입증'], ['user, village, ...', 'state와 같은 내 마을 전체']] },
    { action: 'nickname', kind: 'write', name: '닉네임 바꾸기', params: [['nickname', '2~12자', 'text']], out: [['user, village, ...', 'state와 같은 내 마을 전체']] },
  ]],
  ['마을', '내 마을을 보고 꾸민다', [
    { action: 'state', kind: 'read', name: '내 마을 전체 보기', params: [], out: [['user', '닉네임, 연속 출석, 받은 응원, 안 읽은 소식'], ['village', '땅 크기, 가구 배치, 꾸밈 점수'], ['mats, furn', '가진 재료와 가구'], ['energy', '기운'], ['residents', '주민과 친한 정도, 부탁'], ['badges', '업적 개수'], ['catalog', '재료와 가구 목록']] },
    { action: 'saveLayout', kind: 'ai', name: '가구 배치 저장', params: [['layout', '가구 이름(key)과 놓을 칸(x, y)의 목록', 'layout']], out: [...CHANGED, ['comment', '새 가구를 본 주민의 한마디']] },
    { action: 'expand', kind: 'write', name: '땅 넓히기', params: [], out: CHANGED },
  ]],
  ['채집과 제작', '재료를 모아 가구를 만든다', [
    { action: 'gather', kind: 'write', name: '채집하기 (기운 1 사용)', params: [['quality', '타이밍 결과. great 대성공 3개, good 성공 2개, miss 실패 1개', [['good', '성공'], ['great', '대성공'], ['miss', '실패']]], ['node', '채집할 곳. rock 광석, tree 나무, bush 꽃덤불, log 통나무', [['rock', '광석'], ['tree', '나무'], ['bush', '꽃덤불'], ['log', '통나무']]]], out: [['found', '얻은 재료'], ...CHANGED] },
    { action: 'craft', kind: 'write', name: '가구 만들기', params: [['key', '만들 가구 (state의 catalog.furniture 중 cost가 있는 것)', 'craft']], out: CHANGED },
  ]],
  ['AI 주민', 'Gemini가 주민의 말을 쓴다', [
    { action: 'talk', kind: 'ai', name: '주민과 대화하기', params: [CHAR, ['message', '할 말, 200자까지', 'text']], out: [['line', '주민의 대답']] },
    { action: 'askQuest', kind: 'ai', name: '부탁 받기', params: [CHAR], out: CHANGED },
    { action: 'doneQuest', kind: 'ai', name: '부탁 들어주기', params: [CHAR], out: [['memory', '도감에 남는 추억'], ['reward', '받은 재료'], ...CHANGED] },
    { action: 'skipQuest', kind: 'write', name: '부탁 넘기기', params: [CHAR], out: CHANGED },
  ]],
  ['이웃', '다른 유저와 교류한다', [
    { action: 'neighbors', kind: 'read', name: '이웃 마을 목록', params: [], out: [['list', '공개 번호, 닉네임, 꾸밈 점수, 응원 수, 내 마을인지, 오늘 응원했는지']] },
    { action: 'visit', kind: 'read', name: '이웃 마을 구경하기', params: [CODE], out: [['code, nickname, cheers', '이웃의 공개 번호, 닉네임, 받은 응원 수'], ['village', '이웃의 땅과 가구 배치'], ['residents', '이웃 마을 주민'], ['left', '오늘 남은 선물과 나들이 횟수, 한 번에 보낼 수 있는 재료 수']] },
    { action: 'cheer', kind: 'write', name: '응원하기 (하루 한 번)', params: [CODE], out: [['cheers', '이웃이 받은 응원 수'], ...CHANGED] },
    { action: 'gift', kind: 'write', name: '재료 선물하기 (하루 3번)', params: [CODE, ['key', '보낼 재료. wood, leaf, stone, flower, star', 'mat'], ['n', '개수, 1~5개', 'number']], out: [['left', '오늘 남은 횟수'], ...CHANGED] },
    { action: 'trip', kind: 'ai', name: '주민 나들이 보내기 (하루 3번)', params: [CODE, CHAR], out: [['memory', '두 마을 도감에 남는 이야기'], ['left', '오늘 남은 횟수'], ...CHANGED] },
  ]],
  ['기록', '모은 추억과 소식을 본다', [
    { action: 'dex', kind: 'read', name: '도감 보기', params: [], out: [['memories', '주민과 쌓은 추억'], ['residents', '만난 주민과 친한 정도'], ['badges', '업적과 진행 정도'], ['furniture, materials', '모아 본 가구와 재료'], ['progress', '도감을 채운 정도']] },
    { action: 'news', kind: 'read', name: '소식함 보기 (읽음 처리)', params: [], out: [['list', '받은 응원, 선물, 나들이'], ['fresh', '새로 온 소식 수']] },
  ]],
]

// 구글 시트의 구조: Code.gs의 SHEETS와 속성이 똑같아야 한다
export const SHEETS = [
  ['users', '유저 한 명이 한 줄', [
    ['userId', '유저 번호 (구글 계정 고유번호), 기본키'], ['email', '구글 이메일'], ['nickname', '게임 속 이름'], ['createdAt', '가입한 시각'], ['lastLogin', '마지막 접속일'], ['streak', '연속 출석 일수'],
    ['clears', '예전 7일 게임을 끝낸 횟수, 지금은 쓰지 않음'], ['code', '이웃에게 보여주는 공개 번호'], ['land', '땅 넓이 단계 (0, 1, 2)'], ['mats', '가진 재료 개수'], ['furn', '가진 가구 개수'], ['layout', '가구를 놓은 위치'],
    ['energy', '채집 기운, 최대 20'], ['energyAt', '기운을 마지막으로 계산한 시각'], ['best', '지금까지 가장 높은 꾸밈 점수, 주민이 이사 오는 기준'], ['cheers', '받은 응원 수'],
    ['stats', '활동 횟수 (부탁, 대성공, 제작, 응원, 선물, 나들이), 업적 계산에 사용'], ['badges', '달성한 업적'], ['bonds', '주민마다 친한 정도'], ['quests', '진행 중인 부탁과 다음 부탁까지 기다릴 시각'], ['unread', '안 읽은 소식 수']]],
  ['characters', '주민의 성격과 그림', [
    ['charId', '주민 번호, 기본키'], ['name', '이름'], ['personality', 'Gemini에게 알려주는 성격'], ['speech', 'Gemini에게 알려주는 말투'], ['greeting', '이사 왔을 때 하는 첫인사'],
    ['imgBasic', '기본 그림 파일'], ['imgHappy', '기쁜 표정 그림'], ['imgTired', '지친 표정 그림'], ['enabled', 'TRUE인 주민만 게임에 나옴'], ['imgSurprised', '놀란 표정 그림'], ['imgFocus', '집중한 표정 그림'],
    ['unlock', '이사 오는 조건. comfort:12는 꾸밈 점수 12점, badge:helper는 업적 달성'], ['favorite', '좋아하는 가구']]],
  ['collection', '도감에 남는 추억', [
    ['userId', '누구의 추억인지 (유저 번호)'], ['type', '종류, 추억은 memory'], ['key', '추억 번호. q: 부탁, s: 비밀 이야기, t: 나들이'], ['charId', '어느 주민과의 추억인지 (주민 번호)'], ['title', '제목'], ['text', '내용'], ['createdAt', '남긴 시각']]],
  ['chat_logs', '주민과 나눈 대화', [
    ['runId', '대화방 번호 (유저 번호 + 주민 번호)'], ['userId', '대화한 유저 번호'], ['role', '말한 사람. user 유저, character 주민'], ['text', '말한 내용'], ['createdAt', '말한 시각']]],
  ['cheers', '하루 한 번 보내는 응원', [['fromUser', '응원한 유저 번호'], ['toUser', '응원받은 유저 번호'], ['date', '응원한 날']]],
  ['social', '선물, 나들이, 응원 소식', [
    ['type', '소식 종류. cheer 응원, gift 선물, trip 나들이'], ['fromUser', '보낸 유저 번호'], ['toUser', '받은 유저 번호'], ['data', '자세한 내용 (보낸 재료와 개수, 만난 주민)'], ['date', '보낸 날, 하루 횟수를 셀 때 사용'], ['createdAt', '보낸 시각']]],
]

// Code.gs의 fail_에 쓰는 코드 전부 + 예상 못한 오류
export const ERRORS = [
  ['AUTH', '로그인하지 않았거나, 출입증이 만료됐거나, 이 앱의 구글 로그인이 아님'],
  ['BAD_INPUT', '보낸 값이 올바르지 않음 (닉네임 길이, 빈 말, 없는 마을이나 가구, 아직 안 온 주민, 내 마을에 응원이나 선물)'],
  ['BAD_LAYOUT', '가구가 겹치거나, 땅 밖에 있거나, 가진 것보다 많거나, 없는 가구임'],
  ['NO_ENERGY', '채집할 기운이 없음, 2분에 1씩 참'],
  ['NOT_ENOUGH', '재료가 모자라거나 부탁받은 것이 아직 준비되지 않음'],
  ['MAX_LAND', '이미 가장 넓은 땅임'],
  ['NOT_YET', '지금은 받을 부탁이 없음, 5분 뒤에 다시 가능'],
  ['NO_QUEST', '들어주거나 넘길 부탁이 없음'],
  ['CONFLICT', '이미 부탁을 받았음, 두 번 눌렀을 때'],
  ['ALREADY', '오늘은 이미 응원한 마을임'],
  ['LIMIT', '오늘 보낼 수 있는 선물이나 나들이를 다 씀'],
  ['CHAT_LIMIT', '오늘 AI 대화 횟수를 다 씀, 하루 60번'],
  ['BUSY', '접속이 몰려 잠시 뒤 다시 시도해야 함'],
  ['BAD_JSON', '요청이 JSON 형식이 아님'],
  ['BAD_ACTION', '없는 기능을 요청함'],
  ['FORBIDDEN', '개발 모드가 꺼져 있어 테스트 로그인을 쓸 수 없음'],
  ['CONFIG', '서버 설정이 빠짐 (구글 Client ID, 시트, 캐릭터)'],
  ['SERVER_ERROR', '예상하지 못한 서버 오류'],
]
