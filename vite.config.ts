import react from '@vitejs/plugin-react'
import { cwd } from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import { handleChat } from './api/chat.ts'
import type { Plugin } from 'vite'

function localChat(settings: Record<string, string>): Plugin {
  return {
    name: 'elsewise-local-chat',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/api/chat') return next()

        const reply = {
          status(code: number) { res.statusCode = code; return reply },
          json(value: unknown) {
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify(value))
          },
        }

        void (async () => {
          const chunks: Buffer[] = []
          let size = 0
          if (req.method === 'POST') {
            for await (const chunk of req.iterator({ destroyOnReturn: false })) {
              size += chunk.length
              if (size > 64 * 1024) {
                req.resume()
                return reply.status(413).json({ error: '请求内容太长' })
              }
              chunks.push(chunk)
            }
          }

          await handleChat({
            method: req.method,
            body: Buffer.concat(chunks).toString('utf8'),
            socket: req.socket,
          }, reply, settings)
        })().catch(() => {
          if (!res.headersSent && !res.destroyed) reply.status(500).json({ error: '本地问答服务暂时不可用' })
        })
      })
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), localChat(loadEnv(mode, cwd(), ['DEEPSEEK_', 'ELSEWISE_DESKTOP_AI']))],
}))
