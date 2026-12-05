/**
 * Glue Up（app.glueup.cn）
 *
 * 它用的是 schema.org 微数据（itemprop），比内嵌 JSON 更稳：
 *   <meta itemprop="startDate" content="2026-12-10T19:30:00+08:00">
 *   <span itemprop="streetAddress">上海市静安区南京西路1266号...</span>
 */
import {
  emptyDraft, itempropContent, itempropText, metaContent, pickPrice, shanghaiParts, stripTags,
} from './shared.mjs'

export const glueupAdapter = {
  id: 'glueup',
  label: 'Glue Up',
  hosts: ['app.glueup.cn', 'app.glueup.com'],

  /** 时间 O(n)，空间 O(1) */
  extract(html) {
    const draft = emptyDraft()

    // og:title 常带「 | 主办方」后缀，去掉
    draft.title = metaContent(html, 'og:title').replace(/\s*\|[^|]*$/, '').trim()
    draft.summary = metaContent(html, 'description')

    const start = itempropContent(html, 'startDate')
    const end = itempropContent(html, 'endDate')
    const startParts = shanghaiParts(start)
    const endParts = shanghaiParts(end)

    const venueName = itempropText(html, 'name')
    const street = itempropText(html, 'streetAddress')
    const locality = itempropText(html, 'addressLocality')

    const venue = [venueName, street, locality].filter(Boolean).join(' · ')

    // 票价不在微数据里，从可见文本里找
    const bodyText = stripTags(html).slice(0, 200_000)

    return {
      ...draft,
      date: startParts.date,
      time: startParts.time,
      endTime: endParts.time,
      venue,
      price: pickPrice(bodyText),
    }
  },
}
