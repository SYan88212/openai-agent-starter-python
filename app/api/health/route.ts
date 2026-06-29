export const dynamic = 'force-dynamic'

export async function GET() {
  return Response.json({
    ok: true,
    service: 'ai-investor',
    timestamp: new Date().toISOString(),
  })
}
