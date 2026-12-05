/**
 * 已知活动的英文名兜底。
 *
 * /api/events 会返回 nameEn（来自 event_extras.settings），但老部署或离线时可能没有；
 * 这里保证切换器在英文模式下不会突然冒出中文。
 * 新增活动时把英文名加到这里，或者确保后台填了「活动名称（English）」。
 */
export const KNOWN_EVENT_EN: Record<string, string> = {
  '2027-shanghai': 'KU Leuven Shanghai Alumni · Annual Gathering',
  preview: 'KU Leuven Shanghai Alumni · Preview',
  demo: 'Sandbox event (demo)',
  'belgian-christmas': 'Belgian Christmas',
  'kuleuven-2026-winter': 'KU Leuven Alumni Chapter East China · Annual Gathering',
}
