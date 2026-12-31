/* Conservative matching of short Chinese project statements. No remote models or I/O. */
"use strict";
const ClaimChecks = (() => {
  const norm = s => s.normalize("NFKC").trim().replace(/\s+/g,"").replace(/[。;]$/,"");
  const execution = /(?:单测|测试(?!集)|用例|回归|\bCI\b|构建|压测|验证).{0,24}(?:通过|成功|全绿|达标)|(?:通过了?|跑通).{0,10}(?:测试(?!集)|单测|用例)|经(?:测试|验证)确认|实测无/iu;
  const absolute = /永远|绝不|绝对|保证零|完全消除|从未|百分之百|零(?:错误|故障|事故|失败|误差|丢失)|无一例外|始终只|任何情况下|全部避免|100\s*[%％](?:可靠|无误|可用|避免|杜绝)/;
  const exclusive = /独立|独自|主导|全权|唯一作者|带领|全栈独自|从零搭建|独力|一人完成|独创|原创|首创/;
  const estimate = /预计|估算|预估|预期|有望|规划值|预测值|业务需求|需求规模|目标值|设计容量|理论上|尚未实测|未实测|未部署/;
  const codeOnly = /(?:^|\s)[a-f\d]{7,64}(?=\s|$)|\.[a-z0-9]{1,9}:\d+|项目仓库|代码仓库|仓库快照|源码|示例代码|测试文件|^README\b|^GitHub\b/i;
  const observed = /运行记录|执行记录|压测报告|测试报告|实验报告|实测报告|执行报告|CI\s*(?:报告|日志|运行|结果|#\d+)|运行日志|测试日志|流水线记录/i;
  function guard(f, attested) {
    const issues=[], s=f.text, material=f.source+" "+f.basis;
    if (estimate.test(s) || (estimate.test(material) && /[%％]|并发|效率|耗时|吞吐|服务了?|支撑|节省|降低|上线|实测|用户数|百分之/.test(s)))
      issues.push("需求或估算不能证明实测结果，请单列设计任务");
    if (/真机|实机/.test(s) && /仿真|模拟器/.test(material) && !/真机记录|实机记录/.test(material))
      issues.push("仿真数据不能代替真机结果");
    if (/独创|原创|首创/.test(s) && /复现|照搬|公开模型|开源基座/.test(material))
      issues.push("复现记录不能证明原创");
    if(absolute.test(s)) issues.push("全称承诺缺少边界，请改写为有范围的观察");
    if(execution.test(s) && (!observed.test(material) || !f.basis || /未(?:执行|运行|通过)|尚未|跳过|仅有源码|无记录/.test(material)))
      issues.push("用例不能证明通过，请补执行记录与适用范围");
    if(codeOnly.test(f.source) && !attested && !["团队成果","待核实","有冲突"].includes(f.type))
      issues.push("代码仅是线索，请确认本人动作或提供实际结果来源");
    if(exclusive.test(s) && (!/个人分工|分工表|本人负责|我负责|由我|本人完成|独自承担|唯一开发|任务分配|团队分工/.test(material) ||
        /分工不明|无分工|未确认/.test(material))) issues.push("缺个人分工说明");
    return issues;
  }

  // Only apply named transformations to an entire action. A fuzzy score would
  // also allow extra skills, changed speakers, a negation or a different result.
  function signature(value) {
    let s=norm(value);
    if(!s || /不|尚|未|无|计划|准备|拟|仅|协助|参与|团队|小组|队友|讨论|负责过|独立|主导|暂|假如|曾经|可能|待|[，,;。！!?？]|先.+再|之后|%|倍|线上|模拟|评测|测试集/.test(s)) return null;
    s=s.replace(/^本人(?=负责|开发|实现|编写|使用|担任)/,"")
       .replace(/^(?:在|于)(.+?)中担任(.+)$/,"担任$1$2")
       .replace(/^担任(.*?(?:营|课程|比赛))的(.+项目)(组长|成员)$/,"担任$1$2$3")
       .replace(/^用(?!户)/,"使用").replace(/^(使用.+?)实现(?=.{1,30}$)/,"$1开发")
       .replace(/^(使用.+?)构建(.{0,16}(?:框架|站点|网站|平台|环境))$/,"$1搭建$2")
       .replace(/^(使用.+?)做(.+)过滤$/,"$1筛选$2").replace(/^使用语音识别模型/,"使用ASR模型")
       .replace(/^负责(.+?)(?:的)?开发(?:与|并|和)?维护$/,"开发并维护$1")
       .replace(/^开发并维护(.+?)的([^的]{1,14})(?:与|和)([^的]{1,14})模块$/,"开发并维护$1$2与$3模块")
       .replace(/^开发并维护(.+?)和(.+)模块$/,"开发并维护$1与$2模块")
       .replace(/^合并同时访问同一(?:个)?(.+?)的请求$/,"实现同一$1的并发请求合并")
       .replace(/^实现同一个(.+?)的并发请求合并$/,"实现同一$1的并发请求合并");
    const enrich=s.match(/^(?:补充了?数据表的|为表检索补充了?)(字段语义|字段说明|业务样例|业务示例)(?:和|及|与)(字段语义|字段说明|业务样例|业务示例)$/);
    if(enrich) return "表字段补充/"+enrich.slice(1).map(t=>t.replace("字段说明","字段语义").replace("业务示例","业务样例")).sort().join("/");
    return s;
  }

  const digit="零一二三四五六七八九";
  function chinese(s) {
    if(s==="半") return 0.5;
    let total=0,part=0,d=0;
    for(const ch of s.replaceAll("两","二").replaceAll("〇","零")){
      if(digit.includes(ch)) d=d*10+digit.indexOf(ch);
      else if(ch==="万") {total+=(part+d||1)*10000;part=d=0;}
      else {part+=(d||1)*({"十":10,"百":100,"千":1000})[ch];d=0;}
    }
    return total+part+d;
  }
  function numeric(s) {
    return norm(s).replace(/(\d),(?=\d{3}(?:\D|$))/g,"$1")
      .replace(/百分之([零〇一二两三四五六七八九十百]+)(?:点([零一二三四五六七八九]+))?/g,
        (_,n,d)=>String(chinese(n))+(d?"."+[...d].map(c=>digit.indexOf(c)).join(""):"")+"%")
      .replace(/百分之(\d+(?:\.\d+)?)/g,"$1%")
      .replace(/(\d+(?:\.\d+)?)[kK]([QRT]PS)/gi,(_,n,u)=>Number(n)*1000+u.toUpperCase())
      .replace(/[零〇一二两三四五六七八九十百千万半]+(?=倍|个?百分点|%|次|条|笔|人|台|并发|毫秒|秒)/g,
        (v,i,whole)=>i && /\d/.test(whole[i-1]) ? v : String(chinese(v)));
  }
  const number = String.raw`\d+(?:\.\d+)?`;
  const count = String.raw`(?:万|亿)?(?:条|笔|次|个|张|帧|人|请求|项|份|行|[kKMG][Bb]|字节|tokens?)(?:\/(?:秒钟?|分钟?|小时|s|min|h|天))?`;
  const unit = String.raw`(?:毫秒|微秒|分钟|小时|秒|ms|μs|us|s|%|QPS|qps|TPS|tps|RPS|rps|req\/s|fps|`+count+`)`;
  const pair = new RegExp("(?<![.\\d-])("+number+")("+unit+")?(?:→|->|到|至|降至|升至|升到|降低到|降到|提升至|提升到|提高到|提升为|提高至|缩短至|变为|增至)("+number+")("+unit+")?(?![a-zA-Z\\d./%]|,\\d)","g");
  const delta = new RegExp("(降低|减少|下降|缩短|提升|增长|提高|增加|提速|优化|增幅|降幅|涨幅|上升|加速|快|变为|达到|增至|升至|变成|是)(到|至|为)?了?(?:原来|原值|原先|原有|之前|基线|原|优化前)?的?约?("+number+")(%|个?百分点|倍|[xX×])","g");
  const ratio = /倍|百分点|\d\s*[xX×](?![a-zA-Z\d])|减半/;
  const trend = /降低|减少|下降|提升|缩短|增长|增至|翻倍|提高|提速|减半|升至|(?:节省|节约|降本|上升|增加|优化|加速|降幅|涨幅|增幅)了?约?\d/;
  function quantity(n, name=""){
    const time={ms:1,"毫秒":1,"秒":1000,s:1000,"微秒":.001,us:.001,"μs":.001,"分钟":60000,"小时":3600000};
    if(time[name]) return ["time",n*time[name]];
    if(/^(?:qps|tps|rps|req\/s|fps)$/i.test(name)) return [name.toLowerCase().replace(/^req\/s$/,"rps"),+n];
    const [base,period]=name.split("/");
    const multiplier=base.startsWith("万")?1e4:base.startsWith("亿")?1e8:1;
    const divisor=period ? (/^(分|min)/.test(period)?60:/^(小时|h)/.test(period)?3600:period==="天"?86400:1):1;
    return [base.replace(/^[万亿]/,"")+(period?"/s":""),n*multiplier/divisor];
  }
  function pairs(s){
    return [...numeric(s).matchAll(pair)].map(m=>[quantity(m[1],m[2]),quantity(m[3],m[4])]);
  }
  function improving(s){return trend.test(norm(s)) || ratio.test(s) || /降至|降到|翻一倍/.test(s);}
  function verifyDelta(statement,basis) {
    const raw=numeric(statement);
    const s=raw.replace(/(?:下降|减少|缩短|降低)一半|减半/g,"下降50%").replace(/翻(?:一|1)?倍/g,"提升100%")
      .replace(/(?:节省|节约|降本)(?=了?约?\d)/g,"减少");
    const claims=[...s.matchAll(delta)], inline=pairs(raw), refs=pairs(basis);
    // A single observed rate does not assert a relative change.
    if (!inline.length && !refs.length && claims.length===1 && /^(达到|是)$/.test(claims[0][1]) && claims[0][4]==="%") {
      const rates=[...numeric(basis).matchAll(/(\d+(?:\.\d+)?)%(以上|以下|左右)?/g)];
      if(rates.length===1 && (Number(rates[0][1])!==Number(claims[0][3]) ||
        (rates[0][2]||"")!==(s.match(/%(以上|以下|左右)/)?.[1]||""))) return "百分率或范围与口径不一致";
      return "";
    }
    if(!inline.length && /\d[^\d,;。]{0,15}(?:→|->|降至|升至|降到|提高到|提升至|提升到|缩短至|增至|到|变为)\d/.test(raw))
      return "不能核对正文中的前后值，请改用明确且可比较的单位";
    const relative=claims.length || ratio.test(raw) || /(?:提升|降低|缩短|增长|下降|提高|减少|增加|增幅|降幅|上升).{0,5}%/.test(s);
    if (!relative && !inline.length) return "";
    if(refs.length!==1 || inline.length>1 || claims.length>1) return "请在口径中写一组同条件前后值，如 120ms → 60ms";
    const [[u,a],[v,b]]=refs[0];
    if(u!==v || !Number.isFinite(a+b)) return "前后值的单位缺失或不可比较";
    if(inline.length && inline[0].some(([unit,value],i)=>unit!==u || Math.abs(value-refs[0][i][1])>1e-8))
      return "正文中的前后值或单位与口径不符";
    if(inline.length && ((/降至|降低到|下降到|缩短至|降到/.test(raw) && b>=a) ||
        (/升到|提升至|提高到|升至|提高至|增至/.test(raw) && b<=a))) return "前后值与变化方向不符";
    if(!claims.length) {
      if(!ratio.test(raw) && inline.length) return "";
      return "未识别的变化表述，请直接写同单位前后值";
    }
    const [,verb,suffix,amount,symbol]=claims[0];
    const times=/倍|[xX×]/.test(symbol), points=/百分点/.test(symbol);
    const final=!!suffix || /变为|达到|增至|升至|变成|是|加速/.test(verb);
    if(points && (u!=="%" || final)) return "百分点需要用两个百分率计算差值";
    if(!a && !points && !(final && symbol==="%")) return "基线为零，无法计算相对变化";
    const down=/降低|减少|下降|缩短|降幅/.test(verb);
    if(times && down) return "下降倍数含义不清，请写前后值或降幅百分比";
    if(final && symbol==="%" && u!=="%") return "目标百分率与前后值单位不符";
    const result=times ? (final ? b/a : (b-a)/a) : points ? b-a : final ? b : (b-a)*100/a;
    const signed=down&&!final ? -Number(amount) : Number(amount);
    const tolerance=.5*10**-(amount.split(".")[1]||"").length;
    const signWrong=(!final || suffix || /增至|升至/.test(verb)) && (down ? b>=a : b<=a);
    if(!Number.isFinite(result) || !Number.isFinite(signed) || signWrong || Math.abs(result-signed)>tolerance+1e-9)
      return times ? "倍数不符。结果为原来的 "+Number((b/a).toFixed(4))+" 倍，增量为原来的 "+Number(((b-a)/a).toFixed(4))+" 倍"
        : "变化方向或幅度不符，按前后值计算为 "+Number(result.toFixed(3))+(points?" 个百分点":"%")+
          (u==="%"&&!points&&!final?"，差值为 "+Number((b-a).toFixed(5))+" 个百分点":"");
    return "";
  }
  return {guard,execution,exclusive,absolute,signature,improving,verifyDelta,numeric,codeOnly};
})();
if(typeof module!=="undefined" && module.exports) module.exports=ClaimChecks;
