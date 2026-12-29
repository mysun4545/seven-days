// 받침에 맞는 조사 붙이기: josa('루나', '과', '와') -> 루나와
export const josa = (word, withFinal, without) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  return word + (code >= 0 && code < 11172 && code % 28 ? withFinal : without)
}

// 실제 시간에 맞춘 하늘
export const skyNow = () => {
  const h = new Date().getHours()
  return h < 6 || h >= 20 ? 'night' : h < 11 ? 'morning' : h < 17 ? 'noon' : 'evening'
}
