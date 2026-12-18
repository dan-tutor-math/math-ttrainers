import { mkdir, copyFile, readFile, writeFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'

const source = resolve('..')
const target = resolve('public/platform')
const files = [
  'supabase-config.js', 'supabase-js.umd.js', 'cabinet-cloud.js', 'teacher-settings.js',
  'subjects-catalog.js', 'schedule-cloud.js', 'schedule-rows.js', 'schedule-tpl.js',
  'payments.js', 'schedule-insights.js', 'cabinet-floating.js', 'cabinet-lesson-timing.js',
  'schedule.js', 'mathh-select.js', 'mathh-select.css', 'mathh-loading.js',
  'mathh-loading.css', 'works.css', 'schedule.css', 'payments.css', 'onest.css',
  'cabinet-dark-text.css', 'cabinet-day-heading.css',
]
await mkdir(resolve(target, 'fonts'), { recursive: true })
await Promise.all(files.map(file => copyFile(resolve(source, file), resolve(target, file))))
const fonts = (await readdir(resolve(source, 'fonts'))).filter(name =>
  name.startsWith('onest-') && name.endsWith('.woff2') || name === 'nunito-latin-700-normal.woff2')
await Promise.all(fonts.map(file => copyFile(resolve(source, 'fonts', file), resolve(target, 'fonts', file))))
// Стили штатных компонентов кабинета, включая диалог времени и карточки ученика.
const cabinet = await readFile(resolve(source, 'cabinet.html'), 'utf8')
const styles = [...cabinet.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(match => match[1])
const cabinetStyles = styles.find(style => style.includes('.cab-timing'))
if (!cabinetStyles) throw new Error('Не найдены стили расписания кабинета')
await writeFile(resolve(target, 'cabinet.css'), cabinetStyles)

// Расширение и стенд используют ту же реализацию BoardLink, что и сайт.
const chrome = resolve('public/chrome')
await mkdir(chrome, { recursive: true })
await Promise.all((await readdir(resolve('chrome'))).map(file => copyFile(resolve('chrome', file), resolve(chrome, file))))
await copyFile(resolve(source, 'board-link.js'), resolve(chrome, 'board-link.js'))
