import test from 'node:test';
import assert from 'node:assert/strict';
import {renderOwnerDocument} from '../functions/_lib/owner-document.js';

for (const size of [4,5]) {
  test('Executive report includes its cover, summary and '+size+' complete area sheets',()=>{
    const keys=['compliance','cx','commercial','technology','operations'].slice(0,size);
    const areas=keys.map(key=>({key,score:90}));
    const points=keys.flatMap((area,index)=>Array.from({length:20},(_,i)=>({
      area,number:index*20+i+1,level:i===0?1:5,severity:'Alto',title:'INTERNAL_CONTROL',action:'Corregir la información publicada.'
    })));
    const html=renderOwnerDocument({storeName:'A & B',reference:'DEMO',approvedAt:'2026-12-01',score:90,areas,points});
    assert.equal((html.match(/<section class="sheet /g)||[]).length,size+3);
    assert.equal((html.match(/<div class="row /g)||[]).length,size*20);
    assert.equal((html.match(/<div class="row critical"/g)||[]).length,size);
    assert.equal((html.match(/<img class="photo"/g)||[]).length,size+1);
    assert.ok(html.includes('A &amp; B'));
    assert.ok(!html.includes('INTERNAL_CONTROL'));
  });
}
