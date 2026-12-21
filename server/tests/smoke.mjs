// Optional browser check. Run from the repository root with a VITE_API_URL=/api build.
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import express from 'express'
import { startTestDatabase } from './testDatabase.js'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
process.env.NODE_ENV = 'test'
await import('./setup.js')
const port = Number(process.env.BROWSER_TEST_PORT || 5174)
const origin = process.env.CLIENT_URL = 'http://127.0.0.1:' + port
const { default: app } = await import('../src/app.js')
const { default: Dataset } = await import('../src/models/Dataset.js')
const { config } = await import('../src/config/env.js')
const db = await import('../src/config/database.js')
const mongo = await startTestDatabase()
const files = await mkdtemp(join(tmpdir(),'dc-browser-'))
config.storageDir = files
let server, browser, page
try {
  await db.connectDatabase(mongo.getUri())
  const web = express()
  web.use((req,res,next) => req.path.startsWith('/api/') ? app(req,res) : next())
  web.use(express.static('client/dist'))
  web.get('/{*path}',(req,res)=>res.sendFile(resolve('client/dist/index.html')))
  server = web.listen(port,'127.0.0.1')
  await new Promise((ok,fail)=>server.once('listening',ok).once('error',fail))
  browser = await chromium.launch()
  const context = await browser.newContext({viewport:{width:1280,height:900}, reducedMotion:'reduce'})
  context.setDefaultTimeout(6500)
  page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (['error','warning'].includes(m.type())) errors.push(m.text().slice(0,180)) })
  await context.route('**/*', route => route.request().url().startsWith(origin+'/') ? route.continue() : route.abort())
  const go = path => page.goto(origin+path,{waitUntil:'networkidle'})
  const button = name => page.getByRole('button',{name,exact:true})
  const click = name => button(name).click()
  const confirm = name => page.getByRole('dialog').getByRole('button',{name,exact:true}).click()
  const link = name => page.getByRole('link',{name,exact:true}).first()
  const download = async el => {
    const [file] = await Promise.all([page.waitForEvent('download'),el.click()])
    return readFile(await file.path())
  }
  const password = randomUUID()+'aA1', email = 'audit@example.org'
  async function credentials() {
    await page.fill('#email',email)
    await page.fill('#password',password)
  }
  await go('/register')
  await page.fill('#name','Avery Chen')
  await credentials()
  await page.fill('#confirmPassword',password)
  await click('Create account')
  await page.waitForURL('**/dashboard')
  await go('/profile')
  await click('Edit profile')
  await page.fill('#name','Alex Chen')
  await click('Save changes')
  await page.locator('h2',{hasText:'Alex Chen'}).waitFor()
  const peer = await context.newPage()
  await peer.goto(origin+'/profile')
  await peer.locator('h2',{hasText:'Alex Chen'}).waitFor()
  await click('User menu')
  await page.getByText('Logout',{exact:true}).last().click()
  await confirm('Log out')
  await page.waitForURL('**/login')
  await peer.waitForURL('**/login')
  await credentials()
  await click('Sign in')
  await page.waitForURL('**/dashboard')
  await peer.waitForURL('**/dashboard')
  await page.reload({waitUntil:'networkidle'})
  await page.getByLabel('Date range').selectOption('7d')
  await page.waitForLoadState('networkidle')
  await go('/upload')
  await page.setInputFiles('input[type=file]', {
    name: 'Malformed.csv', mimeType: 'text/csv', buffer: Buffer.from('Name,Email\nAda'),
  })
  await page.getByRole('alert').filter({ hasText: 'Expected 2.' }).waitFor()
  assert.equal(await button('Upload Dataset').count(), 0)
  const csv = await readFile('server/tests/fixtures/dirty.csv')
  for (const name of ['a'.repeat(252) + '.csv', 'line\nbreak.csv']) {
    await page.setInputFiles('input[type=file]', { name, mimeType: 'text/csv', buffer: csv })
    await page.getByRole('alert').filter({ hasText: 'Invalid CSV filename.' }).waitFor()
    assert.equal(await button('Upload Dataset').count(), 0)
  }
  await page.setInputFiles('input[type=file]',{name:'Orders.csv',mimeType:'text/csv',buffer:csv})
  await click('Upload Dataset')
  await page.waitForURL('**/datasets/*')
  const id = page.url().split('/').at(-1)
  await click('Next page')
  await click('Previous page')
  await page.getByLabel('Search all rows').fill('kim@example.org')
  await page.locator('tbody tr').filter({hasText:'kim@example.org'}).waitFor()
  assert.equal(await page.getByRole('tabpanel').locator('tbody tr').count(),1)
  await page.getByRole('tab',{name:'Column Information'}).click()
  assert.equal(await page.getByRole('tabpanel').locator('tbody tr').count(),5)
  await page.getByRole('tab',{name:'Data Preview'}).click()
  await click('Analyze Dataset')
  await page.waitForURL('**/analysis/*')
  await page.getByText('Column quality heatmap').waitFor()
  assert.deepEqual(await download(link('Download CSV')),csv)
  assert.equal(JSON.parse(await download(link('Analysis JSON'))).analysis.issueSummary.duplicateRows,1)
  assert.equal((await download(button('Download PDF'))).subarray(0,5).toString(),'%PDF-')

  // Hold a rerun in the processing state while opening the dashboard and preview.
  await Dataset.updateOne({ _id: id }, { status: 'processing' })
  await go('/dashboard')
  await page.getByRole('row').filter({hasText:'Orders.csv'}).getByText('95.16%').waitFor()
  await go('/datasets/'+id)
  await link('Processing…').waitFor()
  await link('Analysis JSON').waitFor()
  await page.getByRole('tab',{name:'Column Information'}).click()
  await Dataset.updateOne({ _id: id }, { status: 'analyzed' })
  await link('View Analysis').waitFor()
  assert.equal(await page.getByRole('tab',{name:'Column Information'}).getAttribute('aria-selected'), 'true')
  await go('/cleaning/'+id)
  await page.getByRole('button',{name:/Fill missing values/}).click()
  assert.equal(await page.getByLabel('Method').inputValue(), 'mean')
  await page.getByLabel('Operation').first().selectOption('deduplicate')
  await click('Apply changes')
  await confirm('Cancel')
  assert.ok(await button('Undo').isDisabled())
  await click('Apply changes')
  await confirm('Apply')
  await click('Undo')
  await click('Redo')
  await click('Save cleaned version')
  assert.ok((await download(link('Cleaned CSV'))).length < csv.length)
  await link('Compare versions').click()
  await download(button('Comparison PDF'))
  const comparison = page.url().slice(origin.length)
  await click('Restore as copy')
  await confirm('Restore as copy')
  await page.waitForURL('**/datasets/*')
  assert.deepEqual(await download(link('Download CSV')),csv)
  await go('/history')
  await page.getByLabel('Filter by kind').selectOption('cleaned')
  await page.locator('main li').first().waitFor()
  assert.equal(await page.locator('main li').count(),1)
  if (process.env.CAPTURE) await mkdir('docs/screenshots', { recursive: true })
  for (const [path,name,width,mode] of [
    ['/dashboard','dashboard',1440,'light'],['/analysis/'+id,'quality',1280,'dark'],
    ['/cleaning/'+id,'cleaning',1280,'light'],[comparison,'comparison',768,'light'],
    ['/reports','reports',390,'dark'],['/datasets','datasets'],['/history','history'],
    ['/upload','upload'],['/datasets/'+id,'preview'],['/profile','profile'],['/settings','settings'],
  ]) {
    await go(path)
    await page.locator('main h1').first().waitFor()
    for (const theme of ['light','dark']) {
      if (await page.locator('html').getAttribute('data-theme') !== theme) await click('Switch to '+theme+' mode')
      for (const w of [390,768,1280,1440]) {
        await page.setViewportSize({width:w,height:900})
        await page.waitForTimeout(130)
        const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
        if (overflow>0) errors.push([path,w,theme,overflow])
        if (process.env.CAPTURE && w===width && theme===mode) {
          await page.waitForTimeout(900)
          await page.screenshot({path:'docs/screenshots/'+name+'-'+w+'-'+theme+'.png',fullPage:true})
        }
      }
    }
  }
  await go('/reports')
  await page.locator('main button[aria-label^="Delete "]').first().click()
  await confirm('Delete PDF')
  await page.waitForFunction(()=>document.querySelectorAll('main li').length===1)
  await go('/history')
  await page.locator('main button[aria-label^="Delete "]').first().click()
  await confirm('Delete Dataset')
  await page.waitForFunction(()=>document.querySelectorAll('main li').length===2)

  // An off-page suggestion must never open a different record after a concurrent deletion.
  await go('/upload')
  const contacts = ['Name,Email,URL', ...Array.from({length:12}, (_, i) => [
    i ? 'Person ' + i : '', i === 10 ? 'bad' : i + '@example.org', 'https://example.org/' + (i === 1 ? 'City' : 'city'),
  ].join(','))].join('\n')
  await page.setInputFiles('input[type=file]',{name:'Contacts.csv',mimeType:'text/csv',buffer:Buffer.from(contacts)})
  await click('Upload Dataset')
  await page.waitForURL('**/datasets/*')
  const draft = '/cleaning/' + page.url().split('/').at(-1)
  await go(draft)
  await page.getByRole('button',{name:/Fill missing values/}).click()
  assert.equal(await page.getByLabel('Method').inputValue(), 'mode')
  await page.getByRole('button',{name:/Review inconsistent case/}).click()
  assert.equal(await page.getByLabel('Cell value').inputValue(), 'https://example.org/City')
  await confirm('Cancel')
  await peer.goto(origin+draft)
  await peer.getByLabel('Select row 1',{exact:true}).check()
  await peer.getByLabel('Operation').first().selectOption('removeRows')
  await peer.getByRole('button',{name:'Apply changes'}).click()
  await peer.getByRole('dialog').getByRole('button',{name:'Apply'}).click()
  await peer.getByText(/Revision 1/).waitFor()
  const review = page.getByRole('button',{name:/Review invalid email/})
  await review.click()
  await page.getByRole('alert').filter({hasText:/draft changed/i}).waitFor()
  assert.equal(await page.getByRole('dialog').count(), 0)
  await review.click()
  assert.equal(await page.getByLabel('Cell value').inputValue(), 'bad')
  await confirm('Cancel')
  assert.deepEqual([...new Set(errors)],[])
  console.log('Browser workflow and 88 layout checks passed')
} catch(e) {
  console.error(page?.url(),(await page?.locator('body').innerText())?.slice(-420))
  throw e
} finally {
  await browser?.close()
  server?.close()
  await db.disconnectDatabase()
  await mongo.stop()
  await rm(files,{recursive:true,force:true})
}
