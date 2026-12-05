/**
 * KU Leuven 品牌色板。
 *
 * 来源：https://github.com/jeffeehsiung/kuleuven-templates（definitions.tex）
 * 那份论文/海报模板里已经把学校的标准色定义好了，这里直接沿用，
 * 不再自己调色——校友会的物料应该和学校视觉保持一致。
 */
export const KU_LEUVEN = {
  /** 主蓝，标题与正文主色 */
  blue: '#00407a',
  /** 深蓝，用于页头色块 */
  dark: '#123c75',
  /** 亮蓝，强调线与高亮 */
  bright: '#52bdec',
  /** 青蓝，辅助色 */
  bg: '#1d8db0',
  /** 极浅蓝，页面底色 */
  light: '#f0f7fa',
  green: '#007f4f',
  orange: '#bc6e00',
  yellow: '#bc8f00',
  red: '#ff4422',
  /** 微信公众号名称，海报页脚用 */
  wechat: '鲁汶华东校友会',
  /** 正文灰（模板里的正文色） */
  text: '#223040',
  muted: '#697585',
} as const
