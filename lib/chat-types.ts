import type { AgentInputItem } from '@openai/agents'

export type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
}

export type ConversationState = {
  conversationId: string
  messages: ChatMessage[]
  history: AgentInputItem[]
}

export type ChatApiResponse =
  | {
      reply: string
      history: AgentInputItem[]
      conversationId: string
    }
  | {
      error: string
    }
