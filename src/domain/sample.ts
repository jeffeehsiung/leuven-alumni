/**
 * 示例名片：还没人报名时，E-Card 页展示这张，让人一眼看懂名片长什么样。
 * 不写入任何 store，也不参与匹配——只是一个静态样板。
 */
import type { Participant } from './models'

export const SAMPLE_PERSON: Participant = {
  personId: '',
  id: 'sample-person' as Participant['id'],
  code: 'L-000' as Participant['code'],
  name: 'Wei Zhang',
  cohort: '2012',
  program: '计算机科学',
  title: '算法工程师',
  company: '某科技公司',
  companyStage: '大型企业',
  isFounder: false,
  hasStartupIdea: false,
  startupIdeaNote: '',
  city: '上海',
  industry: '人工智能/数据',
  keywords: ['推荐系统', 'LLM 应用'],
  interests: {
    bizCollab: ['技术合作', '客户引荐'],
    bizEvent: ['技术沙龙'],
    socialCollab: ['学术交流'],
    socialEvent: ['徒步 / 跑步'],
  },
  needTypes: ['找技术伙伴'],
  needText: '在找做推荐系统落地的伙伴，可以一起做 POC',
  contact: '',
  email: '',
  wechat: '',
  consent: {
    publishIndustry: true,
    publishContact: false,
    publishCompany: true,
  },
  contrib: {
    types: ['技术咨询', '行业资源引荐'],
    note: '可以帮忙看推荐系统架构，也能对接几家大厂的算法团队',
    form: '无偿帮忙',
  },
  kids: 0,
  dietary: '无特殊要求',
  registeredAt: '2027-01-01T00:00:00.000Z',
  checkedInAt: null,
  status: 'confirmed',
}
