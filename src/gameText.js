// 화면에 보이는 이름과 아이콘
export const ACTIONS = [
  { type: 'train', name: '훈련', icon: '⚔️', effect: '체력 +6 · 기분 -8' },
  { type: 'study', name: '공부', icon: '📖', effect: '지능 +6 · 기분 -8' },
  { type: 'art', name: '예술', icon: '🎨', effect: '감성 +6 · 기분 -8' },
  { type: 'walk', name: '산책', icon: '🌿', effect: '기분 +12 · 아이템' },
  { type: 'chat', name: '대화', icon: '💬', effect: '기분 +8 · AI 대화' },
]
export const STATS = { hp: '체력', intel: '지능', sense: '감성', mood: '기분' }
export const ENDING_ICON = { hero: '👑', wanderer: '🎒', knight: '🛡️', mage: '🔮', bard: '🎻' }
export const ITEM_ICON = {
  map: '🗺️', stone: '💎', feather: '🕊️', key: '🗝️', shell: '🐚',
  clover: '🍀', coin: '💰', letter: '💌', gear: '⚙️', star: '⭐',
}
export const TYPE_NAME = { ending: '엔딩', item: '아이템', achievement: '업적', memory: '추억' }
export const TIMES = ['night', 'evening', 'noon', 'morning'] // 남은 행동 수 -> 시간대
export const TIME_NAME = { morning: '아침', noon: '한낮', evening: '해 질 녘', night: '밤' }

// 받침에 맞는 조사 붙이기: josa('루나', '과', '와') -> 루나와
export const josa = (word, withFinal, without) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  return word + (code >= 0 && code < 11172 && code % 28 ? withFinal : without)
}
