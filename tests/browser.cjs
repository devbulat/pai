const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '../dist');
let version = 'v1';
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf'};
const server = http.createServer(async (req,res) => {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (!pathname.startsWith('/pai/')) throw new Error('Outside scope');
    const file = path.resolve(root, pathname.slice(5) || 'index.html');
    if (!file.startsWith(root + path.sep)) throw new Error('Outside root');
    let content = await fs.readFile(file);
    if (file.endsWith('/sw.js')) content = Buffer.from(content.toString().replace(/const VERSION = '[^']+'/, `const VERSION = '${version}'`));
    res.writeHead(200, {'content-type': types[path.extname(file)] || 'application/octet-stream','cache-control':'no-store'});
    res.end(content);
  } catch { res.writeHead(404);res.end(); }
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/pai/`;
  const context = await chromium.launchPersistentContext('', {headless:true, executablePath:process.env.CHROMIUM_PATH,
    viewport:{width:390,height:844}, reducedMotion:'reduce'});
  const browser = context.browser();
  try {
    await require('./custom-browser.cjs')(browser,url);
    const page = await context.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));document.getElementById('pwaStatus').hidden=true;});
    const devtools=await context.newCDPSession(page);
    assert.deepEqual((await devtools.send('Page.getInstallabilityErrors')).installabilityErrors,[]);
    async function fullHeight(id,height=844,top=0){
      const r=await page.locator(`#${id} .sheet`).boundingBox();assert.equal(r.y,top);assert.equal(r.height,height);
      assert(await page.locator(`#${id} .sheet`).evaluate(el=>el.scrollHeight<=el.clientHeight+1));
    }
    async function rename(selector,name){await page.locator(selector).click();await page.locator('#editName').fill(name);await page.keyboard.press('Enter');}
    async function stored(){return page.evaluate(()=>JSON.parse(localStorage.getItem('pai-v1')));}
    async function openPortfolio(){
      if(await page.locator('#settingsSheet').isHidden())await page.locator('#edit').click();
      await page.getByRole('button',{name:/^Edit assets and targets/}).click();
    }
    async function finishPortfolio(){
      await page.locator('#saveGoals').click();
      if(await page.locator('#settingsSheet').isVisible())await page.locator('[data-close="settingsSheet"]').click();
    }
    assert(await page.locator('#welcome').isVisible());
    assert(await page.locator('.summary').isHidden());assert(await page.locator('.list').isHidden());
    assert(await page.locator('#setup').isHidden());assert.equal((await stored()).currency,'EUR');
    await page.locator('#edit').click();await fullHeight('settingsSheet');
    assert.equal(await page.locator('[data-currency="EUR"]').getAttribute('aria-pressed'),'true');
    await page.locator('[data-currency="USD"]').click();
    await page.locator('[data-close="settingsSheet"]').click();
    await context.setOffline(true);await page.reload();assert.equal((await stored()).currency,'USD');
    assert(await page.locator('#welcome').isVisible());await context.setOffline(false);
    // A pre-currency saved portfolio migrates to EUR without changing its values.
    await page.evaluate(()=>localStorage.setItem('pai-v1',JSON.stringify({assets:[{name:'Asset A',target:20,value:2500},{name:'Asset B',target:30,value:3000},{name:'Asset C',target:50,value:4500}],deposit:1000})));
    await page.reload();
    const legacyAssets=(await stored()).assets;
    assert.equal((await stored()).currency,'EUR');assert.equal(await page.locator('#total').innerText(),'€10,000.00');
    assert(await page.locator('#welcome').isHidden());assert(await page.locator('.summary').isVisible());
    await page.locator('#edit').click();await page.locator('[data-currency="USD"]').click();
    assert.deepEqual((await stored()).assets,legacyAssets);
    await page.locator('[data-close="settingsSheet"]').click();
    assert.equal(await page.locator('#total').innerText(),'$10,000.00');
    const valueButton = page.locator('[data-value-index="0"]');
    await valueButton.click();
    assert.equal(await page.locator('#numberPrefix').innerText(), '$');
    assert(await page.locator('#editNumber').evaluate(input => document.activeElement === input));
    await page.keyboard.press('Shift+Tab');
    assert(await page.locator('[data-close="numberSheet"]').evaluate(button => document.activeElement === button));
    await page.keyboard.press('Shift+Tab');
    assert(await page.locator('#saveNumber').evaluate(button => document.activeElement === button));
    await page.keyboard.press('Escape');
    assert(await valueButton.evaluate(button => document.activeElement === button));
    await page.getByRole('button',{name:'Update',exact:true}).click();
    assert.equal(await page.locator('#depositPrefix').innerText(),'$');assert.match(await page.locator('#quick button').first().innerText(),/^\$/);
    await page.locator('[data-close="depositSheet"]').click();
    await page.locator('#edit').click();await page.locator('[data-currency="EUR"]').click();
    await page.locator('[data-close="settingsSheet"]').click();
    await page.locator('#add').click();assert.equal(await page.locator('#depositPrefix').innerText(),'€');
    assert.match(await page.locator('#quick button').first().innerText(),/^€/);
    await page.locator('#depositNext').click();
    assert((await page.locator('.buy-value').allTextContents()).every(text=>text.includes('€')));
    await page.locator('[data-close="depositSheet"]').click();
    console.log('PASS fresh welcome, EUR default, currency migration/switching without conversion and offline persistence');
    await openPortfolio();
    await fullHeight('setup');
    assert.equal(await page.locator('#setupTitle').innerText(),'Edit assets and targets');
    assert.equal(await page.locator('.donut-segment').count(),3);
    assert.equal(await page.locator('.donut-reveal').evaluate(el=>getComputedStyle(el).animationName),'none');
    assert.equal(await page.locator('#dismissPwa').evaluate(el=>getComputedStyle(el).borderRadius),'50%');
    assert.equal(await page.locator('#goals .remove svg').count(),3);
    await rename('#goals [data-name-index="0"]','ETF <Core> & Bonds');
    assert.equal((await stored()).assets[0].name,'Asset A'); // Draft is not committed yet.
    await finishPortfolio();
    assert.equal((await stored()).assets[0].name,'ETF <Core> & Bonds');
    await page.locator('#assets [data-name-index="0"]').click();
    await page.locator('#editName').fill('Discarded');await page.keyboard.press('Escape');
    assert.equal(await page.locator('#assets [data-name-index="0"]').innerText(),'ETF <Core> & Bonds');
    await openPortfolio();
    for(const [index,value] of [[0,'40'],[1,'10']]){
      await page.locator(`[data-goal-index="${index}"]`).click();await page.locator('#editNumber').fill(value);await page.locator('#saveNumber').click();
    }
    await page.locator('#newAsset').click();await page.locator('#editName').fill('Cash');await page.locator('#saveName').click();
    await finishPortfolio();
    await page.locator('[data-value-index="0"]').click();await page.locator('#editNumber').fill('7654.32');await page.locator('#saveNumber').click();
    await page.locator('#themeToggle').click();
    const expected=await stored();assert.deepEqual(expected.assets.map(a=>a.target),[40,10,50,0]);
    await context.setOffline(true);
    await page.reload();
    assert.equal(await page.locator('#assets .asset').count(),4);assert.deepEqual(await stored(),expected);
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    await rename('#assets [data-name-index="3"]','Offline cash');
    await page.locator('#add').click();await page.locator('#depositNumber').fill('750');
    assert(await page.locator('#result').isHidden());
    assert(await page.locator('#done').isHidden());
    const cents=value=>Math.round(value*100);
    const buyCents=text=>cents(Number(text.replace(/[^0-9.]/g,'')));
    const beforeAssets=(await stored()).assets;
    const beforeDeposit=beforeAssets.map(a=>cents(a.value));
    await page.locator('#depositNumber').press('Enter');
    assert(await page.locator('#depositNumber').isHidden());
    assert.equal(await page.locator('#depositTitle').innerText(),'Purchase plan');
    assert(await page.locator('#result').evaluate(el=>document.activeElement===el));
    assert.match(await page.locator('#depositInstructions').innerText(),/through your broker/);
    const rows=page.locator('#result .buy-row');
    assert.equal(await rows.filter({hasText:'Offline cash'}).count(),0);
    assert((await rows.locator('.buy-value').allTextContents()).every(text=>buyCents(text)>0));
    const purchases=await Promise.all(beforeAssets.map(async ({name})=>{
      const [buy]=await rows.filter({hasText:name}).locator('.buy-value').allTextContents();
      return buy ? buyCents(buy) : 0;
    }));
    assert.equal(purchases.reduce((a,b)=>a+b,0),75000);
    const update=page.getByRole('button',{name:'Update portfolio',exact:true});
    const back=page.getByRole('button',{name:'Back',exact:true});
    assert.equal((await back.boundingBox()).width,(await update.boundingBox()).width);
    await back.click();
    assert(await page.locator('#depositNumber').evaluate(el=>document.activeElement===el));
    assert.equal(Number(await page.locator('#depositNumber').inputValue()),750);
    assert(await page.locator('#result').isHidden());
    await page.locator('#depositNumber').fill('800');
    await page.locator('#depositNext').click();
    const revisedPreview=await page.locator('.buy-value').allTextContents();
    assert.equal(revisedPreview.reduce((sum,text)=>sum+buyCents(text),0),80000);
    await page.locator('[data-close="depositSheet"]').click();
    assert.deepEqual((await stored()).assets.map(a=>cents(a.value)),beforeDeposit);
    await page.locator('#add').click();await page.locator('#depositNumber').fill('0');
    assert(await page.locator('#depositNext').isDisabled());
    await page.locator('#depositNumber').fill('750');
    await page.locator('#depositNext').click();
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.locator('#done').evaluate(button=>{button.click();button.click();});
    await page.locator('#depositSheet').waitFor({state:'hidden'});
    await page.emulateMedia({reducedMotion:'reduce'});
    const afterDeposit=beforeDeposit.map((value,i)=>value+purchases[i]);
    assert.deepEqual((await stored()).assets.map(a=>cents(a.value)),afterDeposit);
    await page.reload();assert.equal((await stored()).assets[3].name,'Offline cash');assert.equal((await stored()).deposit,750);
    assert.deepEqual((await stored()).assets.map(a=>cents(a.value)),afterDeposit);
    assert.equal(await page.locator('#total').innerText(),'€'+new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}).format(afterDeposit.reduce((a,b)=>a+b,0)/100));
    console.log('PASS two-step deposit, Back preserves amount, preview recalculates, confirm applies once offline');
    // A new tab also starts from cached files with no network.
    const offlinePage=await context.newPage();await offlinePage.goto(url+'index.html?installed=1');
    assert.equal(await offlinePage.locator('#assets .asset').count(),4);await offlinePage.close();
    console.log('PASS offline reload/new tab, edits, calculations, targets, theme and escaped names');
    await context.setOffline(false);
    version='v2';
    await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();});
    await page.locator('#applyUpdate').waitFor({state:'visible'});
    await openPortfolio();
    await rename('#goals [data-name-index="1"]','Unsaved draft');
    await page.waitForTimeout(200);assert.equal(await page.locator('#setup').getAttribute('hidden'),null);
    // User applies updates explicitly, after finishing their draft.
    await finishPortfolio();
    await Promise.all([page.waitForEvent('load'),page.locator('#applyUpdate').click()]);
    assert.equal((await stored()).assets[1].name,'Unsaved draft');
    const keys=await page.evaluate(()=>caches.keys());assert(keys.some(k=>k.endsWith('-v2')));assert(!keys.some(k=>k.endsWith('-v1')));
    await context.setOffline(true);await page.reload();assert.equal((await stored()).assets[1].name,'Unsaved draft');
    console.log('PASS service worker update preserves data and works offline at a subpath');
    await page.evaluate(()=>localStorage.setItem('pai-v1',JSON.stringify({assets:[{name:'A',target:33.33,value:0.1},{name:'B',target:33.33,value:0.2},{name:'C',target:33.34,value:0}],deposit:0.01})));
    await page.reload();
    assert.equal(await page.locator('#total').innerText(),'€0.30');
    await page.locator('[data-value-index="0"]').click();
    await page.locator('#editNumber').fill('0.2999');
    assert.equal(await page.locator('#editNumber').inputValue(),'0.29');
    await page.locator('#saveNumber').click();
    assert.equal((await stored()).assets[0].value,0.29);
    await page.locator('#add').click();
    await page.locator('#depositNumber').fill('0.0199');
    assert.equal((await stored()).deposit,0.01);
    await page.locator('#depositNext').click();
    const buys=await page.locator('.buy-value').allTextContents();
    assert.equal(buys.length,1);
    assert.equal(buyCents(buys[0]),1);
    assert.match(await page.locator('.buy-name').innerText(),/^C\b/);
    const beforeCent=(await stored()).assets.map(a=>cents(a.value));
    await page.locator('#done').click();
    const afterCent=(await stored()).assets.map(a=>cents(a.value));
    assert.equal(afterCent.reduce((a,b)=>a+b,0)-beforeCent.reduce((a,b)=>a+b,0),1);
    await page.locator('#add').click();
    await page.locator('#depositNumber').evaluate(el=>{
      el.select();const data=new DataTransfer();data.setData('text','1 234,56');
      el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
    });
    assert.equal(await page.locator('#depositNumber').inputValue(),'1,234.56');
    assert.equal((await stored()).deposit,1234.56);
    await page.locator('#depositNext').click();
    await page.locator('#done').click();
    await openPortfolio();
    await page.locator('[data-goal-index="2"]').click();await page.locator('#editNumber').fill('33.339');await page.locator('#saveNumber').click();
    assert.equal(await page.locator('#goalTotal').innerText(),'99.99%');assert(await page.locator('#saveGoals').isDisabled());
    await page.locator('[data-goal-index="2"]').click();await page.locator('#editNumber').fill('33.34');await page.locator('#saveNumber').click();
    assert.equal(await page.locator('#goalTotal').innerText(),'100.00%');await finishPortfolio();
    console.log('PASS two decimal places, exact cent totals, comma paste and exact 100% validation');
    await page.evaluate(()=>localStorage.setItem('pai-v1',JSON.stringify({assets:[{name:'Limit',target:100,value:1e12}],deposit:0.01})));
    await page.reload();await page.locator('#add').click();
    await page.locator('#depositNext').click();
    assert(await page.locator('#done').isDisabled());
    assert.match(await page.locator('.result-note').innerText(),/maximum value/);
    await page.locator('[data-close="depositSheet"]').click();
    assert.equal((await stored()).assets[0].value,1e12);
    assert.equal(await page.locator('path.donut-segment').count(),1);
    assert(await page.locator('path.donut-segment').evaluate(path=>{const length=path.getTotalLength(),start=path.getPointAtLength(0),end=path.getPointAtLength(length);const capWidth=parseFloat(getComputedStyle(path).strokeWidth);const gap=Math.hypot(start.x-end.x,start.y-end.y)-capWidth;return gap>0&&gap<2&&getComputedStyle(path).strokeLinecap==='round'}));
    await page.evaluate(()=>localStorage.setItem('pai-v1',JSON.stringify({assets:[{name:'Empty A',target:50,value:0},{name:'Empty B',target:50,value:0}],deposit:1000})));
    await page.reload();
    assert.equal(await page.locator('.donut-segment').count(),0);
    assert.equal(await page.locator('.donut-track').count(),1);
    assert.match(await page.locator('#donut').getAttribute('aria-label'),/no value yet/);
    await openPortfolio();
    await page.locator('#goals .remove').first().click();
    assert(await page.locator('#goals .remove').first().isEnabled());
    await page.locator('#goals .remove').first().click();
    assert.equal(await page.locator('#goals .goal-row').count(),0);
    assert(await page.locator('#saveGoals').isEnabled());
    assert(await page.locator('#goalError').isHidden());
    await page.locator('[data-close="setup"]').click();
    assert.equal((await stored()).assets.length,2); // Cancel keeps the portfolio.
    await openPortfolio();
    await page.locator('#goals .remove').first().click();
    await page.locator('#goals .remove').first().click();
    await finishPortfolio();
    assert.deepEqual((await stored()).assets,[]);
    await page.reload(); // Still offline: an empty saved portfolio must not reset to samples.
    assert.deepEqual((await stored()).assets,[]);
    assert(await page.locator('#welcome').isVisible());assert(await page.locator('.summary').isHidden());assert(await page.locator('.list').isHidden());
    assert.equal(await page.locator('#assets .asset').count(),0);
    assert.equal(await page.locator('#assetCount').innerText(),'0');
    assert.equal(await page.locator('#total').innerText(),'€0.00');
    assert.equal(await page.locator('#add').innerText(),'Add asset');
    assert(await page.locator('#setup').isHidden());
    const emptyTab=await context.newPage();await emptyTab.goto(url);
    assert.equal(await emptyTab.locator('#assetCount').innerText(),'0');await emptyTab.close();
    await page.locator('#add').click();
    assert(await page.locator('#nameSheet').isVisible());
    await page.locator('#editName').fill('Fresh start');await page.locator('#saveName').click();
    assert.equal(await page.locator('[data-goal-index="0"]').innerText(),'100.00%');
    await finishPortfolio();
    assert.deepEqual((await stored()).assets,[{name:'Fresh start',target:100,value:0}]);
    await page.locator('#add').click();await page.locator('#depositNumber').fill('0.01');
    await page.locator('#depositNext').click();await page.locator('#done').click();
    assert.equal((await stored()).assets[0].value,0.01);
    console.log('PASS delete last/all assets, cancel, empty offline reload/new tab and rebuild portfolio');
    // Long lists stay inside the full-height editor on small screens.
    await page.evaluate(()=>localStorage.setItem('pai-v1',JSON.stringify({assets:Array.from({length:20},(_,i)=>({name:'Asset '+i,target:5,value:100})),deposit:1000})));
    await page.reload();
    assert.equal(await page.locator('.donut-segment').count(),20);
    assert(await page.locator('.donut-segment').evaluateAll(paths=>paths.every(path=>Number.isFinite(path.getTotalLength())&&getComputedStyle(path).strokeLinecap==='round')));
    await openPortfolio();
    assert(await page.locator('#newAsset').isDisabled());assert(await page.locator('#assetLimit').isVisible());
    await page.locator('#newAsset').evaluate(button=>button.dispatchEvent(new MouseEvent('click',{bubbles:true})));
    assert.equal(await page.locator('#goals .goal-row').count(),20);
    await page.locator('[data-remove="19"]').click();
    assert(await page.locator('#newAsset').isEnabled());assert(await page.locator('#assetLimit').isHidden());
    await page.locator('#newAsset').click();
    assert(await page.locator('#nameSheet').isVisible());
    await page.locator('[data-close="nameSheet"]').click();
    assert.equal(await page.locator('#goals .goal-row').count(),20);assert(await page.locator('#newAsset').isDisabled());
    await page.locator('[data-close="setup"]').click();await page.locator('[data-close="settingsSheet"]').click();
    assert.equal((await stored()).assets.length,20);
    console.log('PASS maximum 20 assets, blocked extra add, and adding again after removal');
    for(const size of [{width:320,height:568},{width:1280,height:800}]){
      await page.setViewportSize(size);await openPortfolio();await fullHeight('setup',size.height);
      await page.evaluate(()=>document.fonts.ready);
      const alignment=await page.evaluate(()=>{
        const left=selector=>{const range=document.createRange();range.selectNodeContents(document.querySelector(selector));return range.getBoundingClientRect().left};
        return Math.abs(left('.setup-labels>span:nth-child(2)')-left('.goal-button'));
      });
      assert(alignment<.5,`Target alignment differs by ${alignment}px`);
      assert(await page.locator('.setup-body').evaluate(el=>el.scrollHeight>el.clientHeight));
      await page.locator('.setup-body').evaluate(el=>el.scrollTop=el.scrollHeight);
      assert(await page.locator('#saveGoals').isVisible());await page.keyboard.press('Escape');
    }
    await page.setViewportSize({width:390,height:844});await openPortfolio();await page.locator('#goals [data-name-index="0"]').click();
    await page.locator('#editName').fill('');assert(await page.locator('#saveName').isDisabled());
    await page.locator('#editName').fill('A long asset name with spaces and symbols 123');
    await page.evaluate(()=>{Object.defineProperties(window.visualViewport,{height:{configurable:true,value:320},offsetTop:{configurable:true,value:28}});window.visualViewport.dispatchEvent(new Event('resize'));});
    await fullHeight('nameSheet',320,28);
    assert(await page.locator('#editName').evaluate(el=>{
      const {outlineStyle,outlineWidth,outlineOffset}=getComputedStyle(el);
      return outlineStyle==='solid'&&parseFloat(outlineWidth)>0&&parseFloat(outlineWidth)+parseFloat(outlineOffset)<=0;
    }));
    const backdrop=await page.locator('#nameSheet').boundingBox();
    assert.equal(backdrop.y,0);
    assert.equal(backdrop.height,844);
    assert(await page.locator('#nameSheet').evaluate(el=>getComputedStyle(el).backgroundColor===getComputedStyle(el.firstElementChild).backgroundColor));
    assert(await page.locator('main').isHidden());
    await page.mouse.move(10,400);await page.mouse.wheel(0,500);
    assert.equal(await page.evaluate(()=>window.scrollY),0);
    await page.evaluate(()=>{
      Object.defineProperty(window.visualViewport,'height',{value:window.innerHeight});
      window.visualViewport.dispatchEvent(new Event('resize'));
    });
    await fullHeight('nameSheet');
    assert.deepEqual(errors,[]);
    console.log('PASS full-height setup/name screens, long lists, blank-name validation, keyboard viewport; no page errors');
    console.log('PASS rounded chart segments, zero/single/20 assets, reduced motion and trash controls');

    const iphone=await browser.newContext({
      viewport:{width:320,height:568}, isMobile:true, hasTouch:true, reducedMotion:'reduce',
      userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'
    });
    await iphone.addInitScript(()=>{
      Object.defineProperty(navigator,'standalone',{value:true});
      localStorage.setItem('pai-v1',JSON.stringify({assets:[{name:'ETF',target:100,value:100}],deposit:1000,currency:'EUR'}));
    });
    const phone=await iphone.newPage();
    await phone.goto(url);
    const updateButton=phone.locator('#add');
    const initialButton=await updateButton.boundingBox();
    const fullPhoneHeight=await phone.evaluate(()=>window.innerHeight);
    const setPhoneViewport=(height,offsetTop)=>phone.evaluate(({height,offsetTop})=>{
      Object.defineProperty(window,'innerHeight',{configurable:true,value:height});
      Object.defineProperties(window.visualViewport,{
        height:{configurable:true,value:height},
        offsetTop:{configurable:true,value:offsetTop}
      });
      window.visualViewport.dispatchEvent(new Event('resize'));
    },{height,offsetTop});

    await updateButton.tap();
    await setPhoneViewport(320,28);
    assert(await phone.evaluate(()=>document.documentElement.classList.contains('keyboard-open')));
    assert.equal(await phone.locator('#depositSheet .sheet').evaluate(el=>el.getBoundingClientRect().y),28);
    assert.equal(await phone.locator('body').evaluate(el=>getComputedStyle(el).position),'static');
    await phone.locator('[data-close="depositSheet"]').tap();
    await setPhoneViewport(fullPhoneHeight-40,28);
    assert(await phone.evaluate(()=>!document.documentElement.classList.contains('keyboard-open')));
    assert.equal(await phone.locator('html').evaluate(el=>getComputedStyle(el).getPropertyValue('--visual-top').trim()),'0px');
    assert(await phone.locator('main').evaluate(el=>getComputedStyle(el).backgroundColor===getComputedStyle(document.documentElement).backgroundColor));
    assert.deepEqual(await updateButton.boundingBox(),initialButton);
    await setPhoneViewport(fullPhoneHeight,0);
    console.log('PASS installed iOS layout keeps the full-height background after closing Update');

    await updateButton.tap();
    const input=phone.locator('#depositNumber');
    const zoomDisabled=el=>{
      const style=getComputedStyle(el);
      return style.touchAction==='none'&&parseFloat(style.fontSize)>=16;
    };
    assert.equal(await input.getAttribute('inputmode'),'decimal');
    assert(await input.evaluate(el=>getComputedStyle(el.closest('label')).touchAction==='none'));
    await input.fill('123456789.98');
    assert(await input.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=16));
    await input.fill('25.7');
    assert(await input.evaluate(el=>document.activeElement===el));
    await phone.locator('#depositNext').tap();
    assert.equal(await phone.locator('.buy-value').innerText(),'+€25.70');
    await phone.locator('[data-close="depositSheet"]').tap();
    await phone.locator('[data-value-index="0"]').tap();
    assert.equal(await phone.locator('#editNumber').getAttribute('inputmode'),'decimal');
    await phone.locator('#editNumber').fill('4');
    await phone.locator('#saveNumber').tap();
    assert.equal(await phone.locator('#total').innerText(),'€4.00');
    await phone.locator('#assets [data-name-index="0"]').tap();
    assert.equal(await phone.locator('#editName').getAttribute('inputmode'),null);
    assert(await phone.locator('#editName').evaluate(zoomDisabled));
    await iphone.close();
    console.log('PASS system input modes and zoom-safe field styles in the iOS PWA layout');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
