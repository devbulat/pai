const test = require('node:test');
const assert = require('node:assert/strict');
const {toMinor, sumMinor, allocateCents} = require('../src/numbers.ts');

test('decimal rounding and sums use exact cents', () => {
  for (const [value, expected] of [['1.005',101],['2.675',268],['0.29',29],['19.99',1999],['0.000001',0],['999999999999.99',99999999999999]]) assert.equal(toMinor(value),expected);
  assert.equal(sumMinor([0.1,0.2]),30);
  assert.equal(sumMinor([0.29,0.01,0.7]),100);
  assert.equal(sumMinor(Array(20).fill(999999999999.99)),1999999999999980);
});

test('cent distribution is deterministic and never loses a cent', () => {
  const empty = [33.33,33.33,33.34].map(target=>({target,value:0}));
  assert.deepEqual(allocateCents(empty,0.01),[0,0,1]);
  assert.deepEqual(allocateCents(empty,0.02),[1,0,1]);
  assert.deepEqual(allocateCents(empty,100),[3333,3333,3334]);
  assert.deepEqual(allocateCents(empty,0),[0,0,0]);
  assert.deepEqual(allocateCents([{target:100,value:0}],19.99),[1999]);
  assert.deepEqual(allocateCents([{target:50,value:100},{target:50,value:0}],0.03),[0,3]);
});

test('small allocations minimize the exact squared target error (exhaustive comparison)', () => {
  for (const targets of [[50,30,20],[33.33,33.33,33.34],[0,10,90],[100,0,0]]) {
    for (let seed=0;seed<24;seed++) {
      const assets=targets.map((target,i)=>({target,value:((seed*(i+3)+i*7)%13)/100}));
      for(let budget=1;budget<=8;budget++) {
        const result=allocateCents(assets,budget/100);
        assert.equal(result.reduce((a,b)=>a+b,0),budget);
        const final=BigInt(sumMinor(assets.map(a=>a.value))+budget);
        const score=buys=>assets.reduce((total,a,i)=>{const error=BigInt(toMinor(a.value)+buys[i])*10000n-BigInt(toMinor(a.target))*final;return total+error*error},0n);
        const actual=score(result);
        for(let a=0;a<=budget;a++)for(let b=0;b<=budget-a;b++)assert(actual<=score([a,b,budget-a-b]));
      }
    }
  }
});

test('large portfolios retain cent precision and nonnegative purchases', () => {
  for (let seed=0;seed<100;seed++) {
    const assets=Array.from({length:20},(_,i)=>({target:5,value:((seed+i)%3?1e12:0.01)}));
    const deposit=seed%2?999999999999.99:0.01;
    const buys=allocateCents(assets,deposit);
    assert(buys.every(value=>Number.isSafeInteger(value)&&value>=0));
    assert.equal(buys.reduce((a,b)=>a+b,0),toMinor(deposit));
  }
});
