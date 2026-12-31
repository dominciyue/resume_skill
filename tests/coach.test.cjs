"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {spawnSync}=require("node:child_process");
const path=require("node:path");
const script=path.resolve(__dirname,"../offer-helper/skills/offer-helper/scripts/coach.js");
const C=require(script);
const context={project:"选课",role:"Java 后端",stage:"校招",version:"A"};
const actual={text:"用 JMeter 模拟 200 并发选课",type:"模拟测试",source:"实验记录",basis:"课程环境，线程数 200"};
const audit=(resume, facts=[actual])=>C.audit({resume,facts,context});
const record=(overrides={})=>({context,day:"2026-06-12",variant:0,level:4,topic:"concurrency",
  note:"检查更新行数",result:"independent",hinted:false,...overrides});
const assess=(...items)=>C.progress(context,items,"concurrency");

test("拆开个人角色、线上规模和压测条件，只把模拟记录带入改写",()=>{
  const r=audit("独立主导教务系统上线，支撑 200 人同时在线。");
  assert.equal(r.rows.length,2);
  assert.equal(r.counts.高,2);
  assert.ok(r.rows[0].issues.some(i=>i.code==="role"));
  assert.ok(r.rows[1].issues.some(i=>i.code==="live"));
  assert.deepEqual(r.draft.map(i=>i.text),[actual.text]);
});
test("保留给定的准确口径，不把另一个项目的同一数值认成依据",()=>{
  const r=audit(actual.text);
  assert.deepEqual(r.rows[0].evidence,["E1"]);
  assert.equal(r.rows[0].risk,"低");
  assert.equal(audit(actual.text,[{...actual,project:"别的课程"}]).draft.length,0);
  assert.equal(audit("用 JMeter 模拟 200 QPS 选课").rows[0].risk,"高");
});
test("定位不能自动推出修复和提效",()=>{
  const source={type:"本人动作",text:"比对日志定位了遗漏的更新入口",source:"调试笔记"};
  const r=audit(source.text+"并修复脏读，性能提升 80%。",[source]);
  assert.deepEqual(r.rows.map(i=>i.risk),["低","高","高"]);
  assert.deepEqual(r.draft.map(i=>i.text),[source.text]);
});
test("仅讨论、团队分工、待核实与冲突不能当作个人成稿",()=>{
  for(const type of ["仅讨论","团队成果","待核实","有冲突"]) {
    const f={type,text:"实现缓存穿透防护",source:"记录"};
    assert.equal(audit(f.text,[f]).draft.length,0);
  }
  assert.equal(audit(actual.text,[actual,{...actual,type:"有冲突"}]).draft.length,0);
  const discussion={type:"仅讨论",text:"参与缓存防护方案讨论",source:"评审笔记"};
  assert.deepEqual(audit("落地布隆过滤器",[discussion]).draft.map(d=>d.text),[discussion.text]);
});
test("没有口径、分工、来源或脱敏时不进入改写",()=>{
  for (const patch of [{basis:""},{source:""},{source:"u@example.com"},
       {text:"主导整个系统",type:"本人动作",basis:""},{text:"支撑200人同时在线"},
       {text:"独立开发全部页面",type:"本人动作",basis:""}]) {
    assert.equal(audit("示例",[{...actual,...patch}]).draft.length,0);
  }
});
test("缺对照的百分比不能借另一个数字的口径过关",()=>{
  const f={type:"模拟测试",text:"压测 P99 降低 50%",source:"实验记录",basis:"同一组测试，缺基线"};
  assert.equal(audit(f.text,[f]).draft.length,0);
  assert.equal(audit(f.text,[{...f,basis:"同条件对照，P99 从 120ms 到 60ms"}]).draft.length,1);
});
test("三个方向的材料产生对应考点",()=>{
  for (const [text,topic] of [["React 异步请求","frontend"],["用向量检索","retrieval"],["MySQL 乐观锁","concurrency"],["模型数据集","model"]]){
    const r=audit(text,[{type:"本人动作",text,source:"学习记录"}]);
    assert.equal(r.rows[0].topic,topic);
  }
});
test("口径中的前后值用于复算方向、单位、幅度和分母",()=>{
  const check=(s,basis)=>audit(s,[{...actual,text:s,basis}]).facts[0];
  const incorrect=check("压测 P99 降低 80%","同条件对照，120ms → 60ms");
  assert.equal(incorrect.ready,false);
  assert.match(incorrect.blocked.join(" "),/-50%/);
  assert.ok(check("压测耗时下降 50%","同机，0.12s -> 60ms").ready);
  assert.ok(check("压测吞吐提升 20%","1,000 QPS → 1,200 QPS").ready);
  assert.ok(check("离线评测准确率提升 5 个百分点","80% → 85%").ready);
  for (const [s, basis] of [["离线评测准确率提升 5%","80% → 85%"],["压测耗时提升 50%","120ms → 60ms"],
      ["压测增长 50%","0 → 60"],["压测吞吐提升 50%","100 QPS → 150ms"],["压测提升 50%","有基线"],
      ["压测降低 50%","120ms → 60ms，150ms → 50ms"]]) assert.ok(!check(s,basis).ready, basis);
});
test("保留空白材料的位置，冲突期间不把局部命中标为已确认",()=>{
  const r=audit(actual.text,[{...actual,text:""},actual]);
  assert.deepEqual(r.rows[0].evidence,["E2"]);
  assert.equal(r.draft[0].id,"E2");
  assert.deepEqual(audit(actual.text,[actual,{...actual,type:"有冲突"}]).rows[0].evidence,[]);
  assert.throws(()=>C.plan({schema:"offer-session/99",context,resume:"a"}));
});
test("对原简历复算时必须是当前项目、同一指标的单一对照",()=>{
  const fact={...actual,text:"本地压测记录显示 P99 降低 50%",basis:"同一环境 120ms → 60ms"};
  const check=facts=>audit("P99 降低 80%",facts).rows[0].issues.map(i=>i.reason).join("");
  assert.match(check([fact]),/E1.*-50%/);
  for(const facts of [[{...fact,project:"其他"}],[{...fact,text:"压测 P95 降低 50%"}],[fact,fact]])
    assert.doesNotMatch(check(facts),/-50%/);
});
test("单条同时涉及角色和上线时，两个方向都可复练",()=>{
  const r=C.plan({context,resume:"主导教务系统上线"});
  assert.ok(["ownership","metric"].every(t=>r.topics.includes(t)));
  assert.equal(audit("独立上线系统",[{type:"本人动作",text:"独立上线系统",source:"自述",basis:"全部由本人负责"}]).draft.length,0);
});
test("无证据也能返还体检结果和追问，不能制造成绩",()=>{
  const r=C.plan({context,resume:"精通 Redis，服务百万用户。"});
  assert.equal(r.draft.length,0);
  assert.deepEqual(r.counts,{高:1,中:1,低:0});
  assert.ok(r.practice.some(t=>t.topic==="cache"));
});
test("看过提示、同日重做或隔日背原题不能记成变式通过",()=>{
  assert.equal(assess(record({hinted:true})).status,"需要提示");
  assert.equal(assess(record(),record({variant:1})).status,"本轮独立答出");
  assert.equal(assess(record(),record({day:"2026-06-13"})).status,"本轮独立答出");
});
test("跨日同难度变式独立通过，中途卡住要重新积累",()=>{
  const old=record(), next=record({day:"2026-06-14",variant:1});
  assert.equal(assess(next,old).status,"跨日变式已通过");
  assert.equal(assess(old,record({result:"gap",day:"2026-06-13"}),next).status,"本轮独立答出");
  assert.equal(assess(old,next).variant,2);
});
test("不同项目、简历版本、档位、岗位、题目全部隔离",()=>{
  for(const patch of [{version:"B"},{stage:"实习"},{role:"前端"},{project:"订单"}]){
    assert.equal(assess(record({context:{...context,...patch}})).count,0);
  }
  assert.equal(assess(record({topic:"cache"})).status,"未练");
});
test("导入时拒绝未知考点、无效日期、错误层级与敏感摘要",()=>{
  for(const patch of [{topic:"constructor"},{level:3},{day:"2026-02-30"},{note:"我的邮箱 u@example.com"},
                      {hinted:"false"},{variant:5},{result:"paused"}]){
    assert.throws(()=>C.history([record(patch)]));
  }
});
test("最先复练未解决的弱项，并且切换情境",()=>{
  const r=C.plan({context,resume:"设计数据库架构",history:[record({result:"gap"})]});
  assert.equal(r.practice[0].topic,"concurrency");
  assert.notEqual(r.practice[0].variant,0);
});
test("命令行可直接复用离线页导出的中文进度，不回显未声明字段",()=>{
  const input=JSON.stringify({schema:"offer-session/1",context,resume:actual.text,facts:[actual],history:[record()],internal:"private"});
  const result=spawnSync(process.execPath,[script],{input,encoding:"utf8"});
  assert.equal(result.status,0);
  assert.equal(JSON.parse(result.stdout).draft[0].text,actual.text);
  assert.ok(!result.stdout.includes("private"));
});
test("公开案例复现三处风险、分工、真实降幅和下一题",()=>{
  const plan=C.plan(require("../examples/campus-session.json"));
  assert.deepEqual(plan.counts,{高:3,中:0,低:1});
  assert.equal(plan.rows[3].topic,"concurrency");
  assert.deepEqual(plan.rows[3].evidence,["E2"]);
  assert.match(plan.rows[2].issues.map(i=>i.reason).join(""),/E3.*-50%/);
  assert.deepEqual(plan.draft.map(f=>f.id),["E1","E2","E3","E4"]);
  assert.equal(plan.practice[0].topic,"concurrency");
  assert.equal(plan.practice[0].status,"仍卡住");
  assert.equal(plan.practice[0].variant,2);
});
