import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { URL } from 'node:url'

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')

test('the offline fallback identifies the workspace and its limits', () => {
  assert.match(html, /<html lang="en"/)
  assert.match(html, /<title>AutoCode/)
  assert.match(html, /<main\b/)
  assert.match(html, /<h1[^>]*>AutoCode workspace<\/h1>/)
  assert.match(html, /Enable JavaScript to open your workspace/)
})

test('the shell uses local styles and no remote assets', () => {
  assert.match(html, /href="\.\/src\/index\.css"/)
  assert.doesNotMatch(html, /(?:href|src)=["'](?:https?:)?\/\//i)
  assert.doesNotMatch(css, /url\(\s*["']?(?:https?:)?\/\//i)
  assert.match(css, /--ink: #163300/)
  assert.match(css, /--mint: #e2f6d5/)
  assert.match(css, /@import 'tailwindcss'/)
  assert.match(css, /:focus-visible/)
  const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8')
  assert.match(main, /import '\.\/App\.css'/)
})
