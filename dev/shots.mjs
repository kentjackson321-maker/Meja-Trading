// Cuplikan layar utama 390px: node dev/shots.mjs <awalan> [dark|light]   (butuh dev/mock.mjs berjalan)
import { createRequire } from 'node:module'; const { chromium } = createRequire('/opt/npm-tools/')('playwright');
const pre = process.argv[2] || 'x', scheme = process.argv[3] || 'dark', port = process.env.PORT || 8123, OUT = '/tmp/claude-0/-home-claude/b27ab654-c1ab-581f-9b4f-68db4d6bb405/scratchpad/';
const br = await chromium.launch(), ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: scheme, serviceWorkers: 'block' }), page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/font|ERR_FAILED|ERR_NAME/i.test(m.text())) errs.push(m.text()); });
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
await page.goto(`http://localhost:${port}/`); await page.waitForFunction(() => window.UI && UI.S, null, { timeout: 15000 });
await page.evaluate(() => { for (const c of ['ASII', 'TLKM', 'ADRO', 'UNVR', 'GOTO', 'BBCA', 'BMRI', 'BBRI']) if (!UI.S.watch.includes(c)) UI.S.watch.push(c); UI.S.set.theme = 'dark'; UI.save(); if (UI.live) { UI.S.watch.forEach((c) => UI.live.ensure(c)); UI.live.wake(); } });
await page.waitForFunction(() => UI.S.watch.every((c) => UI.srcOf(c) === 'live') && UI.srcOf('IHSG') === 'live', null, { timeout: 90000 }).catch(() => errs.push('data live tidak lengkap'));
await page.waitForTimeout(1500);
const shot = async (name, hash, full = true) => { await page.evaluate((h) => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; location.hash = h; }, hash); await page.waitForTimeout(900); await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: OUT + pre + '-' + name + '.png', fullPage: full }); };
if (scheme === 'light') await page.evaluate(() => { UI.S.set.theme = 'light'; document.documentElement.dataset.theme = 'light'; });
await page.evaluate(()=>{location.hash='#rekom/ASII'}); await page.waitForTimeout(1200); await page.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true)); await page.waitForTimeout(800); await page.evaluate(()=>UI.rerender&&0); await page.screenshot({path:OUT+pre+'-open.png',fullPage:true});
await shot('home', '#home'); await shot('detail', '#rekom/ASII'); await shot('detail2', '#rekom/BBCA'); await shot('belajar', '#belajar');
console.log('galat:', JSON.stringify(errs.slice(0, 5)));
await br.close();
