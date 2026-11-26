import { Arch, Platform, build } from 'electron-builder'
import { isIP } from 'node:net'

const version = '0.1.0-beta.3'

function getEndpoint(value) {
  if (!value) throw new Error('设置 ELSEWISE_CHAT_ENDPOINT 后再构建在线试玩包。')

  const url = new URL(value)
  if (url.protocol !== 'https:' || !['/api/chat', '/api/desktop-chat'].includes(url.pathname) || url.username || url.password || url.search || url.hash ||
    url.hostname === 'localhost' || url.hostname.endsWith('.localhost') || url.hostname.endsWith('.local') ||
    isIP(url.hostname.replace(/^\[|\]$/g, ''))) {
    throw new Error('ELSEWISE_CHAT_ENDPOINT 应为可公开访问的 HTTPS 域名下的 /api/desktop-chat 或 /api/chat。')
  }
  return url.href
}

if (process.platform !== 'win32' || process.arch !== 'x64') {
  throw new Error('请在 Windows x64 开发环境构建此安装包。')
}

const endpoint = getEndpoint(process.env.ELSEWISE_CHAT_ENDPOINT)
const response = await fetch(endpoint, {
  method: 'POST',
  redirect: 'error',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    source: 'desktop',
    activityId: 'editing',
    question: '访谈录完有杂音，你会怎么补救？',
  }),
  signal: AbortSignal.timeout(12_000),
})
const payload = await response.json().catch(() => null)
if (!response.ok || payload?.source !== 'deepseek' || typeof payload.answer !== 'string' || !payload.answer.trim()) {
  throw new Error(`线上桌宠问答未通过验证（HTTP ${response.status}），请检查部署、服务端变量和访问权限。`)
}
if (payload.dailyQuota !== true) {
  throw new Error('线上问答服务尚未启用每日总额度，请先更新 CloudBase 云函数。')
}
console.log('已验证 DeepSeek 回复和每日总额度，开始构建 Windows 试玩包。')

await build({
  targets: Platform.WINDOWS.createTarget(['nsis'], Arch.x64),
  config: {
    extends: './desktop/electron-builder.json',
    extraMetadata: { version, elsewiseChatEndpoint: endpoint },
  },
  publish: 'never',
})
