import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = new URL('../', import.meta.url)
const output = new URL('dist-cloudbase/', root)

await build({
  configFile: false,
  root: fileURLToPath(root),
  publicDir: false,
  build: {
    target: 'node20',
    minify: false,
    outDir: fileURLToPath(output),
    lib: {
      entry: fileURLToPath(new URL('cloudbase/desktop-chat.ts', root)),
      formats: ['cjs'],
      fileName: () => 'index.js',
    },
    rolldownOptions: { external: [/^node:/] },
  },
})

await writeFile(new URL('package.json', output), JSON.stringify({
  name: 'elsewise-desktop-chat',
  private: true,
  type: 'commonjs',
}, null, 2) + '\n')
