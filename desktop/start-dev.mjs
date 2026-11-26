import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import electron from 'electron'
import { createServer } from 'vite'

const env = { ...process.env }
const server = env.ELSEWISE_CHAT_ENDPOINT ? null : await createServer({
  server: { host: '127.0.0.1', port: 0, ws: false },
})

try {
  if (server) {
    await server.listen()
    const { port } = server.httpServer.address()
    env.ELSEWISE_CHAT_ENDPOINT = `http://127.0.0.1:${port}/api/chat`
    console.log(`Elsewise local chat: ${env.ELSEWISE_CHAT_ENDPOINT}`)
  }

  const main = fileURLToPath(new URL('./main.mjs', import.meta.url))
  const pet = spawn(electron, [main, ...process.argv.slice(2)], { env, stdio: 'inherit' })
  const [code] = await once(pet, 'exit')
  process.exitCode = code ?? 1
} finally {
  await server?.close()
}
