import { NextResponse } from 'next/server'
import { z } from 'zod'

import { runInvestorChat } from '@/lib/agent'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const ChatRequestSchema = z.object({
  conversationId: z.string().min(1),
  message: z.string().min(1).max(5000),
  history: z.array(z.unknown()).default([]),
})

export async function POST(request: Request) {
  try {
    const payload = ChatRequestSchema.parse(await request.json())
    const result = await runInvestorChat(payload.message, payload.history)

    return NextResponse.json({
      conversationId: payload.conversationId,
      reply: result.reply,
      history: result.history,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json(
      {
        error: message,
      },
      { status: 400 },
    )
  }
}
