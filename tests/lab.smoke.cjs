/* Optional local browser smoke test. Run after tools/build_release.py with Playwright available. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {pathToFileURL}=require("node:url");
const {chromium} = require("playwright");
const target = path.resolve(process.argv[2] || "dist/offer-helper-lab.html");
const out = path.resolve("output/playwright");
fs.mkdirSync(out,{recursive:true});

async function verify(browser, width) {
  const failures=[];
  const context=await browser.newContext({viewport:{width,height:900},offline:true});
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(30000);
  page.on("pageerror",e=>failures.push(e.message));
  page.on("console",m=>{if(m.type()==="error") failures.push(m.text());});
  page.on("request",r=>{if(/^https?:/.test(r.url()))failures.push(r.url());});
  page.on("dialog",d=>d.accept());
  const get=id=>page.locator("#"+id);
  const click=id=>get(id).click();
  const nav=name=>page.locator("nav [data-view="+name+"]").click();
  const set=id=>get(id).fill(id==="qNote"?"我能解释更新结果，还需要练冲突处理。":"");
  async function screen(name) {
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), "overflow: "+name);
    await page.screenshot({path:path.join(out,"lab-"+name+"-"+width+".png"),fullPage:true});
  }
  async function exported(id) {
    const download=page.waitForEvent("download");
    await click(id);
    return fs.readFileSync(await (await download).path(),"utf8");
  }
  async function file(button, data) {
    const picker=page.waitForEvent("filechooser");
    await click(button);
    await (await picker).setFiles({name:"record.json",mimeType:"application/json",
                                    buffer:Buffer.from(JSON.stringify(data))});
  }

  await page.goto(pathToFileURL(target).href);
  await get("issues").locator(".row").first().waitFor();
  assert.equal(await get("issues").locator(".row").count(),4);
  assert.ok(!(await get("draft").innerText()).includes("80%"));
  await screen("audit");
  const roleSpec="【任职要求】\n每周实习四天\n掌握 MySQL 和 Redis\n【加分项】\n熟悉 Java";
  await get("jd").fill(roleSpec);
  assert.match(await get("jobList").innerText(),/MySQL → E2/);
  assert.match(await get("jobList").innerText(),/未对应　Redis/);
  assert.match(await get("jobList").innerText(),/请核对资格/);
  assert.match(await get("jobList").innerText(),/加分/);
  assert.match(await get("draft").innerText(),/^用 MySQL/);
  assert.doesNotMatch(await get("draft").innerText(),/Redis|Java/);
  await screen("job");
  const original=await get("resume").inputValue();
  await get("resume").fill(original+"\n团队使用 Redis；仅参与讨论。");
  await get("jobList").locator("summary").click();
  assert.match(await get("jobList").innerText(),/团队使用 Redis；仅参与讨论。/);
  assert.doesNotMatch(await get("draft").innerText(),/Redis/);
  assert.match(await exported("report"),/待核对原句 · 第 3 行/);
  await get("resume").fill(original);
  await get("jobList").locator("button").first().click();
  assert.match(await get("anchor").innerText(),/MySQL/);
  await nav("audit");
  await get("jd").fill("联系方式 a@example.org");
  assert.ok(await get("report").isDisabled());
  assert.ok(await get("jobPanel").isHidden());
  await get("jd").fill(roleSpec);
  const report=await exported("report");
  assert.match(report,/岗位要求与项目证据/);
  assert.ok(report.includes("JMeter") && report.includes("事实与出处"));
  await page.locator("#issues button").first().click();
  const q1=await get("prompt").innerText();
  await click("reveal"); await nav("audit"); await nav("drill");
  assert.equal(await get("prompt").innerText(),q1);
  assert.ok(await get("guide").isVisible());
  await set("qNote"); await click("finish");
  assert.ok(await page.locator("[data-result=independent]").isDisabled());
  for (const selector of ["#skip","[data-result=hint]","[data-result=gap]"])
    assert.ok(await page.locator(selector).evaluate(n=>getComputedStyle(n).color!==getComputedStyle(n).backgroundColor));
  await page.locator("[data-result=hint]").click();
  assert.notEqual(await get("prompt").innerText(),q1);
  assert.doesNotMatch(await get("previous").innerText(),/冲突处理/);
  assert.doesNotMatch(await get("tests").innerText(),/冲突处理/);
  await get("qNote").fill("规划是100并发，没有实际上线");
  await click("probe");
  assert.ok(!(await get("qNote").isEditable()));
  assert.match(await get("probeQuestion").innerText(),/运行/);
  await get("probeNote").fill("a@example.org");await click("finish");
  assert.ok(await get("ratings").isHidden());
  await get("probeNote").fill("没有生产记录，只有容量规划");
  assert.ok(await get("probeReview").isHidden());
  await click("finish");
  assert.match(await get("probeReview").innerText(),/预期容量/);
  await page.locator("[data-result=independent]").click();
  assert.equal(await get("tests").locator(".row").count(),2);
  await screen("drill");
  const data=JSON.parse(await exported("save"));
  assert.equal(data.jd,roleSpec);
  assert.deepEqual(data.history.map(h=>h.result),["hint","independent"]);
  assert.match(data.history[1].note,/规划是100/);
  assert.match(data.history[1].probe.note,/容量规划/);
  assert.doesNotMatch(await get("tests").innerText(),/容量规划/);
  await click("edit");await get("version").fill("B");
  await page.locator("#contextForm [type=submit]").click();
  assert.equal(await get("tests").locator(".row").count(),0);
  await file("load",data);
  await get("tests").locator(".row").first().waitFor();
  assert.equal(await get("tests").locator(".row").count(),2);
  await nav("audit");assert.equal(await get("jd").inputValue(),roleSpec);
  await get("jd").fill(roleSpec+" ");
  assert.doesNotMatch(await get("context").innerText(),/A-2/);
  await get("jd").fill("前端 React");
  assert.match(await get("context").innerText(),/A-2/);
  await get("jd").fill(roleSpec);
  assert.doesNotMatch(await get("context").innerText(),/A-2/);
  await nav("drill");assert.equal(await get("tests").locator(".row").count(),2);
  await click("reveal");assert.match(await get("tests").innerText(),/容量规划/);
  await click("undo");
  assert.equal(await get("tests").locator(".row").count(),1);
  await nav("audit"); await get("resume").fill("修改过的原句");
  assert.match(await get("context").innerText(),/A-2/);
  await nav("drill");
  assert.equal(await get("tests").locator(".row").count(),0);
  await nav("project");
  await screen("project");
  const unsafe = "<img src=x onerror=alert(1)>";
  const sample = {schema:"offer-project/1",head:"f".repeat(40),project:{locations:{tests:["tests/demo.py"]}},
    identity:"display_name",ref:"course",examined:4,matches:1,ambiguous_name:true,
    candidate_sample:[{date:"2026-10-20",commit:"e".repeat(40),changes:[
      {path:"src/test.py",kind:"source",added:7,deleted:0,signals:[{line:7,label:"缓存策略",topic:"cache"}]}]}]};
  await file("importGit",sample);
  await get("projectName").fill("选课实验");await get("role").fill("后端");
  await page.locator("#contextForm [type=submit]").click();
  assert.match(await get("evidenceQuestions").innerText(),/缓存一致性/);
  await file("importGit",{...sample,project:{leads:[{kind:"source",path:"src/cache.py",
    signals:[{line:26,label:"并发加载",topic:"cacheLoad"}]}]}});
  await get("gitList").getByText("指定版本中的实现与测试").waitFor();
  assert.match(await get("evidenceQuestions").innerText(),/并发加载/);
  await file("importGit",{...sample,project_id:"另一个项目",ref:"unrelated"});
  await get("message").filter({hasText:"项目代号不符"}).waitFor();
  assert.ok(!(await get("gitSummary").innerText()).includes("unrelated"));
  await get("gitList").locator("button").first().click();
  const fact = page.locator(".fact").first();
  assert.equal(await fact.locator("select").inputValue(),"待核实");
  assert.match(await fact.locator("input").first().inputValue(),/ffffffffff src\/cache\.py:26/);
  await fact.locator("textarea").fill("用 Redis 缓存订单");
  await nav("audit"); await get("resume").fill(unsafe+"\n用 Redis 缓存订单");
  assert.ok(await get("copy").isDisabled());
  assert.equal(await page.locator("img").count(),0);
  await nav("project");await fact.locator("select").selectOption("本人动作");
  await nav("audit");
  assert.ok(await get("copy").isDisabled());
  await nav("project");
  const attested=fact.locator("input[type=checkbox]");
  await attested.check();
  await fact.locator("textarea").fill("用 Redis 缓存订单数据");
  assert.ok(!await attested.isChecked());
  await fact.locator("textarea").fill("用 Redis 缓存订单");
  await attested.check();
  await file("load",JSON.parse(await exported("save")));
  await get("draft").filter({hasText:"用 Redis 缓存订单"}).waitFor();
  assert.equal(await get("draft").innerText(),"用 Redis 缓存订单");
  assert.ok(!(await get("draft").innerText()).includes("JMeter"));
  await nav("drill");await get("qNote").fill("person@example.com");await click("finish");
  assert.ok(await get("ratings").isHidden());
  assert.ok(await get("qNote").isEditable());
  await get("qNote").fill("");
  await click("demo");await get("sampleButtons").locator("button").nth(1).click();
  assert.match(await get("stageTitle").innerText(),/看板/);
  await click("demo");await get("sampleButtons").locator("button").nth(2).click();
  assert.match(await get("draft").innerText(),/82%/);
  await click("fresh");await get("projectName").fill("新项目");await get("role").fill("算法");
  await page.locator("#contextForm [type=submit]").click();
  await nav("audit");assert.equal(await get("resume").inputValue(),"");
  assert.ok(await get("copy").isDisabled());
  await file("load", require("../examples/campus-session.json"));
  await get("prompt").filter({hasText:"原请求超时后重发"}).waitFor();
  assert.equal(await get("jd").inputValue(),"");
  assert.match(await get("anchor").innerText(),/版本号/);
  await nav("audit");
  assert.match(await get("issues").innerText(),/-50%/);
  assert.doesNotMatch(await get("draft").innerText(),/独立上线|真实用户|80%/);
  assert.deepEqual(failures,[]);
  console.log(width+"px · Git → 审核 → 复练 → 存档 → 换版 → 导入 · OK");
  await context.close();
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"chrome",headless:true});
  try {for(const width of [1340,390]) await verify(browser,width);}
  finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
