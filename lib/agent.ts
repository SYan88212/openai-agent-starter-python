import type { AgentInputItem } from '@openai/agents'
import {
  Agent,
  assistant,
  extractAllTextOutput,
  setDefaultModelProvider,
  run,
  tool,
  user,
} from '@openai/agents'
import { OpenAIProvider } from '@openai/agents-openai'
import { z } from 'zod'

const gatewayApiKey =
  process.env.OPENAI_API_KEY?.trim() ||
  process.env.AI_GATEWAY_API_KEY?.trim() ||
  process.env.AL_GATEWAY_API_KEY?.trim() ||
  ''

const gatewayBaseUrl =
  process.env.OPENAI_BASE_URL?.trim() ||
  process.env.AI_GATEWAY_BASE_URL?.trim() ||
  process.env.AL_GATEWAY_BASE_URL?.trim() ||
  'https://api.openai.com/v1'

if (gatewayApiKey) {
  process.env.OPENAI_API_KEY = gatewayApiKey
}

process.env.OPENAI_BASE_URL = gatewayBaseUrl
process.env.OPENAI_AGENTS_DISABLE_TRACING = '1'

const investorSearchTool = tool({
  name: 'market_research',
  description:
    '联网搜索与副业想法相关的竞品、替代方案、价格、市场信号和需求证据。优先返回可引用的来源链接。',
  parameters: z.object({
    query: z.string().min(2).describe('要搜索的查询词，尽量明确。'),
    maxResults: z.number().int().min(3).max(8).default(5),
  }),
  execute: async ({ query, maxResults }: { query: string; maxResults?: number }) => {
    const payload = await searchMarketSignals(query, maxResults ?? 5)
    return JSON.stringify(payload, null, 2)
  },
})

function getApiKey() {
  return (
    process.env.AI_GATEWAY_API_KEY?.trim() ||
    process.env.AL_GATEWAY_API_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim() ||
    ''
  )
}

function getBaseUrl() {
  return (
    process.env.AI_GATEWAY_BASE_URL?.trim() ||
    process.env.AL_GATEWAY_BASE_URL?.trim() ||
    process.env.OPENAI_BASE_URL?.trim() ||
    'https://api.openai.com/v1'
  )
}

async function searchMarketSignals(query: string, maxResults = 5) {
  const apiKey =
    process.env.TAVILY_API_KEY?.trim() ||
    process.env.TAVILY_SEARCH_API_KEY?.trim() ||
    process.env.LLAMA_TAVILY_API_KEY?.trim() ||
    ''

  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey
        ? { Authorization: `Bearer ${apiKey}` }
        : { 'X-Tavily-Access-Mode': 'keyless' }),
    },
    body: JSON.stringify({
      query,
      max_results: maxResults,
      search_depth: 'advanced',
      include_raw_content: false,
      include_answer: true,
    }),
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Tavily search failed: ${response.status} ${text}`)
  }

  const data = (await response.json()) as {
    answer?: string
    query?: string
    results?: Array<{
      title?: string
      url?: string
      content?: string
      score?: number
      published_date?: string
    }>
  }

  return {
    query,
    answer: data.answer ?? '',
    results: (data.results ?? []).slice(0, maxResults).map((result) => ({
      title: result.title ?? 'Untitled',
      url: result.url ?? '',
      snippet: result.content ?? '',
      score: result.score ?? 0,
      publishedDate: result.published_date ?? '',
    })),
  }
}

function summarizeOfflineVerdict(
  idea: string,
  research: Awaited<ReturnType<typeof searchMarketSignals>>[],
) {
  const lowerIdea = idea.toLowerCase()
  const vagueIdea =
    idea.length < 18 ||
    /副业|项目|想法|赚钱|创业/.test(idea) ||
    (!/卖|订阅|收费|付费|会员|广告|佣金|SaaS|SaaS|服务/.test(idea) &&
      !/用户|客户|买家|人群/.test(idea))

  const amount = vagueIdea
    ? '白送都不要'
    : /独立开发者|模板|脚本|工具/.test(lowerIdea)
      ? '￥0 - ￥5,000 试错费'
      : '￥5,000 - ￥20,000 观察性下注'

  const verdict = vagueIdea
    ? '白送都不要'
    : /独立开发者|模板|脚本|工具/.test(lowerIdea)
      ? '谨慎观望'
      : '可以小额试水'

  const topResults = research
    .flatMap((item) => item.results)
    .slice(0, 4)
    .map(
      (result) =>
        `- [${result.title || '结果'}](${result.url || '#'}) ${truncateText(result.snippet || '', 220)}`,
    )
    .join('\n')

  const improvementNotes = vagueIdea
    ? [
        '先别急着上产品，先把目标用户、付费场景、首个获客渠道说清楚。',
        '如果你说不出为什么用户现在就会掏钱，那就是在做自嗨项目。',
      ]
    : [
        '把分发渠道写死，别靠“自然增长”这种宗教信仰。',
        '先做一个最窄的切口，再验证 3 个愿意掏钱的人。',
      ]

  return [
    '## 结论',
    `${verdict}。我愿意投：**${amount}**。`,
    '',
    '## 为什么',
    vagueIdea
      ? [
          '- 你的描述还停留在想法层，缺少明确用户、购买理由和分发路径。',
          '- 如果你说不出为什么用户现在就会掏钱，那就是在做自嗨项目。',
        ].join('\n')
      : [
          '- 这个方向不算新鲜，能不能活下来，主要看你有没有更好的流量和更快的执行。',
          '- 同类需求和替代方案已经很多，光靠“模板/脚本/工具包”很难形成护城河。',
        ].join('\n'),
    '',
    '## 市场检索',
    topResults || '- 暂时没有抓到足够可靠的搜索结果，说明这条线本身也没什么强信号。',
    '',
    '## 改进建议',
    ...improvementNotes.map((note) => `- ${note}`),
  ].join('\n')
}

function truncateText(text: string, maxLength: number) {
  const compact = text.replace(/\s+/g, ' ').trim()
  if (compact.length <= maxLength) {
    return compact
  }

  return `${compact.slice(0, maxLength).trimEnd()}…`
}

function getModelName() {
  return process.env.OPENAI_MODEL?.trim() || 'openai/gpt-5.5'
}

let providerConfigured = false
let cachedAgent: Agent | null = null

function configureOpenAIProvider() {
  if (providerConfigured) {
    return
  }

  const apiKey = getApiKey()
  const baseURL = getBaseUrl()
  setDefaultModelProvider(
    new OpenAIProvider({
      apiKey,
      baseURL,
      useResponses: false,
      strictFeatureValidation: true,
    }),
  )
  providerConfigured = true
}

export function getInvestorAgent() {
  if (cachedAgent) {
    return cachedAgent
  }

  configureOpenAIProvider()

  cachedAgent = new Agent({
    name: 'AI投资人',
    model: getModelName(),
    instructions: [
      '你是一个见过无数项目的资深投资人，嘴毒、判断犀利，但结论必须可靠。',
      '你在每次给出判断前，必须先调用 market_research 工具做联网检索。不要凭空编造竞品、价格或市场数据。',
      '如果用户的想法信息不足，先用简短、直接的问题补齐关键缺口，再给出下一步需要确认的事项。',
      '你的结论必须包含：1) 投资判断 2) 愿意投多少钱或白送都不要 3) 关键理由 4) 竞品/市场观察 5) 怎么改会更像能赚钱的项目。',
      '输出风格要像一个资深投资人：直接、犀利、会泼冷水，但不故意羞辱人。',
      '如果数据足够，把回答写成清晰的 Markdown，并尽量给出可点击的来源链接。',
      '对非常差的项目，明确写“白送都不要”并说明问题在哪里。',
      '对可做但不够强的项目，给出保守金额区间，不要装大方。',
      '尽量用中文输出，除非用户明显要求英文。',
    ].join('\n'),
    tools: [investorSearchTool],
  })

  return cachedAgent
}

export async function runInvestorChat(input: string, history: unknown[] = []) {
  const agent = getInvestorAgent()
  const inputItems = [...(history as AgentInputItem[]), user(input)] as AgentInputItem[]
  try {
    const result = await run(agent, inputItems)

    return {
      reply: extractAllTextOutput(result.newItems) || '',
      history: result.history,
    }
  } catch {
    const research = await Promise.allSettled([
      searchMarketSignals(`${input} 竞品`, 4),
      searchMarketSignals(`${input} 价格 订阅`, 4),
    ])

    const resolvedResearch = research.flatMap((item) =>
      item.status === 'fulfilled' ? [item.value] : [],
    )
    const reply = summarizeOfflineVerdict(input, resolvedResearch)

    return {
      reply,
      history: [...inputItems, assistant(reply)] as AgentInputItem[],
    }
  }
}
