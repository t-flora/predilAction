// Quick add reads these date expressions. A number that could mean something else needs a clear signal:
// "on the 24th" is a date, but "finish 3rd", "the 2nd draft", "1/2" and "24/7" stay in the title.
const datePattern = (() => {
  const weekday = '(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)'
  const notMay = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?'
  const month = `(?:may|${notMay})`, year = String.raw`,?\s+\d{4}`
  const dayNumber = '(?:3[01]|[12]\\d|0?[1-9])', ordinal = dayNumber+'(?:st|nd|rd|th)'
  const slash = '(?:1[0-2]|0?[1-9])/', count = '(?:\\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten)'
  const units = '(?:days?|weeks?|months?|years?)'
  // "3 dec 5" is a 3 followed by December 5. "3 dec 5pm" is December 3.
  const notMonthFirst = String.raw`(?!\s+\d{1,2}(?![\d:%]|\s*[ap]m))`
  // Without "on" or "by", "the 24th" has to end the phrase or lead into a time, tag, odds or a word like "for".
  const phraseEnds = String.raw`(?=\s*(?:$|[?!,;.])|\s+(?:[#@%~\d]|(?:at|by|for|with|before|after|noon|midnight|p[1-4])(?!\S)))`
  const notRank = String.raw`(?!\s+(?:of|floor|try|tries|attempt|time|draft|version|round|place|day|week|month|year|quarter|half|page|chapter|section|row|item|question|call|meeting|birthday|anniversary|street|st|ave|avenue|century|percentile|grade|edition|iteration|pass|run|one)s?(?!\p{L}))`
  const anywhere = [
    '(?:the\\s+)?day\\s+after\\s+tomorrow|today|tonight|tomorrow|tom|tod',
    String.raw`(?:${weekday},?\s+)?(?:${[
      String.raw`\d{4}-\d\d-\d\d`,
      String.raw`${month}\s+(?:the\s+)?\d{1,2}(?:st|nd|rd|th)?(?:${year})?`,
      String.raw`(?:the\s+)?${ordinal}(?:\s+of\s+${month}(?:${year})?|\s+may${year}|\s+(?:${notMay})(?:${year})?)`,
      String.raw`${dayNumber}\s+(?:may${year}|(?:${notMay})(?:${year}|${notMonthFirst}))`,
      String.raw`${slash}${dayNumber}/(?:\d{4}|\d\d)`,
      String.raw`${slash}(?:3[01]|2\d|1[3-9])`
    ].join('|')})`,
    String.raw`${weekday},?\s+(?:the\s+)?${ordinal}${notRank}`,
    String.raw`(?:the\s+)?${ordinal}(?:\s+of)?\s+(?:this|next)\s+month`,
    String.raw`the\s+${ordinal}${phraseEnds}`,
    String.raw`(?:(?:next|this)\s+)?${weekday}`,
    String.raw`(?:with)?in\s+${count}\s+${units}(?!\s+of(?!\S))`,
    String.raw`${count}\s+${units}\s+from\s+(?:now|today)`,
    String.raw`(?:at\s+)?(?:the\s+)?end\s+of\s+(?:(?:the|this|next)\s+)?(?:day|week|month|year)`,
    String.raw`(?:at\s+)?(?:the\s+)?end\s+of\s+${month}(?:\s+\d{4})?`,
    'eod|eow|eom|eoy'
  ].join('|')
  const afterOnOrBy = [
    String.raw`(?:the\s+)?${ordinal}\s+may`,
    String.raw`${dayNumber}\s+may${notMonthFirst}`,
    String.raw`(?:the\s+)?${ordinal}${notRank}`,
    slash+dayNumber
  ].join('|')
  // The longer readings come first, and every one has to end where a word ends.
  const wordEnds = '(?=$|[\\s?!,;.])'
  return String.raw`(?:(?:by|on)\s+(?:${afterOnOrBy})${wordEnds}|(?:(?:by|on)\s+)?(?:${anywhere})${wordEnds})`
})()

const ymd = (y, m, d) => `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`
const lastOfMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate()
// Moves today by whole months. January 31 plus one month is the last day of February.
function monthsAhead(n, on = Number(date(0).slice(8))) {
  const at = new Date(Date.UTC(+date(0).slice(0,4), +date(0).slice(5,7) - 1 + n, 1)), y = at.getUTCFullYear(), m = at.getUTCMonth() + 1
  return ymd(y, m, Math.min(on, lastOfMonth(y, m)))
}

// Returns the date for text that datePattern matched. The date may not exist, such as February 30.
// Without a year or month, it is the next such date, counting today.
function parseDay(text) {
  let s = text.toLowerCase().replace(/\s+/g,' ').replace(/^(?:by|on) /,'')
  const today = date(0), thisYear = +today.slice(0,4), weekdayToday = new Date(today).getUTCDay()
  if (s.endsWith('day after tomorrow')) return date(2)
  if (/^tom/.test(s)) return date(1)
  if (/^to/.test(s)) return date(0)

  const end = s.match(/^(?:at )?(?:the )?end of (?:(the|this|next) )?([a-z]+)(?: (\d{4}))?$/) ?? (/^eo[dwmy]$/.test(s) && [s, '', {d:'day',w:'week',m:'month',y:'year'}[s[2]]])
  if (end) {
    const [, which, unit, year] = end, next = Number(which === 'next')
    if (unit === 'day') return date(next)
    if (unit === 'week') return date((7 - weekdayToday) % 7 + 7*next) // Weeks end on Sunday.
    if (unit === 'month') return monthsAhead(next, 31)
    if (unit === 'year') return ymd(thisYear + next, 12, 31)
    const m = monthNames.indexOf(unit.slice(0,3)) + 1, y = +(year ?? thisYear + Number(m < +today.slice(5,7)))
    return ymd(y, m, lastOfMonth(y, m))
  }

  const ahead = s.match(/^(?:(?:with)?in )?(\d+|[a-z]+) (day|week|month|year)s?(?: from (?:now|today))?$/)
  if (ahead) {
    const n = /^\d/.test(ahead[1]) ? Number(ahead[1]) : Math.max(1, 'a one two three four five six seven eight nine ten'.split(' ').indexOf(ahead[1]))
    return {day:() => date(n), week:() => date(7*n), month:() => monthsAhead(n), year:() => monthsAhead(12*n)}[ahead[2]]()
  }

  const named = weekdays.findIndex(w => w.startsWith(s.replace(/^(?:next|this) /,'').slice(0,3)))
  // A number after the weekday decides the date: "Thursday the 24th" is the 24th.
  if (named >= 0 && !/\d/.test(s)) return date((named - weekdayToday + 7) % 7 || (s.startsWith('next ') ? 7 : 0))
  if (named >= 0) s = s.replace(/^[a-z]+,? /,'')
  s = s.replace(/^the /,'')
  if (/^\d{4}-/.test(s)) return s

  const relative = s.match(/^(\d+)[a-z]+(?: of)? (this|next) month$/)
  if (relative) return monthsAhead(Number(relative[2] === 'next'), 1).slice(0,8) + relative[1].padStart(2,'0')
  const onlyDay = s.match(/^(\d+)(?:st|nd|rd|th)$/)
  if (onlyDay) {
    const on = Number(onlyDay[1])
    for (let n = 0; ; n++) {
      const d = monthsAhead(n, on)
      if (d >= today && +d.slice(8) === on) return d // Skips months without a 31st.
    }
  }

  const numbers = s.match(/\d+/g), name = s.match(/[a-z]{3,}/g)?.map(w => monthNames.indexOf(w.slice(0,3)) + 1).find(Boolean)
  const [m, d, year] = name ? [name, ...numbers] : numbers
  const y = year ? +(year.length === 2 ? '20'+year : year) : thisYear + Number(ymd(thisYear, m, d) < today)
  return ymd(y, m, d)
}
