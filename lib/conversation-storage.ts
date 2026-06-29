import type { ConversationState } from './chat-types'

const STORAGE_KEY = 'ai-investor-conversation'

export function loadConversationState(): ConversationState | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return null
    }

    return JSON.parse(raw) as ConversationState
  } catch {
    return null
  }
}

export function saveConversationState(state: ConversationState) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}
