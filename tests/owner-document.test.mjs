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
import {gauge,trend} from '../functions/_lib/report-charts.js';
test('Los indicadores respetan los extremos y la evolución usa solo observaciones previas del área',()=>{
 const left=gauge('cx',0),right=gauge('cx',100);
 assert.match(left,/L 16\.00 99\.00/);
 assert.match(right,/L 184\.00 99\.00/);
 assert.equal(trend('cx',83,'2026-12-01',[]),'');
 const history=[{day:'2026-11-01',areas:[{key:'cx',score:72}]},{day:'2026-12-02',areas:[{key:'cx',score:99}]}];
 const line=trend('cx',83,'2026-12-01',history);
 assert.match(line,/72,00\/100/);assert.match(line,/83,00\/100/);assert.doesNotMatch(line,/99,00\/100/);
 assert.equal(trend('operations',80,'2026-12-01',history),'');
});
