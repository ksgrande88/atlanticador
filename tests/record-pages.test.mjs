import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recordPages} from '../frontend/src/record-pages.mjs';

test('loads only the requested range and exposes more pages',async()=>{
 const calls=[],request=async path=>{calls.push(path);const offset=Number(new URL(path,'http://local').searchParams.get('offset'));return {effects:[{id:offset}],next_offset:offset<200?offset+100:null};};
 assert.deepEqual(await recordPages(request,'effects'),{rows:[{id:0}],more:true});
 assert.equal(calls.length,1);
 calls.length=0;
 assert.deepEqual(await recordPages(request,'effects',3),{rows:[{id:0},{id:100},{id:200}],more:false});
 assert.equal(calls.length,3);
});

test('stops at the last page, including an empty collection',async()=>{
 let calls=0;
 assert.deepEqual(await recordPages(async()=>{calls++;return {confrontations:[],next_offset:null};},'confrontations',10),{rows:[],more:false});
 assert.equal(calls,1);
});
