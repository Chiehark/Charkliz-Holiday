const DAY = 86400000
const OFFSET = 8 * 3600000

// Beijing dates from 2023 onwards use UTC+08 throughout the year.
export function elapsed(since, now = Date.now()) {
  const today = Math.floor((now + OFFSET) / DAY)
  return Math.max(0, today - Date.parse(since) / DAY)
}

export function nextDay(now = Date.now()) {
  return DAY - (now + OFFSET) % DAY
}
