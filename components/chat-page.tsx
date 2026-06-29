'use client'

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  ArrowUpRight,
  RefreshCcw,
  Sparkles,
  SquarePen,
  Wand2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import type { AgentInputItem } from '@openai/agents'

import type { ChatApiResponse, ChatMessage, ConversationState } from '@/lib/chat-types'
import { loadConversationState, saveConversationState } from '@/lib/conversation-storage'

const EXAMPLES = [
  '我想做一个给独立开发者卖模板和工具包的副业站。',
  '我想做一个帮宝妈找附近亲子活动的社群会员产品。',
  '我想做一个面向餐饮店的 AI 点单助手。',
]

function makeId(prefix: string) {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now().toString(36)}`
}

function createEmptyState(): ConversationState {
  return {
    conversationId: crypto.randomUUID(),
    messages: [],
    history: [],
  }
}

export default function ChatPage() {
  const [state, setState] = useState<ConversationState | null>(null)
  const [draft, setDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const messageEndRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const persisted = loadConversationState()
    setState(persisted ?? createEmptyState())
  }, [])

  useEffect(() => {
    if (state) {
      saveConversationState(state)
    }
  }, [state])

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [state?.messages.length])

  const summary = useMemo(() => {
    const assistantMessage = [...(state?.messages ?? [])]
      .reverse()
      .find((message) => message.role === 'assistant')
    return assistantMessage?.content ?? '还没有结论。先把副业想法丢给我，我会先搜证再下刀。'
  }, [state?.messages])

  if (!state) {
    return <div className="page-shell" />
  }

  const sendMessage = async (overrideDraft?: string) => {
    const content = (overrideDraft ?? draft).trim()
    if (!content || isSending) {
      return
    }

    setIsSending(true)
    setError(null)

    const userMessage: ChatMessage = {
      id: makeId('user'),
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
    }

    const nextMessages = [...state.messages, userMessage]
    setState((current) =>
      current
        ? {
            ...current,
            messages: nextMessages,
          }
        : current,
    )
    setDraft('')

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          conversationId: state.conversationId,
          message: content,
          history: state.history,
        }),
        signal: controller.signal,
      })

      const payload = (await response.json()) as ChatApiResponse

      if (!response.ok) {
        throw new Error('error' in payload ? payload.error : '请求失败')
      }

      if (!('reply' in payload)) {
        throw new Error('响应格式不正确')
      }

      const assistantMessage: ChatMessage = {
        id: makeId('assistant'),
        role: 'assistant',
        content: payload.reply,
        createdAt: new Date().toISOString(),
      }

      setState((current) =>
        current
          ? {
              ...current,
              history: payload.history as AgentInputItem[],
              messages: [...current.messages, assistantMessage],
            }
          : current,
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : '消息发送失败'
      setError(message)
      setState((current) =>
        current
          ? {
              ...current,
              messages: [
                ...nextMessages,
                {
                  id: makeId('error'),
                  role: 'assistant',
                  content: `我这边没拿到结果：${message}\n\n你可以再发一次，或者先换个更具体的副业想法。`,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : current,
      )
    } finally {
      setIsSending(false)
    }
  }

  const resetConversation = () => {
    abortRef.current?.abort()
    const fresh = createEmptyState()
    setState(fresh)
    setDraft('')
    setError(null)
  }

  return (
    <div className="page-shell">
      <main className="container">
        <section className="hero">
          <div className="hero-card">
            <span className="eyebrow">
              <span className="eyebrow-dot" />
              AI投资人 · 副业验证 Agent
            </span>
            <h1 className="title">
              先别激动，<strong>先拿证据</strong>再谈梦想
            </h1>
            <p className="subtitle">
              这是个见过太多项目的资深投资人，嘴毒但脑子清醒。你把副业想法丢进来，
              它会先联网查竞品、价格、需求和替代方案，再直接告诉你愿不愿意投、
              愿意投多少钱，或者为什么“白送都不要”。
            </p>
            <div className="hero-stats">
              <div className="stat">
                <div className="stat-label">投资判断</div>
                <div className="stat-value">给钱 / 观望 / 别碰</div>
              </div>
              <div className="stat">
                <div className="stat-label">联网验证</div>
                <div className="stat-value">竞品、市场、价格、需求一起查</div>
              </div>
              <div className="stat">
                <div className="stat-label">多轮追问</div>
                <div className="stat-value">前后文会记住，方案可以继续打磨</div>
              </div>
            </div>
          </div>

          <aside className="side-card">
            <div className="face" aria-hidden="true">
              <div className="face-badge">
                <div className="face-mouth" />
              </div>
            </div>
            <div className="quick-note">
              <strong>默认评审标准</strong>
              <p>
                我会优先看需求是否真实、获客是否能算账、竞争是不是已经烂成红海，
                以及你有没有能比别人更快的执行优势。
              </p>
            </div>
            <div className="quick-note">
              <strong>你可以这样问</strong>
              <p>
                “我想做一个面向宝妈的 AI 记账工具，靠订阅赚钱，帮我判断值不值得做。”
              </p>
            </div>
          </aside>
        </section>

        <section className="chat-panel">
          <div className="chat-layout">
            <div className="chat-card">
              <div className="chat-topbar">
                <div>
                  <h2>投资审问室</h2>
                  <p>把你的副业点子交出来，我来负责泼冷水和算账。</p>
                </div>
                <div className={`status ${error ? 'error' : ''}`}>
                  <span className="status-dot" />
                  {isSending ? '联网搜证中' : error ? '刚才翻车了' : '准备接招'}
                </div>
              </div>

              <div className="chip-row" style={{ padding: '0 18px 16px' }}>
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    className="chip"
                    onClick={() => setDraft(example)}
                  >
                    {example}
                  </button>
                ))}
              </div>

              <div className="messages">
                {state.messages.length === 0 ? (
                  <div className="message assistant">
                    <div className="avatar">A</div>
                    <div className="bubble">
                      <div className="message-meta">
                        <Sparkles size={14} />
                        投资人
                      </div>
                      <div className="markdown">
                        <p>
                          先把副业想法讲清楚，别只说“我有个很大的机会”这种空话。
                          你至少要告诉我：做什么、卖给谁、怎么赚钱。
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}

                {state.messages.map((message) => (
                  <div key={message.id} className={`message ${message.role}`}>
                    <div className="avatar">{message.role === 'user' ? '你' : 'A'}</div>
                    <div className="bubble">
                      <div className="message-meta">
                        {message.role === 'user' ? <SquarePen size={14} /> : <Wand2 size={14} />}
                        {message.role === 'user' ? '你的想法' : '投资人结论'}
                      </div>
                      {message.role === 'assistant' ? (
                        <div className="markdown">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {message.content}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <div className="markdown">
                          <p>{message.content}</p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                <div ref={messageEndRef} />
              </div>

              <div className="composer">
                <div className="composer-shell">
                  <textarea
                    value={draft}
                    placeholder="输入你的副业想法，按 Enter 发送，Shift + Enter 换行。"
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault()
                        void sendMessage()
                      }
                    }}
                  />
                  <div className="composer-actions">
                    <button
                      type="button"
                      className="ghost"
                      onClick={resetConversation}
                    >
                      <RefreshCcw size={14} style={{ marginRight: 6, verticalAlign: '-2px' }} />
                      重新开局
                    </button>
                    <button
                      type="button"
                      className="primary"
                      onClick={() => void sendMessage()}
                      disabled={!draft.trim() || isSending}
                    >
                      {isSending ? '我在查证...' : '让投资人评价'}
                      <ArrowUpRight size={16} style={{ marginLeft: 8, verticalAlign: '-2px' }} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <aside className="secondary-panel">
              <div className="summary-card">
                <h3>当前判断快照</h3>
                <div className="investment-pill">
                  <span>可读摘要</span>
                </div>
                <p>{summary}</p>
              </div>

              <div className="history-card">
                <h3>会话状态</h3>
                <p>
                  这个会话会保存在浏览器本地，并把上轮 `history` 继续回传给 Agent，
                  所以你可以不停追问、改方案、再追问。
                </p>
                <div className="timeline">
                  <div className="timeline-item">
                    <strong>记忆来源</strong>
                    <span>前端保存会话，后端复用 Agents SDK 的历史上下文。</span>
                  </div>
                  <div className="timeline-item">
                    <strong>调用方式</strong>
                    <span>每轮都会先联网检索，再给出投资判断和改进建议。</span>
                  </div>
                </div>
              </div>

              <div className="hint-card">
                <h3>回答风格</h3>
                <p>
                  投资建议会尽量给出金额区间和理由。如果点子太虚，
                  它会先怼你，再要求你补信息，不会装懂。
                </p>
              </div>

              <div className="footer">
                本产品默认使用 EdgeOne Makers 可部署的单项目结构。若部署环境没有配置
                `AI_GATEWAY_API_KEY` 或 `AL_GATEWAY_API_KEY`，会回退到 `OPENAI_API_KEY`
                和 Tavily keyless 访问。
              </div>
            </aside>
          </div>
        </section>
      </main>
    </div>
  )
}
