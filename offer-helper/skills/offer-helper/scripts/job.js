/* Offline JD review. Return original snippets and evidence IDs, never generated claims. */
"use strict";
const JobReview = (() => {
  // Word boundaries prevent Java/JavaScript, React/reactive and JS/JSON collisions.
  // Aliases are limited to spellings of the same tool. Adjacent tools are not substitutes.
  const terms = [
    ["JavaScript","javascript|js"],["TypeScript","typescript|ts"],["Java","java"],["Python","python"],
    ["Go","golang|go"],["C++","c\\+\\+"],["C#","c#"],["Rust","rust"],["Kotlin","kotlin"],
    ["Swift","swift"],["HTML","html5?"],["CSS","css3?"],["React","react(?:js)?(?:[1-9]\\d?)?"],
    ["Vue","vue(?:\\.js|js)?[23]?"],["Node.js","node(?:\\.js|js)?"],["ES6","es6\\+?"],
    ["Webpack","webpack"],["Vite","vite"],["ECharts","echarts"],["Redux","redux"],["Nuxt","nuxt[23]?"],
    ["Tailwind CSS","tailwind(?:\\s*css)?"],["Figma","figma"],["AJAX","ajax"],["响应式","响应式"],
    ["Django","django"],["FastAPI","fastapi"],["Shell","shell"],["SQLite","sqlite"],
    ["NLP","nlp|自然语言处理"],["重排","重排|rerank(?:ing)?"],["LangGraph","langgraph"],
    ["Spring Boot","spring[ -]?boot"],["Spring Cloud","spring[ -]?cloud"],["MyBatis","mybatis"],
    ["Redis","redis"],["MySQL","mysql"],["SQL","sql"],["PostgreSQL","postgres(?:ql)?"],["Docker","docker"],
    ["Kubernetes","kubernetes|k8s"],["Linux","linux"],["Git","git"],["HTTP","https?"],["API","api"],
    ["WebSocket","websocket"],["SSE","sse"],["Kafka","kafka"],["RocketMQ","rocketmq"],["RabbitMQ","rabbitmq"],
    ["MQ","mq|消息队列|rocketmq|rabbitmq|kafka"],["PyTorch","pytorch"],["PaddlePaddle","paddlepaddle"],
    ["TensorFlow","tensorflow"],["ONNX","onnx"],["OpenCV","opencv"],["OCR","ocr|文字识别"],
    ["RAG","rag|检索增强生成"],["Agent","agents?|智能体"],["LLM","llms?|大模型"],
    ["Prompt","prompts?|提示词"],["LangChain","langchain"],["微调","微调|fine[ -]?tuning"],
    ["小程序","小程序"],["目标检测","目标检测"],["模型评估","模型评估|模型评测"],["数据标注","数据标注"],
    ["可视化","可视化"],["性能优化","性能优化"],["接口文档","接口文档|api\\s*文档"],
    ["单元测试","单元测试|单测"],["多线程","多线程"],["并发","并发"],["设计模式","设计模式"],
    ["数据结构","数据结构"],["缓存","缓存"],["数据库","数据库"],["自动化","自动化"],["检索","检索"],
  ].map(([name,source])=>[name,new RegExp("(?<![a-z0-9_])(?:"+source+")(?![a-z0-9_])","i")]);
  const gates=/全日制|在校|毕业|本科|硕士|博士|学历|专业(?:相关|要求|优先)|相关专业|应届|[0-9]{2,4}\s*届|每周|到岗|出勤|(?:实习|连续|不少于|至少).{0,12}(?:天|月|年)|[一二三四五六七八九十\d]+个?月|工作年限/;
  const plus=/加分|优先|更佳|优选|优待|优先考虑|有过.+更好|nice to have|preferred/i;
  const neg=/尚未|未使用|没(?:有)?用|不(?:会|熟悉|掌握|涉及|含|使用)|仅了解|计划|未完成|暂未|未接触|待学习|听说过|未做|未参与|无经验|没有.{0,8}经验|希望学习|拟使用|未掌握|未用|未实际|未实现|未开发|只学过|仅学习|没做过|没有做过|未上线/;
  const unique = xs=>[...new Set(xs)];
  function names(s) {
    const source=s.normalize("NFKC").replace(/\b(Node|Vue|React)\.js\b/ig,"$1")
      .replace(/\bTailwind\s+CSS\b/ig,"TailwindCSS");
    const hits=terms.filter(([,re])=>re.test(source)).map(([k])=>k);
    // A named broker counts for generic MQ, but a JD naming Kafka must not
    // silently match a different implementation through a shared parent term.
    return hits;
  }
  function parse(jd) {
    const parts=[];
    let section="";
    for(const line of jd.split(/\r?\n/)) {
      const header=line.match(/^[#\s\d.、*一二三四五六七八九十()（）-]*[【\[]?\s*(加分项|优先条件|加分条件|优先项|任职要求|任职资格|任职条件|职位要求|岗位要求|岗位职责|工作职责|资格要求|职位描述|工作内容)\s*(?:[】\]]\s*[:：]?|[:：]|$)/);
      if(header) section=plus.test(header[1])?"加分":"";
      const body=header ? line.slice(header[0].length) : line;
      for(const raw of body.split(/[。；;！？]|\s+(?=\d{1,2}[、.)）])/)) {
        const clean=raw.replace(/^\s*(?:[-*•]|\d{1,2}[、.)）])\s*/,"").trim();
        if(!clean)continue;
        // Keep slash/、 lists and alternatives together. Separate mixed qualification and preference clauses.
        const chunks=clean.split(/[，,]/).map(x=>x.trim()).filter(Boolean);
        const groups=[];
        for(const chunk of chunks) {
          const type=section || (plus.test(chunk)?"加分":gates.test(chunk)?"资格":"职责与技能");
          if(type==="资格" && groups.length && groups.at(-1).type===type) groups.at(-1).text+="，"+chunk;
          else groups.push({type,text:chunk});
        }
        for(const group of groups) {
          const skills=names(group.text).filter(n=>n!=="MQ"||/(?:^|[^a-z])MQ\b|消息队列/i.test(group.text));
          if(!skills.length && group.type==="职责与技能" && /^(?:岗位|工作|职位|任职|技术)(?:职责|要求|描述)[:：]?$/.test(group.text))continue;
          parts.push({...group,skills});
        }
      }
    }
    return parts;
  }
  function analyze(jd,resume,ready,draft) {
    const items=parse(jd);
    const facts=ready.filter(f=>f.type==="本人动作" && !neg.test(f.text)).map(f=>({...f,terms:names(f.text)}));
    const ranks=new Map(), requested=new Set();
    const requirements=items.map((req,i)=>{
      const {type,skills}=req;
      const evidence=[];
      for(const skill of skills) {
        requested.add(skill);
        if(type==="资格")continue;
        const matches=facts.filter(f=>f.terms.includes(skill));
        if(!matches.length)continue;
        evidence.push({skill,ids:matches.map(m=>m.id)});
        for(const f of matches) {
          const weight=type==="加分"?1:3;
          const rank=ranks.get(f.id)||{weight:0,hits:0,first:i};
          rank.weight=Math.max(rank.weight,weight);rank.hits+=weight;
          ranks.set(f.id,rank);
        }
      }
      const alternative=/任选|至少一|其中一|任一|或(?:者)?|[二三]选一/.test(req.text);
      const status=type==="资格"?"请核对资格":!skills.length?"需人工核对":!evidence.length?"尚无个人动作对应":
        evidence.length===skills.length?"有相关材料":alternative?"有备选项线索":"部分有线索";
      const missing=skills.filter(k=>!evidence.some(e=>e.skill===k));
      return {...req,status,evidence,alternative,missing};
    });
    const rank=id=>ranks.get(id)||{weight:0,hits:0,first:Infinity};
    const ordered=[...draft].sort((a,b)=>rank(b.id).weight-rank(a.id).weight ||
      rank(b.id).hits-rank(a.id).hits || rank(a.id).first-rank(b.id).first);
    const used=new Set(names(draft.map(d=>d.text).join("\n")));
    const review=unique(names(resume).filter(t=>requested.has(t)&&!used.has(t)));
    // Keep unverified resume excerpts out of evidence, ranking and the copyable draft.
    // Include the complete sentence so an adjacent qualifier stays visible.
    const excerpts=[];
    if(review.length) resume.split(/\r?\n/).forEach((line,i)=>{
      for(const raw of line.match(/[^。！？]+[。！？]?/g)||[]) {
        const sentence=raw.trim();
        const skills=names(sentence).filter(t=>review.includes(t));
        if(skills.length) excerpts.push({line:i+1,text:sentence,skills});
      }
    });
    return {requirements,review,excerpts,order:ordered.map(d=>d.id)};
  }
  return {analyze};
})();
if(typeof module!=="undefined" && module.exports) module.exports=JobReview;
