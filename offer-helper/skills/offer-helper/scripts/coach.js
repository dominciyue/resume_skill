/* Shared by the Skill CLI and the self-contained offline practice page. No I/O here. */
"use strict";
const Coach = (() => {
  const factTypes = ["本人动作", "模拟测试", "线上实测", "仅讨论", "团队成果", "待核实", "有冲突"];
  const sensitive = /[\w.+-]+@[\w.-]+\.\w+|(?:^|\D)1[3-9]\d{9}(?!\d)|https?:\/\/|(?:[a-z]:\\|\/Users\/|\/home\/)|(?:token|password|secret)\s*[:=]|gh[pousr]_\w{15}/i;
  const digits = /\d+(?:[,.]\d+)*\s*(?:%|％|倍|万|亿|毫秒|ms|秒|分钟|小时|天|并发|人|用户|条|次|个|台|篇|qps|rps|tps|req\/s|fps|mb|gb|kb|s\b)|(?:QPS|TPS|吞吐量|命中率|准确率|召回率|F1|AUC|P(?:50|90|95|99))\s*[为至:=约达]*\s*\d+(?:\.\d+)?|(?:百万|千万|上万|数万|数十万|翻倍)/ig;
  const tests = /课程模拟|实验环境|压测|模拟|本地跑|JMeter|离线评测|测试集/i;
  const live = /生产环境|线上(?!课程)|实际用户|真实用户|同时在线|日活|月活|投产|正式上线|万人使用|DAU\b|MAU\b/i;
  const improvement = /降低|减少|下降|提升|缩短|增长|增至|翻倍|提高|提速|(?:增加|优化)了?\s*约?\s*\d/;
  const norm = s => s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ").replace(/[。；]+$/, "");
  const measurements = s => (s.normalize("NFKC").match(digits) || []).map(norm);
  const unique = xs => [...new Set(xs)];
  const metricNames = s => unique((norm(s).match(/p(?:50|90|95|99)\b|qps|tps|rps|lcp|吞吐量|准确率|召回率|命中率|响应时间|首屏耗时/g) || []));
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

  // Recompute a single stated change in the precision used in the claim.
  // Multiple comparisons, unknown units and missing denominators need manual review.
  function verifyDelta(statement, basis) {
    const claims = [...norm(statement).matchAll(/(降低|减少|下降|缩短|提升|增长|提高|增加|提速|优化)了?\s*约?\s*(\d+(?:\.\d+)?)\s*(%|个?百分点)/g)];
    if (!claims.length) return "";
    const values = norm(basis).replace(/(\d),(?=\d{3}\b)/g, "$1");
    const pairs = [...values.matchAll(/(?<![.\d-])(\d+(?:\.\d+)?)\s*(ms|毫秒|秒|s|%|qps|rps|tps|次|条|人|mb|kb|gb)?\s*(?:→|->|到|至|降至|升至|提升至|降低至)\s*(\d+(?:\.\d+)?)\s*(ms|毫秒|秒|s|%|qps|rps|tps|次|条|人|mb|kb|gb)?(?![a-z\d.]|,\d)/g)];
    if (pairs.length !== 1 || claims.length !== 1) return "请在口径中写一组同条件前后值，如 120ms → 60ms";
    const [,direction, amount, unit] = claims[0];
    const [,before,from,after,to] = pairs[0];
    const ms = {ms:1, "毫秒":1, s:1000, "秒":1000};
    if (from !== to && !(ms[from] && ms[to])) return "前后值的单位缺失或不可比较";
    const a = Number(before)*(ms[from] || 1), b = Number(after)*(ms[to] || 1);
    if (unit !== "%" && from !== "%") return "百分点需要两个百分率";
    if (unit === "%" && !a) return "基线为零，无法计算相对变化";
    const delta = (b-a)*(unit==="%" ? 100/a : 1);
    const decreasing = /降低|减少|下降|缩短/.test(direction);
    const tolerance = .5 * 10 ** -(amount.split(".")[1] || "").length;
    if (!Number.isFinite(delta) || !Number.isFinite(Number(amount)) ||
        Math.sign(delta)!==(decreasing ? -1 : 1) || Math.abs(Math.abs(delta)-Number(amount))>tolerance+1e-9) {
      return "变化方向或幅度不符，按前后值计算为 "+Number(delta.toFixed(3))+(unit==="%" ? "%" : " 个百分点");
    }
    return "";
  }

  // A source is an explicit, scoped statement. A SHA alone is never an assertion.
  function prepareFact(item, index, ctx) {
    requireThat(factTypes.includes(item?.type), "请选择材料类型。");
    const data = {
      id: "E" + (index + 1), type: item.type, text: text(item.text, 420, true),
      source: text(item.source || "", 220, true), basis: text(item.basis || "", 240, true),
      project: text(item.project ?? ctx.project, 50),
    };
    const s = data.text;
    const blocked = [];
    if (!s) blocked.push("缺事实内容");
    if (data.project !== ctx.project) blocked.push("来自其他项目");
    if (/^团队|^小组|由队友|^全组/.test(s) && data.type !== "团队成果") blocked.push("需要注明本人动作");
    if (!data.source) blocked.push("缺来源");
    if (["待核实", "有冲突", "团队成果"].includes(data.type)) blocked.push(data.type);
    if (/待核实|暂缺|未经确认|不确定|___|尚未|计划中|或许|可能做到|明显|极大地|大幅|海量|精通/.test(s)) blocked.push("尚待核实");
    if (sensitive.test([s,data.source,data.basis,data.project].join(" "))) blocked.push("请先脱敏");
    if (data.type === "仅讨论" && (!/讨论|评审|调研|提议/.test(s) || /实现了|并实现|落地|部署|上线|已完成|提升|修复/.test(s))) blocked.push("讨论不能算实现");
    if (data.type === "模拟测试" && (!tests.test(s) || live.test(s))) blocked.push("标明模拟或压测范围");
    if (data.type === "线上实测" && (!live.test(s) || tests.test(s))) blocked.push("核对实际运行环境");
    if ((live.test(s) || /上线|投入使用|生产级/.test(s)) && data.type !== "线上实测") blocked.push("缺线上实测依据");
    if (data.type === "线上实测" && !data.basis) blocked.push("缺线上观测范围");
    if (measurements(s).length && !data.basis) blocked.push("缺数字口径");
    if (improvement.test(s) && (!data.basis || /无基线|无对照|缺基线|待核实|找不到/.test(data.basis) ||
        !/基线|对照|从.+(?:到|至)|前.+后|→|->/.test(data.basis))) blocked.push("缺同条件基线");
    else if (data.basis) {
      const issue = verifyDelta(s, data.basis);
      if (issue) blocked.push(issue);
    }
    if (/独立|主导|唯一作者|全栈独自|从零搭建/.test(s) && !data.basis) blocked.push("缺个人分工说明");
    return {...data, blocked, ready: blocked.length === 0};
  }

  const rules = {
    conflict: ["高", "存在相互矛盾的记录，先核对版本与来源。", "ownership"],
    role: ["高", "核对个人分工，仓库归属或团队成果无法证明独立主导。", "ownership"],
    live: ["高", "核对线上依据，课程模拟和实际用户要分开写。", "metric"],
    action: ["高", "动作没有对应证据。讨论、实现、定位、修复要分别核对。", "debug"],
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
    const raw = input.facts ?? [];
    requireThat(Array.isArray(raw) && raw.length <= 100, "每次最多核对 100 条材料。");
    const facts = raw.map((f, i) => prepareFact(f, i, ctx));
    const local = facts.filter(f => f.project === ctx.project);
    const disputed = local.some(f => f.type === "有冲突");
    const ready = local.filter(f => f.ready);
    const lines = resume.split(/\r?\n/).map(norm);
    const rows = clauses(resume).map(row => {
      const s = row.text;
      const direct = ready.filter(f => norm(f.text) === norm(s) ||
        norm(f.text) === lines[row.line-1]);
      const ids = new Set();
      // Exact full statements only. Shared keywords or equal numbers do not prove equivalence.
      if (disputed) ids.add("conflict");
      if (!direct.length) {
        if (/独立|主导|全权|唯一作者|带领|全栈|从零搭建|负责人/.test(s)) ids.add("role");
        if (live.test(s) || /上线|投入使用|生产级/.test(s)) ids.add("live");
        if (/落地|修复|解决|消除|实现|设计|完成|部署|重构|开发|搭建/.test(s) && !ids.has("role")) ids.add("action");
        if (measurements(s).length) ids.add("number");
        if (improvement.test(s)) ids.add("baseline");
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
      return {...row, risk, evidence:disputed ? [] : direct.map(f => f.id), issues,
              topic:issues[0]?.topic || topicsFor(s)[0] || "architecture"};
    });
    requireThat(rows.length, "请先贴出要检查的简历原句。");
    // Assemble exclusively from confirmed inputs. Keep trace IDs out of the copyable text.
    const draft = disputed ? [] : ready.filter((f, i) =>
      ready.findIndex(x => norm(x.text) === norm(f.text)) === i).map(f => ({id:f.id, text:f.text, source:f.source}));
    const priority = rows.slice().sort((a,b) => "高中低".indexOf(a.risk) - "高中低".indexOf(b.risk));
    const topics = unique([...priority.flatMap(r => r.issues.map(i=>i.topic)),
      ...ready.flatMap(f => topicsFor(f.text)), ...rows.flatMap(r => topicsFor(r.text)), "architecture"]);
    return {context:ctx, facts, rows, draft, topics, counts:Object.fromEntries(
      [..."高中低"].map(risk => [risk, rows.filter(r => r.risk === risk).length]))};
  }
  function topicsFor(s) {
    const found=Object.keys(bank).filter(k => bank[k].match?.test(s));
    if (/乐观锁|超卖|并发更新|事务冲突/.test(s)) return unique(["concurrency", ...found]);
    if (/向量检索|RAG\b/i.test(s)) return unique(["retrieval", ...found]);
    return found;
  }

  // Each item covers one comparable competency. Variants are prompts, never project claims.
  const bank = {
    ownership: {
      name:"个人分工", level:1,
      questions:["挑一个你改过的文件。沿着一次调用，哪段逻辑是你亲手写的？","假设回退你的一笔改动，用户能观察到什么变化？","选一次协作交接，哪些输入由队友提供，你负责交付什么？"],
      check:"区分团队背景与个人动作，指向一处改动和可观察结果。", exercise:"用 10 分钟对照一笔提交，画出自己和队友的分界。"
    },
    architecture: {
      name:"架构与取舍", level:2,
      questions:["沿一条真实请求或数据流从入口讲到输出，哪一步最值得保留？","如果删掉项目里一个主要依赖，哪段逻辑必须重写？","把项目移到资源更少的设备上，你会首先验证哪项设计取舍？"],
      check:"说清输入输出、组件边界、原始约束和备选方案。",exercise:"用 15 分钟画出一条最短调用路径，标明一个可替代组件。"
    },
    entry: {
      name:"接口契约", level:3, match:/接口|路由|HTTP|API\b|Controller/i,
      questions:["同一请求被连续提交两次，系统对调用方分别返回什么？","如果客户端在提交后超时，你怎样判断后端到底有没有完成？","旧客户端缺少新增字段时，这个入口会怎样处理？"],
      check:"沿入口、校验、状态变化和返回值逐步说明，区分现状与改进设想。",exercise:"用 20 分钟对照一个真实接口补写失败路径示例。"
    },
    database: {
      name:"数据库查询", level:3, match:/MySQL|PostgreSQL|索引|数据库|SQL\b/i,
      questions:["选出项目里最常用的一次查询，数据量增加后如何定位耗时？","某条查询在两组数据上耗时悬殊，你准备如何解释？","给查询增加一个过滤条件后变慢，你先拿什么记录判断原因？"],
      check:"从真实查询出发，能解释执行路径、数据分布和验证办法。",exercise:"用 20 分钟保留两组查询计划，指出差异来自哪里。"
    },
    concurrency: {
      name:"并发与事务", level:4, match:/锁|并发|超卖|事务|version|版本号|受影响行数|原子|扣减|synchronized/i,
      questions:["如果两个人同时争最后一个名额，失败的一方如何知道结果？","假设两次更新都读到了同一个旧值，最终写入结果由什么决定？","原请求超时后重发，怎样判断一次操作有没有生效两次？"],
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
      name:"模型评估", level:4, match:/数据集|训练|AUC|准确率|模型|验证集|分类器|F1\b/i,
      questions:["换一批数据后指标下降，你会怎样检查原评估是否过于乐观？","同一用户的样本跨越训练集和验证集，会怎样影响你的结论？","如果上线数据来自更晚的时间段，你如何重新评估现有模型？"],
      check:"区分训练和评估数据，交代划分、基线、指标选择和偏差。",exercise:"用 25 分钟记录一次按实体或时间重新划分的对照实验设计。"
    },
    retrieval: {
      name:"检索与生成", level:4, match:/RAG\b|检索|向量库|召回率|重排|大模型/i,
      questions:["答案引错了文档，你怎么区分问题出在检索还是生成？","知识库刚更新，回答还引用旧条目，你会怎样定位？","两个相近问题返回完全不同的出处，你如何复现并判断好坏？"],
      check:"明确期望来源、检索结果、生成依据和错误分类。",exercise:"用 20 分钟整理三个带预期出处的查询，分别记录命中和回答。"
    },
    test: {
      name:"测试与回归", level:3, match:/测试|断言|回归|单测|用例|覆盖率/i,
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
      questions:["这项数字怎么测出来的？请描述别人能复现的实验条件。","如果另一组同学跑出了不同结果，哪些条件应先对齐？","如果只能保留一张原始记录，你如何让人看懂这个指标的边界？"],
      check:"说明环境、样本或时间窗、单位和对照，明确测试与真实使用的区别。",exercise:"用 20 分钟找回原始报告，记录配置、指标定义和可复现步骤。"
    }
  };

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
    return {context:ctx, day, topic:item.topic, level:spec.level, variant:item.variant,
            result, hinted:item.hinted || result === "hint", note};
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
    return {...report, practice};
  }
  return {factTypes, bank, audit, plan, context, normalizeRecord, history, progress, same, topicsFor,
          isSensitive: value=>sensitive.test(value)};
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
