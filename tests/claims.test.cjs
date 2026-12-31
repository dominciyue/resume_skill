"use strict";
const {test}=require("node:test"), assert=require("node:assert/strict");
const C=require("../offer-helper/skills/offer-helper/scripts/coach.js");
const context={project:"练习",stage:"实习",role:"软件开发",version:"A"};
function check(resume,facts=[]) {return C.plan({context,resume,facts});}
const fact=(text,extra={})=>({text,source:"本人说明",type:"本人动作",...extra});
const measured=(text,basis)=>fact("压测"+text,{type:"模拟测试",basis,source:"测量记录"});
const accepted=f=>check(f.text,[f]).draft.length===1;
test("区分增量倍数和最终倍数，识别中文数量和没有动词的倍数",()=>{
  for(const [word,good] of [["提升 3 倍",true],["提高到原来的4倍",true],["变为四倍",true],
    ["提升4倍",false],["增加至3倍",false],["翻倍",false],["降低两倍",false],["快了80倍",false],
    ["加速 80x",false],["最高可达80倍",false],["增加 100%",false],["增长至四十倍",false]])
    assert.equal(accepted(measured("吞吐"+word,"100 条/分 → 400 条/分")),good,word);
  assert.ok(accepted(measured("耗时减半","1 s → 500 ms")));
  assert.ok(!accepted(measured("耗时减半","1 s → 900 ms")));
});
test("复合单位相容才换算，未知单位、零分母和错误数量级保守处理",()=>{
  for(const [word,basis,good] of [["速率提升2907.5%","266 条/分 → 8,000 条/分",true],
    ["速率提升30倍","266条/分 → 8000条/分",false],["速率提升80倍","266条/分 → 8000条/分",false],
    ["速率达到原来的约30倍","266条/分 → 8000条/分",true],
    ["速率提升100%","60条/分 → 2条/秒",true],["速率提升100%","60条/秒 → 120次/秒",false],
    ["响应下降一半","1秒 → 700ms",false],["带宽提升100%","10MB/s → 20MB/s",true],
    ["带宽提升100%","10MB/s → 20Mb/s",false],["吞吐提高一倍","0 QPS → 5 QPS",false],
    ["效率提升4倍","每月1次 → 每周1次",false],["吞吐翻倍","20怪单位 → 40怪单位",false],
    ["召回率提升20.2个百分点","61.4% → 81.6%",true],["召回率提升20.2%","61.4% → 81.6%",false],
    ["召回率提升32.9%","61.4% → 81.6%",true],["吞吐增长20%","1.5万条/分钟 → 300条/秒",true]])
    assert.equal(accepted(measured(word,basis)),good,word+" / "+basis);
});
test("给出的前后值也与材料交叉核对，禁止只校验算式",()=>{
  const basis="同一机器 80ms → 40ms";
  assert.ok(accepted(measured("延迟从80ms降至40ms",basis)));
  assert.ok(!accepted(measured("延迟从80ms降至20ms",basis)));
  assert.ok(!accepted(measured("延迟从80ms降到20ms，降低50%",basis)));
  assert.ok(!accepted(measured("延迟从80ms提升到40ms",basis)));
  assert.ok(!accepted(measured("速率从1未知单位提升到2未知单位","1→2")));
  assert.ok(!accepted(measured("吞吐从1kQPS提升到2kQPS","1kQPS→3kQPS")));
  assert.ok(accepted(measured("吞吐从1kQPS提升到2kQPS","1000QPS→2000QPS")));
  assert.ok(!accepted(measured("准确率从百分之八十提升到百分之九十","80%→88%")));
  assert.ok(accepted(measured("准确率从百分之八十提升到百分之九十点五","80%→90.5%")));
  assert.ok(!accepted(fact("训练集准确率为百分之九十五")));
  assert.ok(!accepted(measured("测试集准确率为95%","训练集 95%")));
});
test("有限等义句可追溯，复制时仍用原始事实",()=>{
  for(const [a,b] of [["担任技术训练项目组长","在技术训练项目中担任组长"],["补充了数据表的字段语义和业务样例","为表检索补充业务样例及字段说明"],
    ["使用 ASR 模型筛选唤醒音频","用语音识别模型做唤醒音频过滤"],["负责视频导入与裁剪模块的开发维护","开发并维护视频的导入和裁剪模块"],
    ["实现同一缓存键的并发请求合并","合并同时访问同一个缓存键的请求"],["负责订单管理模块开发与维护","开发并维护订单管理模块"],
    ["使用 Vue3 开发搜索页面","用 Vue3 实现搜索页面"],["使用 Astro 搭建博客站点","用 Astro 构建博客站点"],
    ["担任课程检索项目组长","在课程的检索项目中担任组长"]]){
    const r=check(b,[fact(a)]); assert.equal(r.rows[0].risk,"低",b);
    assert.equal(r.rows[0].match,"equivalent");assert.deepEqual(r.rows[0].evidence,["E1"]);
    assert.equal(r.draft[0].text,a);
  }
});
test("等义判断保留角色、否定、项目对象、单位、事件顺序和技术指标",()=>{
  for(const [a,b] of [["参与评审登录流程","独立实现登录流程"],["负责订单模块开发","负责订单模块开发维护"],
    ["开发订单组件","未开发订单组件"],["先失效再写入","先写入再失效"],["负责模块测试","带领团队完成模块测试"],
    ["使用 Vue3 开发页面","用 Vue2 实现页面"],["排查故障","解决故障"],["编写脚本","运行脚本"],
    ["开发并维护导入模块","开发并维护导出模块"],["训练集准确率95%","测试集准确率95%"]]){
    assert.notEqual(check(b,[fact(a,{basis:"内部记录"})]).rows[0].risk,"低",b);
  }
});
test("只见仓库或测试代码时不能认领个人成果，确认仅限原句",()=>{
  const item=fact("编写组件测试",{source:"aa1289abc1 ui/modal.test.ts:5"});
  assert.ok(!accepted(item));assert.ok(accepted({...item,attested:item.text}));
  assert.ok(!accepted({...item,text:"实现弹窗组件",attested:item.text}));
  assert.ok(!accepted(fact("所有测试均已通过",{source:"单测源码"})));
  assert.ok(accepted(fact("回归测试全部通过",{source:"CI 执行报告",basis:"同一版本全部用例已通过"})));
  assert.ok(!accepted(fact("独自负责全部业务开发",{basis:"项目仓库"})));
});
test("没有验证的全称断言和运行结果进入高风险",()=>{
  for(const s of ["五十笔并发测试全部通过且从未出现负余额","所有弹窗单测均已通过","跨节点请求永远只加载一次","保证零错误","全量测试通过","我独自编写所有组件"]){
    assert.equal(check(s).rows[0].risk,"高",s);
    assert.ok(!accepted(fact(s)),s);
  }
});
test("项目优先选题，不把技术开发一律变成调试题",()=>{
  for (const [s,t] of [["并发交易实现幂等","idempotency"],["用 Vitest 编写组件测试","test"],
    ["实现弹窗组件","component"],["相机模块的设计与开发","media"],["实现同 Key 请求合并","cacheLoad"],
    ["使用 Nuxt 完成服务端渲染","rendering"],["编写模型训练脚本","model"],["开发缓存接口","cache"],
    ["安卓应用支持拍照上传","media"],["使用 Vitest 测试，搭建文档站","test"]]){
    assert.equal(check(s).practice[0].topic,t,s);
  }
  for(const spec of Object.values(C.bank)) for(const q of spec.questions) {
    assert.equal(q.match(/[?？]/g)?.length,1,q);
    assert.doesNotMatch(q,/分别|以及|凭什么|leader|follower|参考答案/i);
  }
});
test("不能把结业改成获奖，把团队功能改成个人训练",()=>{
  for(const [text,claim] of [["训练营结业","项目获得二等奖"],["项目提供分类结果","自行训练了分类模型"]]){
    const r=check(claim,[fact(text,{type:"团队成果"})]);
    assert.equal(r.counts.高,1); assert.deepEqual(r.draft,[]);
  }
  assert.deepEqual(C.topicsFor("训练营"),[]);
  assert.ok(accepted(fact("通过测试集评估模型")));
});
test("单次观测保留范围，隔离仿真、业务需求、复现和成本估算",()=>{
  for(const [text,basis,type] of [
    ["预计节省调用成本60%","方案估算"],["实际支撑40并发","40并发为业务需求"],
    ["压测耗时下降50%","预计120ms→60ms","模拟测试"],
    ["真机任务成功率达到50%以上","仿真任务记录"],
    ["线上响应时间降低30%","模拟环境100ms→70ms","线上实测"],
    ["独创基础模型","本人负责复现公开模型"],["仿真任务成功率达到50%","评估表50%以上","模拟测试"]
  ]) assert.ok(!accepted(fact(text,{basis,type:type||"本人动作"})),text);
  assert.ok(accepted(fact("仿真任务成功率达到50%以上",{type:"模拟测试",basis:"评估表记录 20 次同版本仿真，成功率50%以上"})));
  assert.equal(check("独创基础模型").counts.高,1);
});
test("追问聚焦首答新增主张。补答单列，不归入首答或另算进步",()=>{
  for(const [s,id] of [["切分忘了，规划里是80并发，所以系统扛住了","capacity"],
    ["仿真正确就代表实机达标","simulation"],["拿训练集的结果写榜单","dataset"],
    ["仓库里有回归用例，证明都通过了","execution"],["每个进程只有一份，所以两台机器也只执行一次","across"],
    ["已经查重，肯定不重复扣","replay"],["模块都是我写的","ownership"],
    ["服务端渲染就没有问题了","rendering"],["发布了几个镜像就能说明效率提升","efficiency"],
    ["已经忘了","recovery"],["正常返回了","evidence"]]){
    const r=C.plan({context,resume:"一个项目",answer:s});
    assert.equal(r.followUp.id,id,s);assert.equal(r.followUp.question.match(/？/g).length,1);
  }
  const record={context,topic:"metric",day:"2026-08-01",level:5,variant:0,result:"gap",hinted:false,
    note:"估算就是结果",probe:{id:"capacity",note:"只有目标，缺记录"}};
  assert.equal(C.history([record])[0].probe.note,record.probe.note);
  assert.equal(C.progress(context,[record],"metric").count,1);
  assert.equal(C.progress(context,[record],"metric").last.note,record.note);
  for(const probe of [{id:"__proto__",note:"错误"},{id:"capacity",note:"a@example.org"},null])
    assert.throws(()=>C.history([{...record,probe}]));
  assert.throws(()=>C.followUp("a@example.org"));
});
