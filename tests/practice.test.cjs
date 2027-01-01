"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const C=require("../offer-helper/skills/offer-helper/scripts/coach.js");
const sample=require("../examples/campus-session.json");
const {context}=sample;
const fact=text=>({type:"本人动作",text,source:"本人分工记录"});
const first=fact("用 Vue 开发活动列表"), second=fact("用 MySQL 实现选课查询"), third=fact("绘制图表📊");
const size=s=>Array.from(s).length;
const input={context,resume:[first,second,third].map(f=>f.text).join("\n"),facts:[first,second,third]};
const record=(overrides={})=>({...sample.history[0],result:"independent",hinted:false,...overrides});
const due=(history,day="2026-06-02")=>C.schedule(C.plan({...input,history}).practice,day);

test("先按岗位排序，再按整条证据计入上限，未采用技术词能回查",()=>{
  const result=C.plan({...input,jd:"掌握 MySQL",maxChars:size(second.text)});
  assert.deepEqual(result.draft.map(f=>f.id),["E2"]);
  assert.deepEqual(result.omitted.map(f=>f.id),["E1","E3"]);
  assert.deepEqual(result.job.review,[]);
  const limited=C.plan({...input,jd:"掌握 MySQL",maxChars:size(first.text)});
  assert.deepEqual(limited.draft.map(f=>f.id),["E1"]);
  assert.deepEqual(limited.job.review,["MySQL"]);
  assert.ok(limited.job.requirements[0].evidence.length);
});
test("含换行和非 BMP 字符，刚好放下和差一字分开处理",()=>{
  const maxChars=size(input.resume);
  for(const x of [input,{...input,maxChars}]) {
    assert.equal(C.plan(x).length,maxChars);
    assert.deepEqual(C.plan(x).omitted,[]);
  }
  const limited=C.plan({...input,maxChars:maxChars-1});
  assert.deepEqual(limited.omitted.map(f=>f.text),[third.text]);
  assert.equal(limited.length,size(first.text)+1+size(second.text));
});
test("压测条件不能截断，不把争议项写成仅因超长舍弃",()=>{
  const actual=sample.facts[2];
  const base={...input,facts:[actual],maxChars:size(actual.text)-1};
  assert.equal(C.plan(base).length,0);
  assert.equal(C.plan(base).omitted[0].text,actual.text);
  const dispute=C.plan({...base,facts:[actual,{...actual,type:"有冲突"}]});
  assert.deepEqual(dispute.draft,[]);
  assert.deepEqual(dispute.omitted,[]);
  for(const maxChars of [0,-1,1.2,12001,"60",null,true])assert.throws(()=>C.plan({...input,maxChars}));
});
test("单题复盘只用已校验的首答、真实题面、补答和复核方法",()=>{
  const note="仅观察了容量规划";
  const probe=C.followUp(note);
  const r=record({note,probe:{...probe,question:"注入题面",note:"未做线上验证"},jd:"秘密岗位",hinted:true});
  const card=C.recap(r), values=Object.fromEntries(card.rows);
  assert.equal(values.追问,probe.question);
  assert.equal(values.首答,note);
  assert.equal(values.补答,r.probe.note);
  assert.equal(values.自评,"借助提示");
  assert.equal(values.复核方法,C.reviewProbe(probe.id));
  assert.doesNotMatch(JSON.stringify(card),/秘密岗位|注入题面|选课实验/);
  assert.throws(()=>C.recap({...r,probe:{...r.probe,note:"abc@example.com"}}));
  assert.ok(!Object.hasOwn(Object.fromEntries(C.recap(record()).rows),"追问"));
});
test("卡住优先于提示和到期复测，未练与其他岗位不进安排",()=>{
  const alt=(topic,result)=>record({topic,level:C.bank[topic].level,day:"2026-06-02",result});
  const other=record({context:{...context,role:"其他岗位"}});
  const rows=due([record(),alt("cache","hint"),alt("frontend","gap"),other]);
  assert.deepEqual(rows.map(r=>r.topic),["frontend","cache","concurrency"]);
  assert.deepEqual(rows.map(r=>r.action),["再练一道","再练一道","换题复测"]);
  assert.deepEqual(due([other]),[]);
});
test("同日独立答出先等待，次日提醒换题，通过后移出",()=>{
  const prev=record();
  assert.equal(due([prev],prev.day)[0].due,false);
  assert.equal(due([prev])[0].due,true);
  assert.deepEqual(due([prev,record({day:"2026-06-02",variant:1})]),[]);
  assert.equal(due([prev,record({day:"2026-06-02",variant:1,hinted:true})])[0].due,true);
});
