"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const C=require("../offer-helper/skills/offer-helper/scripts/coach.js");
const context={project:"课程预约",stage:"实习",role:"研发",version:"A"};
const fact=(text,extra={})=>({text,type:"本人动作",source:"本人自述",...extra});
const facts=[fact("使用 Vue3 开发预约列表"),fact("用 Redis 缓存课程信息"),
             fact("用 Java 开发查询接口"),fact("使用 RocketMQ 发送消息")];
const plan=(jd,items=facts)=>C.plan({context,resume:"用 Vue3 制作页面，用 Java 和 Spring Boot 开发接口",facts:items,jd});
test("同一项目按岗位重排，保留原始证据和未覆盖词，绝不拿 JD 补写经历",()=>{
  const r=plan("需要 Java 和 Spring Boot。\n全日制本科，每周至少三天。\n用过 Vue 优先。");
  assert.equal(r.draft[0].id,"E3");
  assert.equal(plan("Vue 前端开发").draft[0].id,"E1");
  assert.deepEqual(r.draft.map(d=>d.text).sort(),facts.map(d=>d.text).sort());
  assert.deepEqual(r.job.review,["Spring Boot"]);
  const [core,gate,bonus]=r.job.requirements;
  assert.deepEqual(core.evidence,[{skill:"Java",ids:["E3"]}]);
  assert.deepEqual(core.missing,["Spring Boot"]);
  assert.equal(gate.status,"请核对资格");assert.equal(bonus.type,"加分");
  assert.equal(plan().job,undefined);
});
test("任选项不强求全会，MQ 经验可对应泛称，不拿相邻框架和语言冒充",()=>{
  const [alt,language,mq,other]=plan("React 或 Vue 至少一种。JavaScript、TypeScript。消息队列。Kafka。").job.requirements;
  assert.equal(alt.status,"有备选项线索");assert.deepEqual(alt.evidence[0].ids,["E1"]);
  assert.equal(language.evidence.length,0);
  assert.deepEqual(mq.evidence[0].ids,["E4"]);assert.equal(other.evidence.length,0);
  assert.equal(plan("Java 后端",[fact("用 JavaScript 写页面")]).job.requirements[0].evidence.length,0);
  assert.equal(plan("JavaScript",[fact("用 Node.js 构建数据服务")]).job.requirements[0].evidence.length,0);
});
test("前端、平台和检索技术逐一核对，不跨栈推断",()=>{
  const row=plan("React、Tailwind CSS、Figma、Django、SQL、NLP、重排",[
    fact("用 TailwindCSS 还原界面"),fact("使用 Django 和 SQLite 开发预约系统"),fact("用 Python 实现自然语言处理流程")
  ]).job.requirements[0];
  assert.deepEqual(row.missing,["React","Figma","重排","SQL"]);
  assert.deepEqual(row.evidence.map(e=>e.skill),["Tailwind CSS","Django","NLP"]);
});
test("没有把其他项目、否定、口述计划、团队成果或有争议材料列为本人技能依据",()=>{
  const items=[fact("未使用 Redis"),fact("用 Redis 存状态",{project:"其他项目"}),
    fact("用 Redis 做缓存",{type:"团队成果"}),fact("讨论 Redis 的使用",{type:"仅讨论"}),
    fact("写 Redis 逻辑",{source:"aa1289abc1 src/cache.ts:9"}),fact("Redis 接入未完成")];
  assert.equal(plan("熟悉 Redis",items).job.requirements[0].evidence.length,0);
  const r=plan("Java",[...facts,fact("版本待确认",{type:"有冲突"})]);
  assert.deepEqual(r.draft,[]);assert.deepEqual(r.job.requirements[0].evidence,[]);
});
test("分开标题下的优先项、资格与正文，允许原始输入没有岗位字段",()=>{
  const r=plan("加分项：\n接触 Redis\n工作职责\n用 Java 开发接口\n每周至少四天，实习六个月优先。");
  assert.deepEqual(r.job.requirements.map(q=>q.type),["加分","职责与技能","资格","加分"]);
  assert.equal(r.draft[0].id,"E3");
  for(const jd of ["联系：test@example.com","https://jobs.example.org","字".repeat(6001),{}])assert.throws(()=>plan(jd));
  assert.deepEqual(plan("一、【加分项】\n熟悉 React\n【任职资格】本科在读\n岗位职责：用 Vue 开发\n掌握 JS")
    .job.requirements.map(q=>q.type),["加分","资格","职责与技能","职责与技能"]);
});
test("遗漏线索保留完整原句、限制和行号，不能进入正文",()=>{
  const line="项目使用 Redis；本人仅参与讨论，未开发缓存。";
  const r=C.plan({context,resume:"用 Vue 制作列表。\r\n"+line+"服务尚未上线。",facts:[],jd:"用 Redis 开发缓存"});
  assert.deepEqual(r.job.excerpts,[{line:2,text:line,skills:["Redis","缓存"]}]);
  assert.deepEqual(r.job.requirements[0].evidence,[]);
  assert.deepEqual(r.draft,[]);
});
test("新追问只查一个推断，作答前不返回复盘提示，保留旧分支",()=>{
  for(const [a,key] of [
    ["流式结果只要显示第一段就完整了","stream"],
    ["有接口文档，因此展示肯定正确","contract"],
    ["前端按钮能用就说明后端成功","delivery"],
    ["数据库里加了锁，外部发送就只有一次","sideEffect"],
    ["挑选出的两个例子可以代表大家","sample"],
    ["召回好了就能证明最终答案正确","pipeline"],
    ["检索指标提高所以最终准确率也提升了","pipeline"],
    ["在桌面展示过，所有手机端应该都支持","compatibility"],
    ["精确率变高，同时召回率也增加了","comparison"],
    ["这组对照在同一阈值下两项指标都变好了","comparison"],
    ["任务分阶段，重启不会丢进度","restart"],
    ["一个样本跑完，整体表现肯定变好","aggregate"],
    ["请求量扩大后读取延迟肯定不变","loadTime"],
    ["并发翻倍查询耗时也不会增加","loadTime"],
    ["多次重试成本也不会变","cost"],
    ["使用队列就不会丢消息","evidence"],
    ["页面在服务器生成所以不用管用户输入","rendering"],
    ["这个模块有用例就证明测试通过","execution"]
  ]){
    const reply=C.followUp(a);
    assert.equal(reply.id,key,a);assert.equal(reply.question.match(/？/g).length,1);
    assert.deepEqual(Object.keys(reply),["id","question"]);
    assert.ok(C.reviewProbe(reply.id).length>8);
  }
  assert.throws(()=>C.reviewProbe("__proto__"));
});
