export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function readText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

export function readTextList(value: unknown, maxItems = 10, maxLength = 320): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .slice(0, maxItems)
    .map((item) => item.trim().slice(0, maxLength))
    .filter(Boolean)
}

export function readFacts(value: unknown): Array<[string, string]> {
  if (!isRecord(value)) return []

  return Object.entries(value)
    .slice(0, 20)
    .map(([key, answer]) => [readText(key, 80), readText(answer, 500)] as [string, string])
    .filter(([key, answer]) => Boolean(key && answer))
}

type FAQ = {
  keywords: string[]
  answer: string
}

export const UNKNOWN_FACT_ANSWER = '这个细节我还没有设定，不想乱编。'

export function readFAQs(value: unknown): FAQ[] {
  if (!Array.isArray(value)) return []

  return value
    .slice(0, 20)
    .flatMap((item): FAQ[] => {
      if (!isRecord(item)) return []

      const keywords = readTextList(item.keywords, 8, 80)
      const answer = readText(item.answer, 600)
      return keywords.length && answer ? [{ keywords, answer }] : []
    })
}

function normalizeQuestion(value: string): string {
  return value.toLowerCase().replace(/\s+/g, '').replace(/[，。！？、,.!?：:；;]/g, '')
}

function asksForCurrentActivity(question: string): boolean {
  return (
    /(?:现在|目前|此刻|当前|这会儿|眼下|今晚|今天).*(?:干嘛|干什么|做什么|忙什么|什么状态|忙吗|在忙吗|开会|会议|休息吗|睡觉吗|进行)/.test(
      question,
    ) ||
    /^(?:你)?(?:正在|在)(?:干嘛|干什么|做什么|忙什么|忙吗|开会|会议|休息|睡觉|进行)/.test(question)
  )
}

function asksForUnconfiguredFact(question: string): boolean {
  return /(?:叫什么|名称|店名|哪家|哪里|地点|地址|价格|多少钱|几岁|多少人|电话|邮箱|链接|哪年成立|收入多少|月薪|薪资)/.test(
    question,
  )
}

export function findCuratedAnswer(
  question: string,
  mate: Record<string, unknown>,
  { fallbackForUnknownFacts = true } = {},
): string | null {
  const normalizedQuestion = normalizeQuestion(question)
  const faqs = readFAQs(mate.faqs)
  const faq = faqs.find(({ keywords }) =>
    keywords.some((keyword) => {
      const normalizedKeyword = normalizeQuestion(keyword)
      return normalizedKeyword.length > 0 && normalizedQuestion.includes(normalizedKeyword)
    }),
  )
  if (faq) return faq.answer

  const facts = readFacts(mate.facts)
  const fact = facts.find(([key]) => normalizedQuestion.includes(normalizeQuestion(key)))
  if (fact) return fact[1]

  const activity = isRecord(mate.currentActivity) ? mate.currentActivity : null
  const activityBubble = activity ? readText(activity.bubble, 320) : ''

  if (asksForCurrentActivity(normalizedQuestion) && activityBubble) return activityBubble
  if (fallbackForUnknownFacts && asksForUnconfiguredFact(normalizedQuestion)) return UNKNOWN_FACT_ANSWER
  return null
}
