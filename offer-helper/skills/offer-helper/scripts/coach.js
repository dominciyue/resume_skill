/* Shared by the Skill CLI and the self-contained offline practice page. No I/O here. */
"use strict";
const Coach = (() => {
  const factTypes = ["本人动作", "模拟测试", "线上实测", "仅讨论", "团队成果", "待核实", "有冲突"];
  const sensitive = /[\w.+-]+@[\w.-]+\.\w+|(?:^|\D)1[3-9]\d{9}(?!\d)|https?:\/\/|(?:[a-z]:\\|\/Users\/|\/home\/)|(?:token|password|secret)\s*[:=]|gh[pousr]_\w{15}/i;
  const digits = /\d+(?:[,.]\d+)*\s*(?:%|％|倍|万|亿|毫秒|ms|秒|分钟|小时|天|并发|人|用户|条|次|个|台|篇|qps|rps|tps|req\/s|fps|mb|gb|kb|s\b)|(?:QPS|TPS|吞吐量|命中率|准确率|召回率|F1|AUC|P(?:50|90|95|99))\s*[为至:=约达]*\s*\d+(?:\.\d+)?|(?:百万|千万|上万|数万|数十万|翻倍)/ig;
  const tests = /课程模拟|实验环境|压测|模拟|仿真|本地跑|JMeter|离线评测|测试集/i;
  const live = /生产环境|线上(?!课程)|实际用户|真实用户|同时在线|日活|月活|投产|正式上线|万人使用|DAU\b|MAU\b/i;
  const norm = s => s.normalize("NFKC").trim().replace(/\s+/g, " ").replace(/[。;]+$/, "");
  const measurements = s => (claims.numeric(s).match(digits) || []).map(norm);
  const unique = xs => [...new Set(xs)];
  const metricNames = s => unique((norm(s).toLowerCase().match(/p(?:50|90|95|99)\b|qps|tps|rps|lcp|吞吐量|准确率|召回率|命中率|响应时间|首屏耗时|采集速率|采集速度/g) || []));
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  function requireThat(ok, message) {
    if (!ok) throw new Error(message);
  }
  function text(value, len, blank = false) {
    requireThat(typeof value === "string" && value.length <= len && (blank || value.trim()), "请检查文本是否为空或过长。");
    return value.trim();
  }
  function context(value) {
    const data = {};
    for (const key of ["project", "role", "stage", "version"]) {
      data[key] = text(value?.[key], 50);
      requireThat(!sensitive.test(data[key]) && !/[\r\n]/.test(data[key]), "请用不含身份或联系方式的项目和版本代号。");
    }
    requireThat(["实习", "校招"].includes(data.stage), "请选择实习或校招。");
    return data;
  }
  const same = (a, b) => ["project", "role", "stage", "version"].every(key => a[key] === b[key]);

  const claims = typeof module !== "undefined" && module.exports ? require("./claims.js") : ClaimChecks;
  const jobs = typeof module !== "undefined" && module.exports ? require("./job.js") : JobReview;
  const {verifyDelta} = claims;

  // A source is an explicit, scoped statement. A SHA alone is never an assertion.
  function prepareFact(item, index, ctx) {
    requireThat(factTypes.includes(item?.type), "请选择材料类型。");
    const data = {
      id: "E" + (index + 1), type: item.type, text: text(item.text, 420, true),
      source: text(item.source || "", 220, true), basis: text(item.basis || "", 240, true),
      project: text(item.project ?? ctx.project, 50),
    };
    const s = data.text;
    if (item.attested && item.attested===s) data.attested=s;
    const blocked = claims.guard(data,Boolean(data.attested));
    if (!s) blocked.push("缺事实内容");
    if (data.project !== ctx.project) blocked.push("来自其他项目");
    if (/^团队|^小组|由队友|^全组/.test(s) && data.type !== "团队成果") blocked.push("需要注明本人动作");
    if (!data.source) blocked.push("缺来源");
    if (["待核实", "有冲突", "团队成果"].includes(data.type)) blocked.push(data.type);
    if (/待核实|暂缺|未经确认|不确定|___|尚未|计划中|或许|可能做到|明显|极大地|大幅|海量|精通/.test(s)) blocked.push("尚待核实");
    if (sensitive.test([s,data.source,data.basis,data.project].join(" "))) blocked.push("请先脱敏");
    if (data.type === "仅讨论" && (!/讨论|评审|调研|提议/.test(s) || /实现了|并实现|落地|部署|上线|已完成|提升|修复/.test(s))) blocked.push("讨论不能算实现");
    if (data.type === "模拟测试" && (!tests.test(s) || live.test(s))) blocked.push("标明模拟或压测范围");
    if (data.type === "线上实测" && (!live.test(s) || tests.test(s) || tests.test(data.basis))) blocked.push("核对实际运行环境");
    if ((live.test(s) || /上线|投入使用|生产级/.test(s)) && data.type !== "线上实测") blocked.push("缺线上实测依据");
    if (data.type === "线上实测" && !data.basis) blocked.push("缺线上观测范围");
    const splits = value=>unique(value.match(/训练集|验证集|测试集|榜单/g)||[]);
    const scope=splits(data.basis);
    if(scope.length && splits(s).some(name=>!scope.includes(name))) blocked.push("数据集或榜单口径与材料不一致");
    const quantified=s.replace(/[一二两三四五六七八九\d]人(?:课程项目|团队|小组|课设)/g,"小组");
    if (measurements(quantified).length && !data.basis) blocked.push("缺数字口径");
    if (claims.improving(s) && (!data.basis || /无基线|无对照|缺基线|待核实|找不到/.test(data.basis) ||
        !/基线|对照|从.+(?:到|至)|前.+后|→|->|\d.+(?:到|至)/.test(data.basis))) blocked.push("缺同条件基线");
    else if (data.basis) {
      const issue = verifyDelta(s, data.basis);
      if (issue) blocked.push(issue);
    }
    return {...data, blocked, ready: blocked.length === 0};
  }

  const rules = {
    conflict: ["高", "存在相互矛盾的记录，先核对版本与来源。", "ownership"],
    role: ["高", "核对个人分工，仓库归属或团队成果无法证明独立主导。", "ownership"],
    award: ["高", "请核对获奖记录、赛道和个人角色。参赛、结业及获奖需分别确认。", "ownership"],
    live: ["高", "核对线上依据，课程模拟和实际用户要分开写。", "metric"],
    action: ["高", "动作没有对应证据。讨论、实现、定位、修复要分别核对。", "ownership"],
    run: ["高", "存在用例不能证明执行通过，请核对实际版本和运行报告。", "test"],
    absolute: ["高", "缺少边界或使用了绝对承诺。改为可复查的条件和观察。", "architecture"],
    number: ["高", "数字或单位没有同一事实支持。检查环境、样本、时间窗。", "metric"],
    baseline: ["高", "变化幅度缺少同条件前后记录，先删掉效果结论。", "metric"],
    vague: ["中", "换成能举出代码或实验依据的具体做法。", "architecture"],
    source: ["中", "未找到可直接对应的事实。请核实主语、动作及来源。", "ownership"],
  };
  function clauses(resume) {
    return resume.split(/\r?\n/).flatMap((line, i) =>
      line.replace(/^\s*(?:[-*•]|\d+[.)、])\s*/, "")
        .split(/[。；;，]|,(?!\d)|(?=并(?:且)?(?:独立|主导|上线|修复|实现|完成|提升|降低|部署|搭建|设计))/)
        .map(s => s.trim()).filter(Boolean).map(s => ({line:i+1, text:s})));
  }
  function audit(input) {
    const ctx = context(input.context);
    const resume = text(input.resume, 12000);
    const jd=text(input.jd??"",6000,true);
    requireThat(!sensitive.test(jd),"请先删去 JD 中的联系方式、网址和敏感字段。");
    const raw = input.facts ?? [];
    requireThat(Array.isArray(raw) && raw.length <= 100, "每次最多核对 100 条材料。");
    const facts = raw.map((f, i) => prepareFact(f, i, ctx));
    const local = facts.filter(f => f.project === ctx.project);
    const disputed = local.some(f => f.type === "有冲突");
    const ready = local.filter(f => f.ready);
    const signatures = ready.map(f=>claims.signature(f.text));
    const lines = resume.split(/\r?\n/).map(norm);
    const rows = clauses(resume).map(row => {
      const s = row.text;
      const exact = ready.filter(f => norm(f.text) === norm(s) ||
        norm(f.text) === lines[row.line-1]);
      const sig=claims.signature(s);
      const direct=exact.length || !sig ? exact : ready.filter((f,i)=>signatures[i]===sig);
      const ids = new Set();
      // Match whole claims, never isolated keywords, code lines or coinciding numbers.
      if (disputed) ids.add("conflict");
      if (!direct.length) {
        if (claims.exclusive.test(s) || /全栈|负责人/.test(s)) ids.add("role");
        if (/获奖|荣获|获.{0,12}奖|[一二三特]等奖|冠军|亚军|季军|名列前/.test(s) && !/未获|无奖|没有获/.test(s)) ids.add("award");
        if (claims.execution.test(s)) ids.add("run");
        if (claims.absolute.test(s)) ids.add("absolute");
        if (live.test(s) || /上线|投入使用|生产级/.test(s)) ids.add("live");
        if (/落地|修复|解决|消除|实现|设计|完成|部署|重构|开发|搭建|构建|自行|训练了|训练.{0,12}模型|负责|编写|维护/.test(s) && !ids.has("role")) ids.add("action");
        if (measurements(s).length) ids.add("number");
        if (claims.improving(s)) ids.add("baseline");
        if (!ids.size) ids.add("source");
      }
      if (/精通|熟练掌握|大幅|显著|海量|业内领先|非常高|很多|明显/.test(s)) ids.add("vague");
      const issues = [...ids].map(code => ({code, risk:rules[code][0], reason:rules[code][1], topic:rules[code][2]}));
      if (!disputed && ids.has("baseline")) {
        const names = metricNames(s);
        const comparable = local.filter(f=>["模拟测试","线上实测"].includes(f.type) &&
          f.basis && f.source && names.length===1 && metricNames(f.text).includes(names[0]));
        if (comparable.length===1) {
          const f=comparable[0], issue=verifyDelta(s, f.basis);
          if (issue) issues.find(i=>i.code==="baseline").reason=f.id+" 供核对。"+issue+"。请确认指标、环境与个人分工。";
        }
      }
      const risk = issues.some(r => r.risk === "高") ? "高" : issues.length ? "中" : "低";
      const tech=topicsFor(s)[0] || topicsFor(lines[row.line-1])[0];
      const topic=ids.has("role") || disputed ? "ownership" : ids.has("run") ? "test"
        : ["number","baseline","live"].some(k=>ids.has(k)) ? "metric" : tech || issues[0]?.topic || "architecture";
      const match=disputed || !direct.length ? null : exact.length ? "exact" : "equivalent";
      return {...row, risk, match, evidence:disputed ? [] : direct.map(f => f.id), issues, topic};
    });
    requireThat(rows.length, "请先贴出要检查的简历原句。");
    // Assemble exclusively from confirmed inputs. Keep trace IDs out of the copyable text.
    let draft = disputed ? [] : ready.filter((f, i) =>
      ready.findIndex(x => norm(x.text) === norm(f.text)) === i).map(f => ({id:f.id, text:f.text, source:f.source}));
    let job=jd ? jobs.analyze(jd,resume,disputed?[]:ready,draft) : null;
    if(job) draft=job.order.map(id=>draft.find(d=>d.id===id));
    const limit=input.maxChars;
    const omitted=[];
    if(limit!==undefined){
      requireThat(Number.isInteger(limit)&&limit>=1&&limit<=12000,"正文上限应为 1 到 12000 的整数。");
      let used=0;
      draft=draft.filter(item=>{
        const cost=Array.from(item.text).length+(used?1:0);
        if(used+cost>limit){omitted.push(item);return false;}
        used+=cost;
        return true;
      });
      // A matched evidence ID can still be absent from the final text.
      if(job&&omitted.length) job=jobs.analyze(jd,resume,ready,draft);
    }
    const length=Array.from(draft.map(item=>item.text).join("\n")).length;
    const priority = rows.slice().sort((a,b) => "高中低".indexOf(a.risk) - "高中低".indexOf(b.risk));
    const topics = unique([...priority.filter(r=>r.issues.length).map(r=>r.topic),
      ...priority.flatMap(r => r.issues.map(i=>i.topic)),
      ...ready.flatMap(f => topicsFor(f.text)), ...rows.flatMap(r => topicsFor(r.text)), "architecture"]);
    return {context:ctx, facts, rows, draft, length, omitted, topics, ...(job?{job}:{}), counts:Object.fromEntries(
      [..."高中低"].map(risk => [risk, rows.filter(r => r.risk === risk).length]))};
  }
  function topicsFor(s) {
    const found=Object.keys(bank).filter(k => bank[k].match?.test(s));
    for(const name of ["idempotency","cacheLoad","rendering","media","test","component","cache"])
      if (found.includes(name)) return unique([name,...found]);
    if (/乐观锁|超卖|并发更新|事务冲突/.test(s)) return unique(["concurrency", ...found]);
    if (/向量检索|RAG\b/i.test(s)) return unique(["retrieval", ...found]);
    return found;
  }

  // Each item covers one comparable competency. Variants are prompts, never project claims.
  const bank = {
    ownership: {
      name:"个人分工", level:1,
      questions:["这段经历里，哪项交付可以具体归到你本人？","如果撤掉你负责的部分，项目会有什么可观察的变化？","选一次协作交接，你具体交付了什么？"],
      check:"区分团队背景与个人动作，指向一处改动和可观察结果。", exercise:"用 10 分钟对照一笔提交，画出自己和队友的分界。"
    },
    architecture: {
      name:"架构与取舍", level:2,
      questions:["沿一条真实请求或数据流从入口讲到输出，哪一步最值得保留？","如果删掉项目里一个主要依赖，哪段逻辑必须重写？","把项目移到资源更少的设备上，你会首先验证哪项设计取舍？"],
      check:"说清输入输出、组件边界、原始约束和备选方案。",exercise:"用 15 分钟画出一条最短调用路径，标明一个可替代组件。"
    },
    entry: {
      name:"接口契约", level:3, match:/接口|路由|HTTP|API\b|Controller/i,
      questions:["同一请求被连续提交两次，第二次调用会返回什么？","如果客户端在提交后超时，你怎样判断后端到底有没有完成？","旧客户端缺少新增字段时，这个入口会怎样处理？"],
      check:"沿入口、校验、状态变化和返回值逐步说明，区分现状与改进设想。",exercise:"用 20 分钟对照一个真实接口补写失败路径示例。"
    },
    database: {
      name:"数据库查询", level:3, match:/MySQL|PostgreSQL|索引|数据库|SQL\b/i,
      questions:["选出项目里最常用的一次查询，数据量增加后如何定位耗时？","某条查询在两组数据上耗时悬殊，你准备如何解释？","给查询增加一个过滤条件后变慢，你先拿什么记录判断原因？"],
      check:"从真实查询出发，能解释执行路径、数据分布和验证办法。",exercise:"用 20 分钟保留两组查询计划，指出差异来自哪里。"
    },
    concurrency: {
      name:"并发与事务", level:4, match:/锁|并发|超卖|事务|version|版本号|受影响行数|原子|扣减|synchronized/i,
      questions:["如果两个请求同时争用最后一份资源，未成功的一方如何知道结果？","假设两次更新都读到了同一个旧值，最终写入结果由什么决定？","原请求超时后重发，怎样判断一次操作有没有生效两次？"],
      check:"给出具体时序、成功与失败信号和失败后的处理边界。",exercise:"用 20 分钟画两条并发时序，分别口述成功和失败路径。"
    },
    cache: {
      name:"缓存一致性", level:4, match:/Redis|缓存|Cache-Aside/i,
      questions:["状态刚更新，另一个用户仍读到旧值。你沿什么顺序排查？","若一次更新只完成了一半，旧值会留多久？","同一个数据被两条入口修改，怎样找出漏掉的更新路径？"],
      check:"讲清读写顺序、旧值出现的窗口、可观察信号以及恢复条件。",exercise:"用 20 分钟画出两个入口和缓存失效的时序。"
    },
    frontend: {
      name:"前端异步与状态", level:4, match:/Vue|React|前端|异步|组件|渲染|首屏/i,
      questions:["用户连续切换筛选项，旧请求最后返回，页面应该显示哪次结果？","用户离开页面再返回时，怎样确认页面上的数据仍属于当前用户操作？","网络恢复后两个请求先后完成，如何证明界面没有被过时结果覆盖？"],
      check:"解释状态归属、请求生命周期、竞态和可重复的验证步骤。",exercise:"用 15 分钟模拟反序响应，记录状态变更的时间线。"
    },
    model: {
      name:"模型评估", level:4, match:/数据集|训练(?!营)|AUC|准确率|模型|验证集|分类器|F1\b/i,
      questions:["换一批数据后指标下降，你会怎样检查原评估是否过于乐观？","同一用户的样本跨越训练集和验证集，会怎样影响你的结论？","如果上线数据来自更晚的时间段，你如何重新评估现有模型？"],
      check:"区分训练和评估数据，交代划分、基线、指标选择和偏差。",exercise:"用 25 分钟记录一次按实体或时间重新划分的对照实验设计。"
    },
    retrieval: {
      name:"检索与生成", level:4, match:/RAG\b|检索|向量库|召回率|重排|大模型/i,
      questions:["答案引错了文档，你怎么区分问题出在检索还是生成？","知识库刚更新，回答还引用旧条目，你会怎样定位？","两个相近问题返回完全不同的出处，你如何复现并判断好坏？"],
      check:"明确期望来源、检索结果、生成依据和错误分类。",exercise:"用 20 分钟整理三个带预期出处的查询，分别记录命中和回答。"
    },
    test: {
      name:"测试与回归", level:3, match:/测试(?!集)|断言|回归(?:用例|测试)|单测|用例|覆盖率|vitest|pytest|junit/i,
      questions:["挑一个测试，如果把对应实现改错，它怎样暴露问题？","项目里哪个边界条件最容易被现有测试漏掉？","当同一条测试偶尔失败，你怎样缩小复现范围？"],
      check:"说明准备数据、触发步骤、可观察结果和明确的失败条件。",exercise:"用 15 分钟为一个边界补上能先失败再通过的用例。"
    },
    debug: {
      name:"定位与修复", level:3, match:/排查|定位|修复|故障|日志|异常/i,
      questions:["你用哪条观察把怀疑变成了可复现的问题？","换一个相同症状的错误，你怎么排除另一种原因？","改动前后，什么实验可以证明根因真的被消除了？"],
      check:"分清观察、假设、定位、修复、回归中哪些已经亲自做过。",exercise:"用 15 分钟写下最小复现和一条排除其他原因的证据。"
    },
    metric: {
      name:"指标口径", level:5, match:/P99|压测|QPS|吞吐|延迟|并发|%|毫秒|LCP|耗时/i,
      questions:["要复现这个数字，最先需要核实哪项测量条件？","如果另一组同学跑出了不同结果，哪些条件应先对齐？","如果只能保留一张原始记录，你如何让人看懂这个指标的边界？"],
      check:"说明环境、样本或时间窗、单位和对照，明确测试与真实使用的区别。",exercise:"用 20 分钟找回原始报告，记录配置、指标定义和可复现步骤。"
    },
    idempotency: {
      name:"幂等与重放",level:4,match:/幂等|重复扣|重复支付|重复下单|重复交易|重复消费|并发交易/,
      questions:["同一笔操作的两个副本同时首次到达，最终会生效几次？","执行成功但回执丢失，重发后应该看到什么结果？","前一次操作只执行了一半，再次到达时会发生什么？"],
      check:"区分顺序重放和并发首次到达，指出约束生效位置及失败路径。",exercise:"用 15 分钟画两条相同请求的执行时序，核实一次失败的写入。"
    },
    cacheLoad: {
      name:"并发加载",level:4,match:/同(?:一|一个)?\s*(?:key|缓存键)|请求合并|合并.{0,15}请求|缓存击穿|single.?flight|加载协调|共享.{0,8}future/i,
      questions:["同一资源的多个请求同时到达，会触发多少次实际加载？","请求落在不同实例时，原来的结论还成立吗？","执行加载的节点突然退出，其余请求会怎样结束？"],
      check:"区分进程内和跨实例的协调范围，说明失败时等待者的行为。",exercise:"用 20 分钟对比单进程与多实例的加载次数及失败记录。"
    },
    component: {
      name:"组件生命周期",level:4,match:/弹窗|对话框|组件库|组件|弹层|dialog|modal/i,
      questions:["用户在组件显示前就取消操作，最终会看到什么？","组件被反复挂载后，一次操作可能触发几次响应？","视图切换后旧操作才完成，会影响当前组件吗？"],
      check:"按真实触发顺序解释状态归属、清理时机和可观察结果。",exercise:"用 15 分钟重现一次快速切换，保留最终可见状态的断言。"
    },
    media: {
      name:"音视频处理",level:3,match:/视频|相机|拍照|录制|音频|帧率|播放器|音视频|编解码/,
      questions:["从输入到最终输出，数据在项目中经过哪些处理环节？","切换到后台再回来，正在处理的数据会怎样？","同一份输入在另一台设备上表现不同，先怎样缩小排查范围？"],
      check:"说清实际处理顺序、本人负责的模块和一条可观察的失败路径。",exercise:"用 15 分钟画出输入、处理、输出的链路，标注本人改动。"
    },
    rendering: {
      name:"服务端渲染",level:4,match:/服务端渲染|服务器端渲染|nuxt|SSR\b|next\.js/i,
      questions:["首次打开详情页时，最早返回的页面包含哪些数据？","从列表跳到详情页，数据加载过程与直接刷新有什么差别？","初始页面和交互后的内容不一致，你从哪里开始查？"],
      check:"分清服务端和浏览器执行时机、请求次数、首屏内容与交互状态。",exercise:"用 15 分钟比较一次刷新和站内跳转的请求记录。"
    }
  };

  // A probe tests one claim in the latest answer. It never marks that answer correct.
  const probes = {
    loadTime: [/(?:并发|负载|流量|请求量).{0,24}(?:耗时|延迟|响应时间)|(?:耗时|延迟|响应时间).{0,24}(?:并发|负载|流量|请求量)/, "怎样验证负载变化后同一操作的耗时是否符合刚才的判断？"],
    compatibility: [/(?:所有|各类|手机|不同|多种|缩小|换).{0,8}浏览器|机型|手机端|多端|不同尺寸|兼容性|响应式布局|所有设备/, "假设换一种设备，怎样验证刚才描述的页面行为？"],
    comparison: [/(?:工作点|同一阈值).{0,45}(?:同时|两项|两组|一起)|(?:误报|漏报|漏检|误检|精确率|召回率).{0,32}(?:同时|一起|也|又).{0,14}(?:误报|漏报|漏检|误检|精确率|召回率)/, "怎样判断这两项结果能否在同一条件下成立？"],
    restart: [/重启|重开|断点续|断点恢复|保留进度|丢进度|恢复执行|续跑/, "如果进程中断后重新启动，怎样确定任务会从哪里继续？"],
    pipeline: [/(?:检测|识别|召回|检索|局部|上游).{0,40}(?:等于|代表|说明|证明|所以|最终|下游|一定|肯定|就能)/, "你用什么最终任务的结果来检验上游这一步的改善？"],
    aggregate: [/(?:一次|一条|一组|一笔|一个|单次|个别).{0,40}(?:整体|总体|平均|成本|成功率|全部|百分之百|稳定)|(?:成功率|准确率|稳定性).{0,15}(?:提高|提升|改善)/, "要判断整体表现是否变化，你会拿哪两组结果做对照？"],
    cost: [/成本|费用|开销|计费|省钱/, "按同一批任务计算，实际消耗能从哪项记录核对？"],
    stream: [/首(?:段|块|个字)|第一(?:次显示|段|块)|断流|流式|流结束|逐字显示/, "如果只收到前半段内容，你依据什么判断这次响应已经完整结束？"],
    contract: [/接口文档|接口约定|字段.{0,8}(?:一致|匹配)|返回格式|契约|响应体/, "怎样用一次实际请求的返回内容检验你的判断？"],
    sideEffect: [/(?:CAS|状态机|事务|原子操作|锁).{0,52}(?:调用|发出|外部|支付|发送|扣款)|重复投递|重复消费/i, "假设外部请求已发出但本地进程随即退出，重做时会发生什么？"],
    sample: [/挑出|挑选|选出.{0,8}样|个例|几个例|用户都|所有用户|样例|样本.{0,8}(?:代表|外推)/, "这些例子是怎样选出来代表目标人群的？"],
    capacity: [/计划|预计|预估|规划|需求|估算|设计容量/, "你说的这个目标，实际运行时有哪条记录可以对照？"],
    simulation: [/仿真|模拟器|真机|实机/, "要判断实际设备上的表现，能查到哪一次设备端的任务结果？"],
    dataset: [/训练集|测试集|验证集|榜单|竞赛成绩|另一个实验/, "这个结果对应的那批样本来自哪一次评估？"],
    execution: [/(?:测试|用例|单测|断言).{0,22}(?:通过|跑过|肯定|证明|全绿)|全(?:部)?跑通/, "怎样核实当前版本的测试是否通过？"],
    delivery: [/(?:页面|按钮|前端|界面|演示|能点).{0,46}(?:上线|后台|后端|打通|链路|成功)|已经上线/, "从一次实际操作中，哪条记录能说明请求最终到达了哪一步？"],
    across: [/跨(?:机器|实例|进程|节点)|多(?:个)?(?:进程|节点|实例)|两台|另一(?:台|个实例)|每个进程/, "假设两个实例同时首次收到请求，实际工作会执行几次？"],
    replay: [/查重|消息(?:编号|号|标识)|重复扣|幂等|重放/, "假设同一笔业务的两次请求交错进行，最终状态由哪一步决定？"],
    ownership: [/我(?:自己|本人|独立|主导|训练)|独自|都是我|我一个人|我写的|负责全部/, "你能用哪一项具体交付说明这部分工作属于你？"],
    rendering: [/SSR|服务端渲染|服务器生成|Markdown/i, "浏览器收到这份页面内容后，接下来会怎样处理它？"],
    efficiency: [/提速|效率|节省|降本|耗时|降低|提升|快了|翻倍|倍|百分点|[%％]/, "这个变化是用哪两次可比的观察算出来的？"],
    recovery: [/忘了|不清楚|(?:^|我|暂时|还)不会(?:答|做|解释|[。，！]|$)|不知道|没做过/, "回到你亲自操作的部分，最后能确认的一个现象是什么？"],
    evidence: [/.*/, "刚才的判断能用项目中的哪一项记录检验？"]
  };
  const reviewSteps={
    loadTime:"固定数据和操作，比较两档负载下同一口径的耗时，标明有没有实测。",
    compatibility:"把观察过的设备与浏览器列出来，另选一种环境重复同一操作。",
    comparison:"分别列出每项结果对应的数据、阈值和固定条件，再检查能否合并解读。",
    restart:"画出中断时点，对照重启前后的任务状态，区分设计与实际记录。",
    aggregate:"标出比较前后的样本范围、分母和失败案例，说明个例能证明什么。",
    cost:"对齐工作量和计费单位，把重试等额外消耗算入同一口径。",
    stream:"对照完整返回与中途断开两次记录，标出最后一个可确认的状态。",
    contract:"选一个字段，把约定、真实返回与页面显示放在同一行比较。",
    sideEffect:"画一条异常中断再重试的时序，分开数内部更新与外部调用。",
    pipeline:"用同一组样本分别查看中间结果和最终任务结果。",
    sample:"写下样本如何入选，再找一组未挑选的数据复核。",
    delivery:"从界面操作沿同一次请求查到最后可确认的处理位置。",
    capacity:"将预期容量和实测负载分列，只有实际记录能支持实绩。",
    simulation:"分列模拟环境与设备记录，保留各自的任务和次数。",
    dataset:"指明数据划分、评估版本和分母，避免跨实验替换。",
    execution:"用同一版本的执行记录核对测试结果。",
    across:"画出两个进程分别收到请求时，各自能看到的状态。",
    replay:"把两次请求交错排列，指出最终状态在哪一步决定。",
    ownership:"找一处本人交付，与同伴的工作分开说明。",
    rendering:"对照初始响应和浏览器处理后的页面。",
    efficiency:"取两次可比记录，核对测量条件、单位和方向。",
    recovery:"从一个亲自观察过的现象开始，标出记不清的部分。",
    evidence:"找一份能复核判断的记录，区分观察和推测。"
  };
  function reviewProbe(id) {
    requireThat(own(probes,id),"请检查追问题目。");
    return reviewSteps[id];
  }
  function followUp(answer) {
    const note=text(answer,420);
    requireThat(!sensitive.test(note),"请删去回答中的联系方式和敏感字段。");
    const id=Object.keys(probes).find(k=>probes[k][0].test(note));
    return {id,question:probes[id][1]};
  }

  function normalizeRecord(item) {
    const ctx = context(item.context);
    requireThat(own(bank, item.topic), "考点无法识别。");
    const spec = bank[item.topic];
    requireThat(Number.isInteger(item.variant) && item.variant >= 0 &&
                item.variant < spec.questions.length && item.level === spec.level, "题目版本或层级不匹配。");
    const day = text(item.day, 10);
    requireThat(/^\d{4}-\d\d-\d\d$/.test(day) && !isNaN(Date.parse(day)) &&
                new Date(day).toISOString().slice(0,10) === day, "记录日期无效。");
    requireThat(["independent","hint","gap"].includes(item.result), "只有完成作答后才能记录。");
    requireThat(typeof item.hinted === "boolean", "需要标记是否看过提示。");
    const note = text(item.note ?? "", 100, true);
    requireThat(!sensitive.test(note), "请删去摘要里的联系方式、密钥或路径。");
    const result = item.hinted && item.result === "independent" ? "hint" : item.result;
    const record={context:ctx, day, topic:item.topic, level:spec.level, variant:item.variant,
                  result, hinted:item.hinted || result === "hint", note};
    if(item.probe!==undefined) {
      const id=item.probe?.id;
      requireThat(note && typeof id==="string" && own(probes,id),"请检查追问题目和首答。");
      const reply=text(item.probe.note,100);
      requireThat(!sensitive.test(reply),"请删去追问摘要中的联系方式和敏感字段。");
      record.probe={id,question:probes[id][1],note:reply};
    }
    return record;
  }
  function history(items) {
    requireThat(Array.isArray(items) && items.length <= 2000, "复练文件无效或超过 2000 题。");
    return items.map(normalizeRecord).sort((a,b) => a.day.localeCompare(b.day));
  }
  function progress(ctx, items, topic) {
    ctx = context(ctx);
    requireThat(own(bank, topic), "请选择考点。");
    const spec = bank[topic];
    const scoped = history(items).filter(r => same(r.context,ctx) && r.topic === topic);
    const last = scoped[scoped.length - 1];
    let streak = [];
    for (const r of scoped) {
      if (r.result === "independent") streak.push(r);
      else streak = [];
    }
    const repeated = streak.some(r => r.day !== last.day && r.variant !== last.variant);
    const status = !last ? "未练" : last.result === "gap" ? "仍卡住" : last.result === "hint"
      ? "需要提示" : repeated ? "跨日变式已通过" : "本轮独立答出";
    const used = new Set(scoped.slice(-2).map(r => r.variant));
    const variant = spec.questions.findIndex((_, i) => !used.has(i));
    return {topic, name:spec.name, level:spec.level, status, count:scoped.length,
            previous:scoped[scoped.length - 2], last, variant,
            next:spec.questions[variant], exercise:spec.exercise};
  }
  function plan(input) {
    requireThat(input && (input.schema === undefined || input.schema === "offer-session/1"), "不支持的进度文件格式。");
    const report = audit(input);
    const items = history(input.history || []);
    const topics = unique([...report.topics, ...items.filter(r => same(r.context, report.context)).map(r => r.topic)]);
    const rank = ["仍卡住","需要提示","未练","本轮独立答出","跨日变式已通过"];
    const practice = topics.map(k => progress(report.context, items, k))
      .sort((a,b) => rank.indexOf(a.status) - rank.indexOf(b.status));
    return {...report, practice,...(input.answer ? {followUp:followUp(input.answer)} : {})};
  }
  // Summaries are private. Only include the selected record, never resume, JD or file paths.
  function recap(record) {
    const r=normalizeRecord(record), spec=bank[r.topic];
    const status={independent:"独立答出",hint:"借助提示",gap:"还没说清"}[r.result];
    const rows=[
      ["本题",spec.questions[r.variant]],["首答",r.note||"未附要点"],
      ...(r.probe?[["追问",r.probe.question],["补答",r.probe.note]]:[]),
      ["自评",status+(r.hinted&&r.result!=="hint"?"（看过提示）":"")],
      ["复核方法",r.probe?reviewProbe(r.probe.id):spec.check],
      ["下次练习",spec.exercise]
    ];
    return {title:r.day+" · "+spec.name+" · 情境 "+(r.variant+1),rows};
  }
  function schedule(practice,day) {
    // New topics aren't overdue. Keep unfinished work ahead of spaced practice.
    const rank=["仍卡住","需要提示","本轮独立答出"];
    return practice.filter(p=>p.last&&p.status!=="跨日变式已通过").map(p=>{
      const due=p.last.result!=="independent" || p.last.day<day;
      return {topic:p.topic,name:p.name,day:p.last.day,status:p.status,due,
        action:!due?"隔天再练":p.last.result==="independent"?"换题复测":"再练一道"};
    }).sort((a,b)=>Number(b.due)-Number(a.due)||rank.indexOf(a.status)-rank.indexOf(b.status)||a.day.localeCompare(b.day));
  }
  return {factTypes, bank, audit, plan, context, normalizeRecord, history, progress, same, topicsFor, followUp, reviewProbe, recap, schedule,
          isSensitive: value=>sensitive.test(value), requiresConfirmation: source=>claims.codeOnly.test(source)};
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = Coach;
  if (require.main === module) {
    try {
      const input = JSON.parse(require("node:fs").readFileSync(0, "utf8").replace(/^\uFEFF/, ""));
      console.log(JSON.stringify(Coach.plan(input), null, 2));
    } catch (error) {
      console.error(error instanceof SyntaxError ? "请输入有效的 UTF-8 JSON。" : error.message);
      process.exitCode = 2;
    }
  }
}
