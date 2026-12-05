import { describe, expect, it } from 'vitest'
import { parseEventText } from './importEvent'

const poster = `BELGIAN Christmas
Let's unite all Belgians (and Belgium lovers alike) for a delicious dinner to celebrate Christmas.
THURSDAY DECEMBER 10th - 19H00-30
GIFT SHARING : MAX 100RMB !!! (play the game, bring a gift)
First Drinks and Giraff sponsored by Benelux Chamber, DAWO and AWEX
Menu (Share)
MENU 268 RMB
BEER DEALS 3*100 RMB
上海市静安区南京西路1266号上海恒隆广场商场 W104B号铺位`

// 用本地日期构造，避免 CI 的时区让「今天」落在不同的日历天
const TODAY = new Date(2026, 11, 5)

describe('parseEventText', () => {
  it('从英文海报识别出日期、时间、价格、地点', () => {
    const result = parseEventText(poster, TODAY)
    expect(result.date).toBe('2026-12-10')
    expect(result.time).toBe('19:00')
    expect(result.price).toBe('268')
    expect(result.venue).toContain('南京西路')
  })

  it('标题取含 christmas 的那一行', () => {
    const result = parseEventText(poster, TODAY)
    expect(result.title.toLowerCase()).toContain('christmas')
  })

  it('不会把「礼物上限 100RMB」当成票价', () => {
    const result = parseEventText(poster, TODAY)
    expect(result.price).not.toBe('100')
  })

  it('不会把 MAX 100RMB 当人数', () => {
    const result = parseEventText(poster, TODAY)
    expect(result.capacity).toBe(0)
  })

  it('中文日期 + 人数', () => {
    const result = parseEventText('2027 年校友晚宴\n2027年6月12日 18:30\n限 120 人\n上海虹口区某路 1 号', TODAY)
    expect(result.date).toBe('2027-06-12')
    expect(result.time).toBe('18:30')
    expect(result.capacity).toBe(120)
  })

  it('没写年份时取下一次出现的年份', () => {
    const result = parseEventText('圣诞聚餐 12月25日 19:00', new Date(2026, 11, 26))
    expect(result.date).toBe('2027-12-25')
  })

  it('空文本也不崩', () => {
    const result = parseEventText('', TODAY)
    expect(result.title).toBe('未命名活动')
    expect(result.hits).toHaveLength(0)
  })

  it('真实英文海报：Belgian Christmas', () => {
    const poster = `BELGIAN Christmas
Let's unite all Belgians (and Belgium lovers alike) for a delicious dinner to celebrate Christmas.
THURSDAY DECEMBER 10th - 19H00-22H30
GIFT SHARING: MAX 100 RMB !!! (play the game, bring a gift)
MENU 268 RMB BEER DEALS 3*100 RMB
上海市静安区南京西路1266号上海恒隆广场商场W104B号铺位`
    const result = parseEventText(poster, TODAY)
    expect(result.title).toBe('BELGIAN Christmas')
    expect(result.date).toBe('2026-12-10')
    expect(result.time).toBe('19:00')
    expect(result.price).toBe('268')
    expect(result.venue).toContain('南京西路')
    expect(result.kind).toBe('聚餐 / 派对')
    expect(result.hits.length).toBeGreaterThanOrEqual(3)
  })
})
