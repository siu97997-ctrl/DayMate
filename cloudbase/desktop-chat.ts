import { Buffer } from 'node:buffer'
import { env } from 'node:process'
import { handleChat } from '../api/chat.ts'
import type { DesktopQuotaResult } from '../api/chat.ts'
import { isRecord } from '../src/lib/curatedChat.ts'

type CloudBaseEvent = {
  httpMethod?: string
  body?: unknown
  isBase64Encoded?: boolean
}

async function claimDesktopQuota(): Promise<DesktopQuotaResult> {
  const environmentId = env.TCB_ENV?.trim()
  const accessKey = env.CLOUDBASE_APIKEY?.trim()
  const dailyLimitSetting = env.ELSEWISE_DESKTOP_AI_DAILY_LIMIT?.trim() ?? '50'
  const dailyLimit = Number(dailyLimitSetting)
  if (!/^\d+$/.test(dailyLimitSetting) || !Number.isInteger(dailyLimit) || dailyLimit > 2_147_483_647) {
    console.warn('Invalid desktop AI daily limit')
    return 'unavailable'
  }
  if (dailyLimit === 0) return 'exhausted'
  if (!environmentId || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(environmentId) || !accessKey) {
    console.warn('Missing or invalid CloudBase quota configuration')
    return 'unavailable'
  }

  const url = `https://${environmentId}.api.tcloudbasegateway.com/v1/rdb/rest/rpc/elsewise_claim_desktop_ai_call`
  try {
    const reply = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      headers: { Authorization: `Bearer ${accessKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_daily_limit: dailyLimit }),
      signal: AbortSignal.timeout(1_000),
    })
    if (!reply.ok) {
      console.warn('Desktop quota RPC failed with HTTP', reply.status)
      return 'unavailable'
    }
    const result: unknown = await reply.json()
    if (result === true) return 'granted'
    if (result === false) return 'exhausted'
    console.warn('Desktop quota RPC did not return a boolean')
  } catch {
    console.warn('Desktop quota RPC request failed')
  }
  return 'unavailable'
}

function response(statusCode: number, body: unknown) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body),
    isBase64Encoded: false,
  }
}

export async function main(event: CloudBaseEvent) {
  if (event.httpMethod !== 'POST') return response(405, { error: '只支持 POST 请求' })
  if (typeof event.body !== 'string') return response(400, { error: '请发送 JSON 请求' })
  if (Buffer.byteLength(event.body) > 16 * 1024) return response(413, { error: '请求内容太长' })

  let payload: unknown
  try {
    payload = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body)
  } catch {
    return response(400, { error: '请求 JSON 无效' })
  }
  if (!isRecord(payload) || payload.source !== 'desktop') return response(400, { error: '缺少桌宠请求标记' })

  let statusCode = 500
  let result: unknown = { error: '问答服务暂时不可用' }
  const reply = {
    status(code: number) { statusCode = code; return reply },
    json(body: unknown) {
      result = isRecord(body) && body.source === 'deepseek' ? { ...body, dailyQuota: true } : body
    },
  }
  // Client IP limits belong at the HTTP gateway. The shared handler also limits each warm instance.
  await handleChat({ method: 'POST', body: payload }, reply, {
    ELSEWISE_DESKTOP_AI: env.ELSEWISE_DESKTOP_AI,
    DEEPSEEK_API_KEY: env.DEEPSEEK_API_KEY,
  }, claimDesktopQuota)
  return response(statusCode, result)
}
