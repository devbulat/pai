const test = require('node:test');
const assert = require('node:assert/strict');
const {endpointUrl, parseSnapshot, refresh, positions, storeSource, loadSource, loadToken} = require('../src/custom.ts');
const a = {id:'a', ticker:'VWCE', value:1.005, quantity:0.007123456, price:141.09};
const b = {id:'b', ticker:'VAGF', value:20};
const sample = {version:1, currency:'EUR', updatedAt:'2026-01-01T00:00:00Z',assets:[a,b]};
const source = {enabled:true, auto:true, endpoint:'https://example.org/v1/portfolio',
  synced:Date.now(), targets:[80,20], snapshot:parseSnapshot(sample)};

test('HTTPS adapter URL preserves path and rejects embedded credentials', () => {
  for (const path of ['','/','/v1/portfolio','/v1/portfolio/'])
    assert.equal(endpointUrl('https://example.org/pai'+path),'https://example.org/pai/v1/portfolio');
  for (const url of ['http://example.org','https://user@example.org','https://example.org/?token=x','bad'])
    assert.throws(()=>endpointUrl(url));
});

test('round money but preserve fractional units and reject malformed snapshots', () => {
  assert.equal(positions(source)[0].value,1.01);
  assert.equal(positions(source)[0].quantity,a.quantity);
  for (const changes of [{version:2},{currency:'GBP'},{cash:-1},{updatedAt:'bad'},{assets:[a,a]},
      {assets:Array(21).fill(a)}, ...[{value:-1},{ticker:''},{id:''},{price:0},{quantity:Infinity}]
      .map(fields=>({assets:[{...a,...fields}]}))])
    assert.throws(()=>parseSnapshot({...sample,...changes}));
});

test('refresh preserves targets and rejects rollback or unsupervised membership changes', () => {
  const next = assets => refresh(source,parseSnapshot({...sample,assets}));
  assert.deepEqual(positions(next([b,a])),positions(source));
  for (const assets of [[],[b],[a,{...b,id:'c'}]]) assert.equal(next(assets),null);
  assert.throws(()=>refresh(source,{...sample,currency:'USD'}));
  assert.throws(()=>refresh(source,{...sample,updatedAt:'2025-12-31T00:00:00Z'}));
});

test('retained zero positions are filled on return and reviewed on subsequent removal', () => {
  const zero = {...b,quantity:0,value:0};
  const saved = {...source,retained:['b'],snapshot:parseSnapshot({...sample,assets:[a,zero]})};
  const missing = parseSnapshot({...sample,assets:[a]});
  assert.deepEqual(positions(refresh(saved,missing)),positions(saved));
  const restored = refresh(saved,source.snapshot);
  assert.deepEqual(positions(restored),positions(source));
  assert.equal(refresh(restored,missing),null);
});

test('manual storage survives custom save, invalid cache and disconnect', () => {
  const db = new Map([['pai-v1','original']]);
  global.localStorage = {getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
  storeSource(source,'adapter-secret');
  assert.equal(loadToken(source.endpoint),'adapter-secret');
  assert.equal(loadToken('https://other.example'),'');
  assert(!db.get('pai-custom-v1').includes('adapter-secret'));
  assert.deepEqual(positions(loadSource()),positions(source));
  db.set('pai-custom-v1','bad');
  assert.equal(loadSource(),undefined);
  storeSource();
  assert.deepEqual([...db],[['pai-v1','original']]);
  delete global.localStorage;
});

test('gateway hints show only known codes and suppress untrusted details', async t => {
  const {fetchPortfolio} = require('../src/custom.ts');
  for (const [code, expected] of [['POSITIONS_HTTP_403', /portfolio read permission.*POSITIONS_HTTP_403/],
    ['ACCOUNT_HTTP_401', /credentials.*ACCOUNT_HTTP_401/], ['private detail', /^Error: Source unavailable \(502\)\.$/]]) {
    const stub = t.mock.method(globalThis, 'fetch', async () => Response.json({code,message:'private detail'},{status:502}));
    await assert.rejects(fetchPortfolio(source.endpoint,'test'),expected);
    stub.mock.restore();
  }
});

test('native prices, wallet values and cash stay in their own currencies', () => {
  const {canDisplay, displayCurrency, availableCash} = require('../src/custom.ts');
  const snapshot = parseSnapshot({...sample,currency:'USD',cash:500,assets:[
    {...a,quantity:50,value:8050,price:140,priceCurrency:'EUR'},
    {...b,quantity:100,value:2300,price:20,priceCurrency:'EUR'}
  ]});
  const usd = {...source,snapshot};
  const eur = {...usd,displayCurrency:'EUR'};
  assert.deepEqual(positions(usd).map(p=>[p.price,p.value]),[[161,8050],[23,2300]]);
  assert.deepEqual(positions(eur).map(p=>[p.price,p.value]),[[140,7000],[20,2000]]);
  assert.equal(availableCash(usd),500);
  assert.equal(availableCash(eur),undefined);
  assert.equal(displayCurrency(eur),'EUR');
  const mixed = {...snapshot,assets:[snapshot.assets[0],b]};
  assert.equal(canDisplay(mixed,'EUR'),false);
  assert.equal(displayCurrency({...eur,snapshot:mixed}),'USD');
  assert.throws(()=>parseSnapshot({...sample,assets:[{...a,priceCurrency:'GBP'}]}));
  assert.throws(()=>parseSnapshot({...sample,assets:[{...b,priceCurrency:'USD'}]}));
});

test('multiply decimal quotes before rounding once, including half cents',()=>{
  const snapshot = parseSnapshot({...sample,currency:'USD',assets:[
    {...a,quantity:0.29,price:0.5,priceCurrency:'EUR'},
    {...b,quantity:1e-7,price:100000,priceCurrency:'EUR'}
  ]});
  assert.deepEqual(positions({...source,snapshot,displayCurrency:'EUR'}).map(p=>p.value),[0.15,0.01]);
});
