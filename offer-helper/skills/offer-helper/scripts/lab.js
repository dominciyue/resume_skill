/* Local-only UI. Imported strings are rendered as text, never as HTML. */
"use strict";
(() => {
  const $ = id => document.getElementById(id);
  function el(tag, content, cls) {
    const n = document.createElement(tag);
    if (content !== undefined) n.textContent = content;
    if (cls) n.className = cls;
    return n;
  }
  const div = cls => el("div", undefined, cls);
  function button(label, fn, cls) {
    const b = el("button", label, cls);
    b.onclick = fn;
    return b;
  }
  const outcome = {independent:"独立答出", hint:"借助提示", gap:"还没说清"};
  const demos = [
    {context:{project:"教务选课系统",role:"Java 后端",stage:"校招",version:"A"},
     jd:"熟悉 MySQL 与并发控制。用过 Redis 优先。",
     resume:"主导教务系统上线，支撑 200 人同时在线选课。\n用 MySQL 乐观锁防止超选，接口性能提升 80%。",
     facts:[
       {type:"本人动作",text:"在三人课程项目中开发选课模块后端",source:"项目分工表 · 选课模块"},
       {type:"本人动作",text:"用 MySQL 乐观锁防止超选",source:"提交记录 · 选课逻辑"},
       {type:"模拟测试",text:"用 JMeter 模拟 200 并发选课",source:"本人压测笔记 · 场景 2",basis:"课程环境，线程组设置为 200"},
     ]},
    {context:{project:"校园活动看板",role:"前端开发",stage:"实习",version:"A"},
     jd:"使用 React 开发交互页面。了解性能优化。每周到岗三天。",
     resume:"独立负责全部前端，首屏耗时减少 60%。\n在 React 列表中处理旧请求覆盖筛选结果的问题。",
     facts:[
       {type:"本人动作",text:"在 React 列表中处理旧请求覆盖筛选结果的问题",source:"活动列表 PR · 第 2 次提交"},
       {type:"团队成果",text:"团队完成后台及可视化大屏",source:"答辩报告"},
       {type:"待核实",text:"首屏耗时减少 60%",source:"旧简历，缺对照记录"}]},
    {context:{project:"课程资料检索",role:"算法工程",stage:"校招",version:"A"},
     jd:"实现文档检索与问答评测。熟悉 Python 和 RAG。",
     resume:"主导大模型训练，线上准确率达到 98%。\n对课程文档做分段和向量检索。",
     facts:[
       {type:"本人动作",text:"对课程文档做分段和向量检索",source:"课程作业 · 检索模块"},
       {type:"模拟测试",text:"在离线评测中测得 Recall@5 为 82%",source:"评测报告 · 表 1",basis:"50 个标注问题，41 个在前五条命中"},
       {type:"团队成果",text:"队友负责调用现成模型生成回答",source:"项目分工记录"}]},
  ];
  const tracks=[
    ["backend","后端","concurrency","200 并发是模拟压测，能写成 200 人同时在线吗？"],
    ["frontend","前端","frontend","团队做的看板，哪些功能能写成自己独立完成？"],
    ["ai","AI 检索","retrieval","前五条检索命中率 82%，能写成回答准确率吗？"]
  ];
  const demoIndex=()=>demos.findIndex(d=>d.context.project===data.context.project);
  let exampleResume="";
  function replacedExample() {
    return data.demo && data.resume.trim()!==exampleResume.trim();
  }
  function switchExample(index) {
    if(!replaceOK())return;
    $("examples").close();
    setData(fromExample(index),"audit");
  }
  tracks.forEach((t,i)=>$("directions").append(button(t[1],()=>{
    if(demoIndex()!==i)switchExample(i);
  })));
  function renderStarter() {
    const index=demoIndex();
    $("starter").hidden=!data.demo || index<0 || current!=="audit" || replacedExample();
    if($("starter").hidden)return;
    const [,,topic,reason]=tracks[index];
    $("exampleReason").textContent=reason;
    [...$("directions").children].forEach((b,i)=>b.setAttribute("aria-pressed",String(i===index)));
    $("startPractice").textContent="试答一题 · "+Coach.progress(data.context,data.history,topic).next;
    $("startPractice").onclick=()=>{
      selected=topic;focus="";navigate("drill");
      $("qNote").focus();
    };
  }
  function fromExample(index) {
    return {...JSON.parse(JSON.stringify(demos[index])), history:[], demo:true};
  }
  let data = fromExample(0), git = null, current = "audit", selected = "", focus = "";
  let dirty = false, newProject = false, timer, mode, turn, pendingGit = null, pendingResume = "", beforeEdit=null;
  const seen = new Set();
  function turnKey() {return JSON.stringify([data.context,selected,turn.variant,today()]);}
  function notify(s) {
    clearTimeout(timer);
    $("message").textContent = s;
    $("message").hidden = false;
    timer = setTimeout(() => { $("message").hidden = true; }, 4200);
  }
  function run(fn) {
    try { return fn(); } catch (e) { notify(e.message); }
  }
  function hasWork() { return dirty || Boolean($("qNote").value.trim()); }
  function replaceOK() { return !hasWork() || confirm("将替换当前内容。未导出的改动会丢失，继续吗？"); }
  function today() {
    const d = new Date();
    return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
  }
  function download(name, body, type) {
    const url = URL.createObjectURL(new Blob([body], {type}));
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  function syncHeader() {
    const c = data.context;
    $("stageTitle").textContent = c.project;
    $("context").textContent = [c.role, c.stage, "简历 " + c.version,
      data.demo ? "教学示例，点击「新建项目」换成你的材料" : "本地练习"].join("　/　");
    $("sample").hidden = !data.demo;
  }
  function setData(next, view) {
    beforeEdit=null;
    data = next; dirty = false; git = null; selected = ""; focus = "";
    exampleResume=demos[demoIndex()]?.resume??data.resume;
    $("resume").value = data.resume;
    $("jd").value=data.jd||"";
    $("limit").querySelector("[data-custom]")?.remove();
    if(data.maxChars && ![60,105,150].includes(data.maxChars)){
      const extra=new Option(data.maxChars+" 字",String(data.maxChars));
      extra.dataset.custom="";$("limit").add(extra);
    }
    $("limit").value=String(data.maxChars??"");
    resetAnswer(); renderGit(); renderFacts(); syncHeader(); navigate(view);
  }
  function target(isNew, report = null, resume = "") {
    pendingGit=report;
    pendingResume=resume;
    newProject = isNew;
    const ctx = isNew ? {project:report?.project_id||"", role:"",stage:"实习",version:"A"} : data.context;
    $("formTitle").textContent = isNew ? "新建项目" : "编辑目标";
    $("projectName").readOnly = !isNew || Boolean(report?.project_id);
    $("projectName").value = ctx.project;
    for (const key of ["role","stage","version"]) $(key).value = ctx[key];
    $("settings").showModal();
  }
  $("fresh").onclick = () => { if (replaceOK()) target(true); };
  $("adopt").onclick = () => {
    const text=data.resume.replace(exampleResume,"").trim();
    if(replaceOK())target(true,null,text);
  };
  $("edit").onclick = () => target(false);
  $("contextForm").onsubmit = event => {
    event.preventDefault();
    const src = {project:$("projectName").value};
    for (const key of ["role","stage","version"]) src[key] = $(key).value;
    let ctx;
    try { ctx = Coach.context(src); } catch (e) { alert(e.message); return; }
    if (!newProject && !canSwitch()) return;
    $("settings").close();
    if (newProject) {
      setData({context:ctx, facts:[], history:[], resume:pendingResume, demo:false}, pendingResume?"audit":"project");
      dirty=Boolean(pendingResume);
      pendingResume="";
      if(pendingGit) {git=pendingGit;pendingGit=null;renderGit();}
    }
    else {
      data.context=ctx; beforeEdit=null;dirty=true; selected=""; focus=""; resetAnswer();
      syncHeader(); navigate(current);
    }
  };
  $("demo").onclick = () => $("examples").showModal();
  demos.forEach((d,i) => $("sampleButtons").append(button(d.context.role+" · "+d.context.project,()=>switchExample(i))));
  document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => b.closest("dialog").close());

  function renderFacts() {
    const list = $("facts");
    list.replaceChildren();
    if (!data.facts.length) list.append(el("p","暂时没有事实。可以先写「我具体做了什么」，再补来源。","notice"));
    data.facts.forEach((fact,i) => {
      const item = div("fact");
      const top = div("flex");
      const select = el("select");
      select.setAttribute("aria-label","E"+(i+1)+" 材料类型");
      Coach.factTypes.forEach(t => select.add(new Option(t,t)));
      select.value=fact.type;
      const confirmLine=el("label",undefined,"fine");
      const check=el("input");
      check.type="checkbox";
      confirmLine.append(check," 我已对照分工或运行记录核实这条事实");
      function updateConfirmation(reset) {
        if(reset) {delete fact.attested;dirty=true;}
        confirmLine.hidden=!Coach.requiresConfirmation(fact.source) || ["团队成果","待核实","有冲突"].includes(fact.type);
        check.disabled=!fact.text.trim();
        check.checked=!check.disabled && fact.attested===fact.text.trim();
      }
      check.onchange=()=>{fact.attested=check.checked?fact.text.trim():undefined;dirty=true;};
      select.onchange = () => { fact.type=select.value; updateConfirmation(true); };
      top.append(el("b","E"+(i+1),"label"),select,button("移除",() => {
        if (fact.text && !confirm("从本次练习中移除这条事实？")) return;
        data.facts.splice(i,1); dirty=true; renderFacts();
      },"subtle danger fine"));
      function field(key,label) {
        const f = el(key==="text"?"textarea":"input");
        f.value=fact[key] || ""; f.maxLength=key==="text"?420:key==="source"?220:240;
        f.placeholder=label; f.setAttribute("aria-label","E"+(i+1)+" "+label);
        f.oninput=() => {fact[key]=f.value; updateConfirmation(true);};
        return f;
      }
      const pair = div("grid");
      pair.append(field("source","来源，如 PR #18"),field("basis","数据口径 / 分工 / 基线"));
      item.append(top,field("text","只写一项事实，保留限制条件"),pair,confirmLine);
      updateConfirmation(false);
      list.append(item);
    });
  }
  function addFact(source="") {
    if (data.facts.length>=100) return notify("单个项目最多 100 条事实。");
    data.facts.push({type:source?"待核实":"本人动作",text:"",source,basis:"",project:data.context.project});
    dirty=true; renderFacts();
    $("facts").lastChild.querySelector("textarea").focus();
  }
  $("addFact").onclick = () => addFact();
  $("resume").addEventListener("paste",e=>{
    if (data.demo && $("resume").selectionStart===0 && $("resume").selectionEnd===$("resume").value.length) {
      e.preventDefault();
      const pasted=e.clipboardData.getData("text/plain");
      if(pasted.length>12000) return notify("这段文字超过 12000 字，请按项目分开检查。");
      if(pasted.trim()&&replaceOK()) target(true,null,pasted);
    }
  });
  function editText(key) {
    const clean=s=>(s||"").trim().replace(/[ \t]+/g," ");
    if(data.history.some(r=>Coach.same(r.context,data.context)) && clean(data[key])!==clean($(key).value)) {
      beforeEdit={context:data.context,resume:data.resume,jd:data.jd};
      const base=data.context.version.replace(/-\d+$/,"").slice(0,42);
      let n=2, ctx;
      do { ctx={...data.context,version:base+"-"+n++}; }
      while(data.history.some(r=>Coach.same(r.context,ctx)));
      data.context=ctx; syncHeader();
      notify("已保留原版记录。修改后的简历或岗位按 "+ctx.version+" 单独复练。");
    }
    data[key]=$(key).value; dirty=true;
    if(beforeEdit && clean(data.resume)===clean(beforeEdit.resume) && clean(data.jd)===clean(beforeEdit.jd)) {
      data.context=beforeEdit.context;beforeEdit=null;syncHeader();
      notify("已恢复原文和对应的复练记录。");
    }
    selected=""; focus=""; renderAudit();
  }
  $("resume").oninput=()=>editText("resume");
  $("jd").oninput=()=>editText("jd");
  $("limit").onchange=()=>{
    if($("limit").value)data.maxChars=Number($("limit").value);
    else delete data.maxChars;
    dirty=true;renderAudit();
  };
  function detail(req) {
    const matches=req.evidence.map(e=>e.skill+" → "+e.ids.join("、"));
    if(req.missing.length && req.type!=="资格") matches.push(
      (req.alternative?"所列选项中未对应":"未对应")+"　"+req.missing.join("、"));
    return matches.join("　/　");
  }
  function renderJob(plan) {
    const job=plan.job;
    if(!job) return;
    $("jobPanel").hidden=false;
    $("jobReview").hidden=!job.review.length;
    $("jobReview").textContent="原句提到但改写未保留　"+job.review.join("、")+"。核对分工与完成程度，确认后再补入。";
    const list=$("jobList");
    list.replaceChildren();
    if(job.excerpts.length){
      const refs=el("details");
      refs.append(el("summary","查看待核对的简历原句（"+job.excerpts.length+"）"));
      for(const x of job.excerpts){
        const row=div("row");
        row.append(el("small","第 "+x.line+" 行 · "+x.skills.join("、")),el("p",x.text));
        refs.append(row);
      }
      list.append(refs);
    }
    if(!job.requirements.length) list.append(el("small","请填写具体岗位职责和条件。"));
    for(const req of job.requirements){
      const row=div("row");
      row.append(el("small",req.type+"　/　"+req.status),el("h3",req.text));
      if(detail(req))row.append(el("small",detail(req)));
      const id=req.evidence[0]?.ids[0], evidence=plan.facts.find(f=>f.id===id);
      if(evidence) {
        const topic=Coach.topicsFor(evidence.text)[0] || "architecture";
        row.append(button("练 "+id+" · "+Coach.bank[topic].name+" →",()=>{
          resetAnswer();selected=topic;focus=evidence.text;navigate("drill");
        },"subtle fine"));
      }
      list.append(row);
    }
  }
  function session() {
    return replacedExample()?{...data,facts:[],jd:""}:data;
  }
  function getPlan() {
    return Coach.plan(session());
  }
  function renderAudit() {
    renderStarter();
    $("adoptBox").hidden=!replacedExample();
    $("factCount").disabled=replacedExample();
    $("jd").disabled=replacedExample();
    $("factCount").textContent = "核对项目证据（"+session().facts.filter(f=>f.text.trim()).length+"）";
    const issues=$("issues"), counts=$("counts"), sources=$("sources");
    [issues,counts,sources].forEach(n=>n.replaceChildren());
    $("copy").disabled=true; $("report").disabled=true;
    $("jobPanel").hidden=true;
    $("omitted").hidden=true;$("omittedLines").replaceChildren();$("length").textContent="";
    $("draft").textContent="从项目证据中填写已确认的事实。";
    let plan;
    try { plan=getPlan(); } catch(e) {
      issues.append(el("p",data.resume.trim()?e.message:"贴一段项目经历，从最怕被追问的地方开始。","notice"));return;
    }
    for (const [risk,num] of Object.entries(plan.counts)) counts.append(el("span",risk+" "+num,"badge "+risk));
    $("report").disabled=replacedExample();
    renderJob(plan);
    const draft=plan.draft.map(d=>d.text).join("\n");
    $("draft").textContent=draft || (plan.omitted.length?"没有完整事实能放入当前字数。调高上限或精简证据原句。":"暂不生成正文。请先补充可用事实，或解决矛盾。");
    $("length").textContent=plan.length+" 字 · 含标点、空格与换行";
    if(plan.omitted.length){
      $("omitted").hidden=false;
      $("omittedTitle").textContent="因限字未放入的完整事实（"+plan.omitted.length+"）";
      for(const item of plan.omitted)$("omittedLines").append(el("p",item.id+"　"+item.text,"row"));
    }
    $("copy").disabled=!draft;
    for (const f of plan.facts) {
      const status=f.blocked.length?f.blocked.join(" · "):"";
      sources.append(el("p",f.id+"　"+(f.source||"未填写来源")+(status?"　/ "+status:"")));
    }
    plan.rows.forEach(row=>{
      const card=div("row"), title=el("h3");
      title.append(el("span",row.risk,"badge "+row.risk),el("span",row.text));
      card.append(title);
      if (row.match) card.append(el("p",row.evidence.join("、")+(row.match==="equivalent"?" · 常见等义写法，正文保留证据原句。":" · 与已核对原句一致。"),"reason"));
      for (const issue of row.issues) card.append(el("p",issue.reason,"reason"));
      card.append(button("练习追问 · "+Coach.bank[row.topic].name+" →",()=>{
        if (!canSwitch()) return;
        resetAnswer(); selected=row.topic; focus=row.text; navigate("drill");
      },"subtle prompt"));
      issues.append(card);
    });
  }
  $("copy").onclick = async () => {
    try { await navigator.clipboard.writeText($("draft").textContent); notify("已复制正文。"); }
    catch { const selection=window.getSelection();selection.removeAllRanges();
      const range=document.createRange();range.selectNodeContents($("draft"));selection.addRange(range);
      notify("已选中正文，请手动复制。"); }
  };
  $("check").onclick=()=>{renderAudit();$("issues").scrollIntoView({block:"nearest"});};
  $("report").onclick=()=>run(()=>{
    const plan=getPlan();
    if (Coach.isSensitive(data.resume) || plan.facts.some(f=>f.blocked.includes("请先脱敏"))) throw new Error("导出前请先移除联系方式或敏感字段。");
    const lines=["项目 · "+data.context.project,"目标 · "+data.context.role+" / "+data.context.stage+" / "+data.context.version,
      "仅为规则初筛，请核对每项事实。","","逐句核对"];
    for (const r of plan.rows) lines.push("第 "+r.line+" 行 / "+r.risk+"　"+r.text,
      ...r.issues.map(i=>i.reason), "对应证据 "+(r.evidence.join("、")||"待核实"),"追问　"+Coach.bank[r.topic].questions[0],"");
    lines.push("有依据的改写稿 · "+plan.length+" 字",$("draft").textContent);
    for(const f of plan.omitted)lines.push("因限字未放入　"+f.id+"　"+f.text);
    lines.push("","事实与出处");
    for (const f of plan.facts) lines.push([f.id,f.type,f.text,f.source,f.basis,f.blocked.join("、")].filter(Boolean).join("　/　"));
    if(plan.job) {
      lines.push("","岗位要求与项目证据","仅按技术词提供线索，需另行核对实际任务及资格。");
      for(const req of plan.job.requirements) lines.push([req.type,req.text,req.status,detail(req)].filter(Boolean).join("　/　"));
      if(plan.job.review.length) lines.push($("jobReview").textContent);
      for(const x of plan.job.excerpts) lines.push("待核对原句 · 第 "+x.line+" 行　"+x.text);
    }
    download("offer-checkup.txt",lines.join("\n"),"text/plain;charset=utf-8");
  });

  function renderGit() {
    const summary=$("gitSummary"), list=$("gitList");
    summary.replaceChildren();list.replaceChildren();
    $("clearGit").hidden=!git;
    $("evidenceQuestions").replaceChildren(...[
      "哪一部分是你亲自改的？选一笔提交，对照具体差异。",
      "这段代码走过哪条入口，失败时能观察到什么？",
      "结果来自课程测试还是真实环境？指标的单位和基线是什么？"
    ].map((q,i)=>el("p",(i+1)+". "+q,"row")));
    if(!git) return;
    const p=git.project;
    const langs=Object.entries(p.languages_by_source_files || {}).map(([k,v])=>k+" "+v).join(" · ");
    summary.append(el("h3",[git.repo,git.ref,git.head.slice(0,10)].filter(Boolean).join(" · ")),el("small","按源文件数　"+(langs||"未识别")));
    if(git.pr?.number) summary.append(el("p","PR #"+git.pr.number+" · "+git.pr.state));
    for (const [key,label] of [["entrypoints","候选入口"],["manifests","依赖清单"],["tests","测试位置"],["source","源码样本"]]) {
      if (p.locations?.[key]?.length) summary.append(el("small",label+"　"+p.locations[key].slice(0,3).join("、")));
    }
    const flags=[git.fork&&"Fork 项目",git.shallow&&"浅克隆",git.limit_reached&&"历史未查全",
      git.ambiguous_name&&"同名作者对应多个邮箱",git.pr?.api_capped&&"PR 超出 API 上限",
      p.tree_truncated&&"目录截断",git.next_offset!=null&&"还有候选改动"].filter(Boolean);
    summary.append(el("p","本次检查 "+git.examined+" 条记录。"+(git.identity==="project_only"?"仅看项目，未核实个人身份。":"候选 "+git.matches+" 条，需核对实际分工。")+
      (flags.length?"注意　"+flags.join("、"):""),"notice"+(flags.length?" warn":"")));
    const leads = new Map();
    if (p.leads) {
      const snapshot=div("row");
      snapshot.append(el("h3","指定版本中的实现与测试"),el("small",
        p.leads.length?"优先匹配路径，余量抽查内容。请和下方作者、PR 改动分开核对。行号仅供阅读，不表示已执行。":"本次取样未命中。可改用仓库内文件名或 --path。"));
      if(Number.isInteger(p.snapshot_files_checked)) snapshot.append(el("small","已抽查 "+p.snapshot_files_checked+" 个文件的内容。"));
      for (const f of p.leads) {
        const row=div("notice"), sha=git.head.slice(0,10);
        const citation=[git.repo,sha,f.path].filter(Boolean).join(" ");
        row.append(el("code",f.path),el("small",(f.kind==="test"?"测试":"实现")+
          (f.skipped?" · 内容未读取":!f.signals.length?" · 仅路径匹配":"")));
        for(const s of f.signals) {
          const ref=citation+":"+s.line;
          if(!leads.has(s.topic)&&leads.size<3) leads.set(s.topic,ref);
          if(ref.length<=220) row.append(button(s.label+" L"+s.line+" · 待核实",()=>addFact(ref),"subtle fine"));
          else row.append(el("small",s.label+" L"+s.line));
        }
        if(!f.signals.length && citation.length<=220) row.append(button("作为待核实来源",()=>addFact(citation),"subtle fine"));
        snapshot.append(row);
      }
      if(p.leads_truncated) snapshot.append(el("small","未遍历全部文件内容。可用 --path 核对遗漏文件。"));
      list.append(snapshot);
    }
    for(const c of [...git.candidate_sample,...(git.project_sample||[])]) {
      const box=div("row"), sha=c.commit.slice(0,10);
      box.append(el("b",sha+"　"+c.date),el("small",[c.coauthor_trailer&&"有共同署名",c.files_unavailable&&"无法判断边界提交",c.files_truncated&&"文件列表有截断",c.excluded&&("已略过 "+c.excluded+" 个文件")].filter(Boolean).join("　")));
      for (const f of (c.changes||[]).slice(0,20)) {
        const line=f.signals?.[0]?.line || f.hunks?.find(h=>h.after[1])?.after[0];
        const citation=[git.repo,sha,f.path+(line?":"+line:"")].filter(Boolean).join(" ");
        const tag=(f.signals||[]).map(s=>s.label+" L"+s.line).join(" · ");
        for (const s of f.signals||[]) {
          if (Object.hasOwn(Coach.bank,s.topic) && !leads.has(s.topic) && leads.size<3)
            leads.set(s.topic,sha+" "+f.path+":"+s.line);
        }
        const row=div("notice");
        row.append(el("code",f.path),el("small",f.kind+"　+"+(f.added??"?")+" / −"+(f.deleted??"?")+(tag?"　"+tag:"")));
        if(f.added>0 && citation.length<=220) row.append(button("作为待核实来源",()=>addFact(citation),"subtle fine"));
        box.append(row);
      }
      list.append(box);
    }
    if(leads.size) {
      $("evidenceQuestions").replaceChildren(...[...leads].map(([topic,source])=>{
        const p=div("row");
        p.append(el("b",Coach.bank[topic].name),el("small",source),el("p",Coach.bank[topic].questions[0]));
        return p;
      }));
    }
  }
  $("clearGit").onclick=()=>{git=null;renderGit();};
  function choose(kind) { mode=kind; $("file").value=""; $("file").click(); }
  $("importGit").onclick=()=>choose("git");
  $("load").onclick=()=>choose("progress");
  $("file").onchange=async()=>{
    const file=$("file").files[0];
    if(!file) return;
    try {
      if(file.size>4000000) throw new Error("请选择小于 4 MB 的文件。");
      const bytes=new Uint8Array(await file.arrayBuffer());
      const parsed=JSON.parse(new TextDecoder(bytes[0]===255&&bytes[1]===254?"utf-16le":"utf-8").decode(bytes));
      if(mode==="git") {
        if(parsed.schema!=="offer-project/1" || !parsed.project || typeof parsed.project!=="object" ||
           !Array.isArray(parsed.candidate_sample) || !Array.isArray(parsed.project_sample||[]) ||
           (parsed.project_id!==undefined && (typeof parsed.project_id!=="string" || !parsed.project_id.trim() ||
             parsed.project_id.length>50 || Coach.isSensitive(parsed.project_id))) ||
           !/^[a-f\d]{40,64}$/.test(parsed.head)) throw new Error("请选择 git_evidence.py 生成的项目报告。");
        const commits=[...parsed.candidate_sample,...(parsed.project_sample||[])];
        const matches=parsed.project.leads??[];
        if(!Array.isArray(matches) || matches.length>8 || matches.some(f=>typeof f?.path!=="string" ||
          !["test","source"].includes(f.kind) || !Array.isArray(f.signals) || f.signals.length>24 ||
          f.signals.some(s=>!Number.isInteger(s?.line)||s.line<1||typeof s.label!=="string"||
            !Object.hasOwn(Coach.bank,s.topic)))) throw new Error("版本线索格式不正确。");
        if(commits.length>10 || commits.some(c=>!/^[a-f\d]{40,64}$/.test(c.commit) ||
            (c.changes||[]).length>20 || (c.changes||[]).some(f=>typeof f.path!=="string" ||
            !Array.isArray(f.signals||[]) || !Array.isArray(f.hunks||[])))) throw new Error("改动记录格式不正确。");
        if(data.demo) {
          if(!replaceOK())return;
          target(true,parsed);
          return;
        }
        if(parsed.project_id && parsed.project_id!==data.context.project)
          throw new Error("项目代号不符。请新建对应项目或重新生成报告。");
        if(!parsed.project_id && !confirm("报告没有项目代号。请确认 "+(parsed.repo||"本地版本")+" "+parsed.head.slice(0,10)+" 属于「"+data.context.project+"」。")) return;
        const previous=git;
        try {git=parsed; renderGit();} catch(e) {git=previous; renderGit(); throw e;}
        notify("已读取项目报告。点击具体变更后核实个人分工。");
      } else {
        if(parsed.schema!=="offer-session/1" || !Array.isArray(parsed.facts)
           || typeof parsed.resume!=="string") throw new Error("请选择练习室导出的进度文件。");
        const ctx=Coach.context(parsed.context);
        const checked=Coach.audit({context:ctx,facts:parsed.facts,resume:parsed.resume||"空",jd:parsed.jd,maxChars:parsed.maxChars});
        const records=Coach.history(parsed.history);
        const next={context:ctx,history:records,resume:parsed.resume,jd:parsed.jd??"",demo:parsed.demo===true,
          facts:checked.facts.map(({type,text,source,basis,project,attested})=>({type,text,source,basis,project,attested}))};
        if(parsed.maxChars!==undefined)next.maxChars=parsed.maxChars;
        if(!replaceOK()) return;
        setData(next,records.length&&next.resume?"drill":"audit"); notify("已导入本地进度。");
      }
    } catch(err) { notify(err instanceof SyntaxError||err instanceof TypeError?"文件格式不正确，请检查内容。":err.message); }
  };
  $("save").onclick=()=>run(()=>{
    if(replacedExample())return notify("请先用当前文字新建项目，避免混入示例材料。");
    const facts=data.facts;
    const check=Coach.audit({...data,facts,resume:data.resume.trim()||"空"});
    if (Coach.isSensitive(data.resume)||check.facts.some(f=>f.blocked.includes("请先脱敏"))) throw new Error("内容中包含敏感字段，请先脱敏。");
    if($("qNote").value.trim()&&!confirm("未自评的回答不会导出。继续导出已完成内容？")) return;
    download("offer-session-"+today()+".json",JSON.stringify({schema:"offer-session/1",...data,facts},null,2),"application/json");
    dirty=false;
    notify("已导出原句、岗位描述、事实和复练进度。请私密保管。");
  });

  function canSwitch() { return !$("qNote").value.trim() || confirm("当前回答还未记录。放弃草稿并继续吗？"); }
  function practiceTopic(topic) {
    if(!canSwitch())return;
    resetAnswer();selected=topic;focus="";renderPractice();
    $("qLabel").scrollIntoView({block:"nearest"});
  }
  function renderReview(scoped,practice) {
    const last=scoped.at(-1);
    $("recent").hidden=!last;
    $("recapBody").replaceChildren();
    if(last) {
      $("recentTitle").textContent="最近一次 · "+Coach.bank[last.topic].name+" · "+outcome[last.result];
      $("recentHelp").textContent=last.day===today()?"卡片只显示上一题。可以先试下一题，再回来对照。":
        "隔天复测前查看同考点旧答，今天该考点会按看过提示记录。";
      $("openRecap").onclick=()=>{
        if(last.day!==today()){
          reviewed.add(reviewKey(last.topic));
          if(selected===last.topic && $("ratings").hidden) markReview();
        }
        const card=Coach.recap(last);
        $("recapTitle").textContent=card.title;
        $("recapBody").replaceChildren(...card.rows.map(([label,value])=>{
          const n=div("row");n.append(el("small",label),el("p",value));return n;
        }));
        $("recapFile").onclick=()=>download("offer-review-"+last.day+".txt",
          [card.title,...card.rows.map(([label,value])=>label+"　"+value)].join("\n"),"text/plain;charset=utf-8");
        $("recapNext").onclick=()=>{$("recap").close();practiceTopic(last.topic);};
        $("recap").showModal();
      };
    } else $("openRecap").onclick=null;
    const rows=Coach.schedule(practice,today());
    $("schedule").hidden=!rows.length;
    $("queue").replaceChildren(...rows.map(item=>{
      const n=div("row flex"),info=div("");
      info.append(el("b",item.name),el("small",item.day+" · "+item.status));
      n.append(info,item.due?button(item.action+" →",()=>practiceTopic(item.topic),"fine"):el("span",item.action,"badge"));
      return n;
    }));
  }
  const reviewed=new Set();
  const reviewKey=topic=>JSON.stringify([data.context,topic,today()]);
  function markReview() {
    turn.hinted=true;
    $("reviewed").hidden=false;
    document.querySelector("[data-result=independent]").disabled=true;
  }
  function resetAnswer() {
    turn=null;
    $("reviewed").hidden=true;
    $("qNote").value="";$("qNote").readOnly=false;
    $("probeNote").value="";$("probeNote").readOnly=false;
    $("probeBox").hidden=true;$("probe").hidden=false;
    $("probeReview").hidden=true;$("probeReview").replaceChildren();
    $("guide").hidden=true;$("ratings").hidden=true;
    $("reveal").hidden=false;$("finish").hidden=false;
    document.querySelector("[data-result=independent]").disabled=false;
  }
  function renderPractice(variant) {
    let plan;
    try {plan=getPlan();} catch (e) {notify("请先在简历体检中填写一条项目描述。");navigate("audit");return;}
    const scoped=data.history.filter(item=>Coach.same(item.context,data.context));
    const item=plan.practice.find(p=>p.topic===selected)||plan.practice[0];
    selected=item.topic;
    const spec=Coach.bank[selected];
    turn={topic:selected,variant:variant??item.variant,level:item.level,hinted:false};
    if(reviewed.has(reviewKey(selected)))markReview();
    if (seen.has(turnKey()) || scoped.some(r=>r.day===today()&&r.topic===selected&&r.variant===turn.variant)) {
      $("reveal").onclick();
    }
    $("qLabel").textContent=spec.name+"　/　层级 "+item.level+"　·　情境 "+(turn.variant+1);
    const anchor=focus || plan.rows.find(r=>r.topic===selected)?.text ||
      plan.facts.find(f=>f.project===data.context.project && Coach.topicsFor(f.text).includes(selected))?.text || data.context.project;
    $("anchor").textContent="围绕「"+anchor+"」";
    $("prompt").textContent=spec.questions[turn.variant];
    $("criteria").textContent=spec.check;
    $("topics").replaceChildren(...plan.practice.map(p=>{
      const b=button("",()=>practiceTopic(p.topic),"topic"+(selected===p.topic?" active":""));
      b.append(el("span",p.name),el("small",p.status));return b;
    }));
    const last=$("previous");
    last.replaceChildren(el("h2","同一考点的变化"));
    if(!item.last) last.append(el("p","当前岗位、阶段和简历版本下，还没有这个考点的记录。","muted"));
    for(const r of [item.previous,item.last].filter(Boolean)) {
      last.append(el("p",r.day+"　情境 "+(r.variant+1)+" · "+outcome[r.result],"row"),el("small",r.note||"未附要点","review"));
    }
    if(item.last) last.append(el("small","下一步　"+item.exercise,"review"));
    $("tests").replaceChildren(...[...scoped].reverse().map(r=>{
      const n=div("row");
      n.append(el("b",Coach.bank[r.topic].name+" · "+outcome[r.result]),el("small",r.day+" · 情境 "+(r.variant+1)));
      if(r.note) n.append(el("small",r.note,"review"));
      if(r.probe) n.append(el("small","追问　"+r.probe.question+"　补答　"+r.probe.note,"review"));
      return n;
    }));
    if(!scoped.length) $("tests").append(el("small","尚未完成自评。"));
    $("undo").disabled=!scoped.length;
    renderReview(scoped,plan.practice);
    showReview(!$("guide").hidden);
  }
  function showReview(visible) {
    document.querySelectorAll(".review").forEach(n=>n.hidden=!visible);
  }
  $("undo").onclick=()=>{
    if(!canSwitch()||!confirm("撤销本版最近一次自评？")) return;
    const record=[...data.history].reverse().find(r=>Coach.same(r.context,data.context));
    if(record) data.history.splice(data.history.lastIndexOf(record),1);
    dirty=true;resetAnswer();renderPractice();
  };
  $("skip").onclick=()=>{
    if(!canSwitch())return;
    const next=(turn.variant+1)%Coach.bank[selected].questions.length;
    resetAnswer();renderPractice(next);
  };
  $("reveal").onclick=()=>{
    seen.add(turnKey());
    turn.hinted=true;
    showReview(true);
    $("guide").textContent=Coach.bank[selected].check;
    $("guide").hidden=false;$("reveal").hidden=true;
    document.querySelector("[data-result=independent]").disabled=true;
  };
  $("probe").onclick=()=>run(()=>{
    if(!$("qNote").value.trim()) return notify("请先填写首答要点，再根据回答追问。");
    const follow=Coach.followUp($("qNote").value);
    turn.probe={id:follow.id};
    $("probeQuestion").textContent=follow.question;
    $("qNote").readOnly=true;$("probe").hidden=true;$("probeBox").hidden=false;
    $("probeNote").focus();
  });
  $("finish").onclick=()=>{
    if(!$("qNote").value.trim()) {notify("请先写下要点，卡住时也可以填「暂时不会」。");return;}
    if(Coach.isSensitive($("qNote").value)){notify("请删去摘要中的联系方式和敏感字段。");return;}
    if(turn.probe) {
      const note=$("probeNote").value.trim();
      if(!note) return notify("请补充追问要点。没有答出时可以填「暂时不会」。");
      if(Coach.isSensitive(note)) return notify("请删去追问摘要中的联系方式和敏感字段。");
      turn.probe.note=note;
      $("probeNote").readOnly=true;
      $("probeReview").replaceChildren(el("b","首答与补答分开看"),el("p","首答　"+$("qNote").value),
        el("p","补答　"+note),el("p","复核方法　"+Coach.reviewProbe(turn.probe.id)));
      $("probeReview").hidden=false;
    }
    $("probe").hidden=true;
    seen.add(turnKey());
    showReview(true);
    $("qNote").readOnly=true;$("ratings").hidden=false;$("finish").hidden=true;$("reveal").hidden=true;
  };
  document.querySelectorAll("[data-result]").forEach(b=>b.onclick=()=>run(()=>{
    if($("ratings").hidden)return;
    const record=Coach.normalizeRecord({...turn, context:data.context,day:today(),result:b.dataset.result,note:$("qNote").value});
    data.history=Coach.history([...data.history,record]);beforeEdit=null;dirty=true;
    resetAnswer();renderPractice();$("recent").scrollIntoView({block:"nearest"});
    notify("本题已记录。可查看复盘卡，或直接试下一题。");
  }));
  function navigate(view) {
    if(current==="drill" && view!=="drill"){
      if(!canSwitch()) return;
      resetAnswer();focus="";
    }
    const sameTurn=current==="drill"&&view==="drill"&&turn;
    current=view;
    renderStarter();
    for(const id of ["audit","project","drill"]) $(id).hidden=view!==id;
    document.querySelectorAll("nav [data-view]").forEach(b=> b.setAttribute("aria-current",b.dataset.view===view?"step":"false"));
    if(view==="audit")renderAudit();
    if(view==="drill"&&!sameTurn)renderPractice();
    window.scrollTo(0,0);
  }
  document.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>navigate(b.dataset.view));
  const track=tracks.findIndex(([key])=>location.hash==="#"+key);
  setData(track<0?data:fromExample(track), "audit");
})();
