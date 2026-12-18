const assert = require('node:assert/strict');

module.exports = async function testSource(browser, url) {
  const context = await browser.newContext({viewport:{width:360,height:740},reducedMotion:'reduce'});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(5000);
  const manual = {currency:'EUR', deposit:250, assets:[
    {name:'VWCE', value:800, target:80}, {name:'VAGF', value:200, target:20}
  ]};
  const snapshot = {version:1, currency:'EUR', updatedAt:new Date().toISOString(), cash:1000, assets:[
    {id:'a',ticker:'VWCE',value:7000,quantity:50,price:140},
    {id:'b',ticker:'VAGF',value:2000,quantity:100,price:20}
  ]};
  let status = 200;
  await page.route('https://adapter.example/v1/portfolio', async route => {
    assert.equal(route.request().headers().authorization, 'Bearer test-token');
    await route.fulfill({status, json:snapshot, headers:{'Access-Control-Allow-Origin':new URL(url).origin}});
  });
  const click = selector => page.locator(selector).click();
  const close = id => click('[data-close="'+id+'"]');
  const source = () => page.evaluate(()=>JSON.parse(localStorage.getItem('pai-custom-v1')));
  try {
    await page.goto(url);
    await page.evaluate(async data => {
      await navigator.serviceWorker.ready;
      localStorage.setItem('pai-v1',JSON.stringify(data));
    },manual);
    await page.reload();
    await click('#edit');
    await click('#manageSource');
    assert(await page.locator('#settingsSheet').isHidden());
    await page.getByRole('button',{name:'Custom',exact:true}).click();
    await page.getByLabel('Endpoint URL').fill('https://adapter.example');
    await page.getByLabel('Access token').fill('test-token');
    await page.getByLabel('Remember token').check();
    await click('.test');
    await page.getByText('Review positions',{exact:false}).waitFor();
    await click('#saveSource');
    await close('settingsSheet');
    assert.deepEqual((await source()).targets,[80,20]);
    assert.equal(await page.innerText('#total'),'€9,000.00');
    assert(await page.locator('#total').evaluate(el => el.offsetHeight <= parseFloat(getComputedStyle(el).lineHeight)+1));
    assert.equal(await page.locator('#assets button').count(),0);
    await click('#add');
    await click('#depositNext');
    assert.match(await page.innerText('.buy-value'),/1,000.00.*7.14285714 units/s);
    await click('#done');
    assert.equal(await page.innerText('#total'),'€9,000.00');
    snapshot.assets.reverse();
    snapshot.assets[0].value = 2100;
    await page.reload();
    await page.getByText('€9,100.00',{exact:true}).waitFor();
    assert.equal((await source()).snapshot.assets[0].id,'a');
    await context.setOffline(true);
    await page.reload();
    await page.locator('.sync').filter({hasText:'Offline'}).waitFor();
    assert.equal(await page.innerText('#total'),'€9,100.00');
    status = 401;
    await context.setOffline(false);
    await page.locator('.sync').filter({hasText:'Access denied'}).waitFor();
    assert.equal(await page.innerText('#total'),'€9,100.00');
    await click('#edit');
    await click('#manageSource');
    await page.getByRole('button',{name:'Manual',exact:true}).click();
    await click('#saveSource');
    await close('settingsSheet');
    assert.equal(await page.innerText('#total'),'€1,000.00');
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('pai-v1'))),manual);
    status = 200;
    snapshot.assets = [{id:'c',ticker:'ABC',value:125}];
    await click('#edit');
    await click('#manageSource');
    await page.getByRole('button',{name:'Custom',exact:true}).click();
    await click('.test');
    await page.getByLabel('Keep VWCE').uncheck();
    await page.getByLabel('Keep VAGF').uncheck();
    await click('#saveSource');
    await close('settingsSheet');
    assert.equal(await page.innerText('#add'),'Set targets');
    await click('#add');
    assert.equal(await page.locator('#goals .remove').count(),0);
    await click('[data-goal-index="0"]');
    await page.fill('#editNumber','100');
    await click('#saveNumber');
    await click('#saveGoals');
    assert.deepEqual((await source()).targets,[100]);
    await click('#add');
    await click('#depositNext');
    assert.equal(await page.innerText('.buy-value'),'+€1,000.00');
    await click('#done');
    snapshot.assets = [];
    await click('.sync button');
    await page.locator('.sync').filter({hasText:'Positions changed'}).waitFor();
    assert.equal(await page.innerText('#total'),'€125.00');
    await click('.sync button');
    page.once('dialog', dialog=>dialog.accept());
    await click('.disconnect');
    assert.equal(await source(),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem('pai-custom-token')),null);
    assert.deepEqual(errors,[]);
    console.log('PASS Custom mapping, purchases, auto-sync, offline cache, 401 and Manual isolation');
  } catch(e) {
    console.error(errors, await page.locator('body').innerText());
    throw e;
  } finally { await context.close(); }
};
