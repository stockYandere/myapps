'use strict';
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const Plots=require('../assets/plots');
const Model=require('../assets/model');
assert.equal(Plots.all.length,5);
assert.equal(new Set(Plots.all.map(plot=>plot.id)).size,5);
for(const plot of Plots.all){
 const preset=Plots.make(plot.id,[' 소연 ','하늘','가을']);
 assert(preset.block.includes('소연')&&preset.block.includes('하늘'));
 assert.equal(preset.block.includes('가을'),plot.roles.length===3);
 assert(!/[{][ABC][}]/.test(preset.block));
 assert.equal(plot.beats.length,Plots.phases.length);
 assert.throws(()=>Plots.make(plot.id,['','하늘']));
 assert.throws(()=>Plots.make(plot.id,['유리','유리']));
 const rep=Plots.make(plot.id,['$&','민지','']);
 const original=Plots.apply('색감 유지',null,preset);
 const changed=Plots.apply(original+'\n메모',preset,rep);
 assert.equal(changed,'색감 유지\n\n'+rep.block+'\n메모');
 assert(!changed.includes('소연'));
 assert.equal(Plots.apply(changed,rep,rep),changed);
 const edited=original.replace(preset.block,'수정한 이야기');
 assert(!Plots.intact(edited,preset));
 assert(Plots.apply(edited,preset,rep).startsWith(edited));
 const row=Model.shot(randomUUID,1200,3500,'가사 한 줄');
 for(const linked of [true,false]){
   if(linked)row.mv={id:'001-A',note:'분할',plan:'test'};else delete row.mv;
   const req=Model.makeRequest({story:original,shots:[row],mvPlan:linked?'test':null},randomUUID);
   assert(req.text.includes('가사 한 줄')&&req.text.includes(preset.block));
   assert.equal(req.text.split(preset.block).length,2);
   assert.equal(req.text.includes('001-A'),linked);
 }
}
console.log('All five plots, cast replacement, optional third role and both request paths passed');
assert(Plots.make('tide',['소연','미나']).block.includes('소연과 미나'));
