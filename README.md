# offer-helper · 上岸 Offer 助手

给**有项目经历、正在找实习或校招工作的计算机专业学生**。从一笔提交、一页实验报告或一句简历出发，找出你实际做过的工作，写清证据，再练面试官最可能追问的部分。

**[下载离线练习室](https://github.com/dominciyue/resume_skill/releases/latest/download/offer-helper-lab.html)**　·　**[下载 Skill](https://github.com/dominciyue/resume_skill/releases/latest/download/offer-helper.zip)**　·　[看学生项目示例](examples/campus.md)　·　[看一页简历](examples/resume.pdf)

## 先试一句

> “主导教务系统上线，支撑 200 人同时在线选课。”

三个人的课程设计，能确认的是自己开发了选课后端，做过 JMeter 模拟测试。这时可以写「在三人课程项目中开发选课模块后端，用 JMeter 模拟 200 并发选课」。下一步就练「两个人同时选最后一个名额，失败的一方如何知道结果？」

**想现在自己试**，下载 `offer-helper-lab.html`，用现代浏览器打开。可切换后端选课、前端看板、AI 检索三个教学案例。点「新建项目」使用自己的材料。练习室使用本地规则和自评，无需账号、联网或安装依赖。

[![离线项目练习室将简历拆成四项，标出三项需要核实的表述，给出带出处的保守改写。](examples/lab.png)](examples/campus.md)

**想让 AI 读代码、理解上下文并跟着回答追问**，安装下面的 Skill，直接发一段话。无需先建库或准备完整简历。

```text
帮我做简历体检。我写的是「主导教务系统上线，支撑 200 人同时在线选课」。
实际是三人课程项目，我负责选课后端，用 JMeter 模拟了 200 并发。
请给我一个有依据的版本，再问我一道面试题。先不保存。
```

| 你现在想做什么 | 可以这样说 | 你会得到什么 |
| --- | --- | --- |
| 检查一句话 | 这句写得夸张吗？ | 风险、依据、保守改写和可能的追问 |
| 从项目提取经历 | 这是 GitHub 仓库和我提交的 PR，哪些能写？ | 追一条从入口到验证的实现路径，分清本人动作和团队成果。[看实测](examples/github-intake-example.md) |
| 复用旧材料 | 帮我把旧简历、仓库和项目报告合成经历库 | 按来源整理的个人材料，后续可增量更新 |
| 投一个岗位 | 这是 JD，帮我生成一页后端简历 | A4 简历、匹配依据、硬门槛和补齐建议。[看匹配报告](examples/demo.md) |
| 练面试 | 只练订单缓存，一次问一题 | 沿实际经历追问，结束后指出哪里解释不清。也能练自我介绍、行为面和反问 |
| 接着上次练 | 这是上次摘要，换个情境再考我 | 对比同一考点的独立回答和提示依赖，给出下一次练习目标 |

## 用自己的项目练一轮

1. **项目证据**。填入本人动作、出处和数据口径。课程报告、组内分工、可公开的 PR 都能用。导入 Git 报告后，点某个改动会先标记为「待核实」，查过代码和分工后再确认。
2. **简历体检**。粘贴这一个项目的原句。对照每项的风险和出处，修正角色、上线范围、单位或基线。练习室按原文保守匹配，可复算部分单组对照。同义改写、因果关系和代码含义交给 Skill 进一步核实。
3. **面试复练**。从一条风险点进入练习。先口述，写下要点，再按标准自评。内置 12 个考点、36 个情境。优先复练卡住和用过提示的题。切换岗位、实习或校招阶段、简历版本时分开统计。关闭前按需「导出进度」，下次导入同一文件继续。

### 可选 · 从 Git 报告开始

在解压后包含 `SKILL.md` 的目录中执行。按需选一条，替换路径、身份和项目代号。把输出放在自己的私有目录，用练习室「项目证据 → 读取 Git 报告」导入。

```sh
python scripts/git_evidence.py "/path/to/repo" --author "Git 显示名" --project "选课系统" > project.json
python scripts/git_evidence.py https://github.com/owner/repo/pull/18 --login username --project "选课系统" > project.json
```

本地用 `--ref feature/enroll --base main` 只看分支独有历史。公开仓库或 PR 默认匿名读取 GitHub，限流时可改用本地副本，或自行加 `--gh` 使用已登录的 GitHub CLI。省略身份只看项目，不会把提交归到个人。报告含短线索、版本和相对路径，不输出代码正文或作者邮箱。历史、文件和差异有取样限制，详见[核对范围](offer-helper/skills/offer-helper/experience/github.md)。

[完整对话示例](examples/demo.md) · [v1.1 的 68 秒演示](https://github.com/dominciyue/resume_skill/releases/download/v1.1.0/offer-helper-demo.mp4) · [校招工作流](offer-helper/skills/offer-helper/references/campus.md)

## 安装

### Claude Code

在 Claude Code 对话框内依次执行，然后重开会话或运行 `/reload-plugins`。

```text
/plugin marketplace add dominciyue/resume_skill
/plugin install offer-helper@resume-skill-marketplace
```

更新时依次使用 `/plugin marketplace update resume-skill-marketplace` 和 `/plugin update offer-helper@resume-skill-marketplace`。[插件安装说明](https://code.claude.com/docs/en/plugins/install)

### Claude 网页版

1. 下载 [offer-helper.zip](https://github.com/dominciyue/resume_skill/releases/latest/download/offer-helper.zip)，保留压缩包。GitHub 自动提供的 Source code 包含整个仓库，请选文件名为 `offer-helper.zip` 的附件。
2. 在 [Claude Plugins](https://claude.ai/plugins) 中选择 **Add → Upload plugin** 上传。旧界面可在 **Customize → Skills** 下新增并上传技能。入口受账号和组织设置影响，见 [Claude 官方说明](https://support.claude.com/en/articles/12512180-use-skills-in-claude)。
3. 启用后开新对话，粘贴上面的体检示例。若当前会话不能读取仓库，粘贴脱敏的 PR 摘要和本人分工即可。

### Codex、Cursor 或手动安装

下载 [offer-helper.zip](https://github.com/dominciyue/resume_skill/releases/latest/download/offer-helper.zip) 并解压一次。复制**包含 `SKILL.md` 的整个 `offer-helper` 文件夹**到下面任一位置。Windows 上 `~` 对应你的用户目录。已有同名技能时先备份自定义改动。

| 工具 | 个人安装后的入口 | 只在某个项目里使用 |
| --- | --- | --- |
| [Codex](https://developers.openai.com/codex/skills/) | `~/.agents/skills/offer-helper/SKILL.md` | `.agents/skills/offer-helper/SKILL.md` |
| [Cursor](https://cursor.com/docs/skills) | `~/.cursor/skills/offer-helper/SKILL.md` | `.cursor/skills/offer-helper/SKILL.md` |
| Claude Code | `~/.claude/skills/offer-helper/SKILL.md` | `.claude/skills/offer-helper/SKILL.md` |

重开会话并输入「用 offer-helper 检查这句话」。如从源码安装，复制 [offer-helper/skills/offer-helper/](offer-helper/skills/offer-helper/)，外层是插件目录。一个环境选一种安装方式即可。

## 数据、费用与限制

- 本项目按 MIT 许可提供，不需要单独注册账号。所用 AI 工具可能有订阅、调用费用和权限限制。仅使用练习室或在对话中体检、改写、面试，无需 Python。可选的 [Git 工具](offer-helper/skills/offer-helper/scripts/git_evidence.py) 需要 Python 3.9+，读取本地仓库另需 Git。
- **练习室不自动保存或上传材料**。导出的体检报告及进度文件是明文，包含简历原句和事实，进度另含答题摘要。只保存选用的 Git 来源，不保存整份 Git 报告。换版保留旧版答题摘要，需要保留旧版原文时请先单独导出。
- **先脱敏再使用。** 文件存到本地时，输入和工具读取的内容仍可能由所选模型服务处理。请隐去电话、住址和公司内部信息，不发送密码、令牌、未获准分享的代码或他人简历。检索 GitHub 时会访问对应服务。
- 体检默认只在对话里展示。使用私有持久目录时，经历库在 `~/offer-helper-data/profile.md`，简历在同一目录。选择保存的复练摘要在 `interviews/` 下，每轮一份。可自行备份、修改或删除对应文件。聊天记录和云端数据需按所用服务单独管理。
- 没有持久目录时，复制 Markdown 摘要留存，下次粘贴即可继续。无法直接生成 PDF 时拿到 HTML 后按[导出指南](offer-helper/skills/offer-helper/references/export-guide.md)打印。
- 模型可能误判经历或归属，投递前请核实本人分工、数字和日期。技能不代投，也不自动联系招聘方。

## 试用与贡献

最有帮助的反馈是**哪一句判断错了，或你在哪一步停下了**。[提交脱敏反馈](https://github.com/dominciyue/resume_skill/issues/new/choose) · [试用任务与记录方式](docs/pilot.md) · [验收场景](tests/acceptance.md)

开发者可用 Python 3.9+、Git 和 Node.js 20+ 在仓库根目录运行以下命令。

```sh
python -m unittest discover -s tests -v
node --test tests/coach.test.cjs
python tools/build_release.py
```

`dist/` 中会生成 Skill ZIP、独立 HTML 和 `SHA256SUMS.txt`。本机有 Playwright 和 Chrome 时可再运行 `node tests/lab.smoke.cjs`，在断网环境模拟桌面和手机宽度的操作。

[MIT 许可](LICENSE)
