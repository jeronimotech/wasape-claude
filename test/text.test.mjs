import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'

const { outputFiles } = await build({ entryPoints: ['src/text.ts'], bundle: true, format: 'esm', write: false })
const { split, toWhatsApp } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`)

test('markdown as WhatsApp writes it', () => {
  assert.equal(toWhatsApp('# Hecho\n**dos** y ~~tres~~'), '*Hecho*\n*dos* y ~tres~')
  assert.equal(toWhatsApp('[aquí](https://a.co/x)'), 'aquí (https://a.co/x)')
  assert.equal(toWhatsApp('usa `a**b**c`\n```ts\n# no **es** título\n```'), 'usa `a**b**c`\n```\n# no **es** título\n```')
  assert.equal(toWhatsApp('2 ** 3 ** 4'), '2 ** 3 ** 4')
})

test('long texts are cut where a reader would, and code stays code', () => {
  assert.deepEqual(split('hola'), ['hola'])
  assert.deepEqual(split('  '), [])
  const parts = split(`${'palabra '.repeat(900)}\n\`\`\`\n${'x = 1\n'.repeat(1500)}\`\`\``)
  assert.ok(parts.length > 3)
  for (const p of parts) {
    assert.ok(p.length <= 4010)
    assert.equal((p.match(/```/g)?.length ?? 0) % 2, 0)
  }
})
