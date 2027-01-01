# offer-helper · 上岸 Offer 助手

给**有项目经历、正在找实习或校招工作的计算机专业学生**。从一笔提交、一页实验报告或一句简历出发，找出你实际做过的工作，写清证据，再练面试官最可能追问的部分。

**[直接试用，无需安装](https://dominciyue.github.io/resume_skill/)**　·　[下载离线练习室](https://github.com/dominciyue/resume_skill/releases/latest/download/offer-helper-lab.html)　·　[下载 Skill](https://github.com/dominciyue/resume_skill/releases/latest/download/offer-helper.zip)　·　[反馈一个卡点](https://github.com/dominciyue/resume_skill/issues/5)

## 先试一句

> “主导教务系统上线，支撑 200 人同时在线选课。”

三个人的课程设计，能确认的是自己开发了选课后端，做过 JMeter 模拟测试。这时可以写「在三人课程项目中开发选课模块后端，用 JMeter 模拟 200 并发选课」。下一步就练「两个人同时选最后一个名额，失败的一方如何知道结果？」

**给自己 3 分钟**，选一个虚构项目，检查改写，再点「试答一题」。[后端选课](https://dominciyue.github.io/resume_skill/#backend) · [前端看板](https://dominciyue.github.io/resume_skill/#frontend) · [AI 文档检索](https://dominciyue.github.io/resume_skill/#ai)

练习室用浏览器本地规则和自评，无需账号。网页版从 GitHub Pages 加载，输入内容在本页处理。想全程断网，可下载 `offer-helper-lab.html` 用浏览器打开。点「新建项目」再换成自己的脱敏材料。[看学生项目示例](examples/campus.md) · [看一页简历](examples/resume.pdf)

**投不同岗位时**，把脱敏 JD 粘到「简历体检」。例如岗位要求 MySQL 和 Redis，材料只确认了 MySQL，练习室会把对应的个人工作排在前面，标出 Redis 缺口。点证据旁的练习按钮，就能从那项工作开始面试。

[![选课示例把 JMeter 模拟与在线人数分开，标出没有依据的 80% 和缺少的 Redis 经历。](examples/lab.png)](https://dominciyue.github.io/resume_skill/#backend)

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

1. **项目证据**。导入 Git 报告，点选实现或测试位置，先记为「待核实」。确认个人分工后再改类型并勾选核对。写了测试、执行过测试、这次执行通过分别需要依据。修改事实或出处后要重新确认。
2. **简历体检**。每次贴一个项目。练习室会标出原句和部分常见等义写法，改写稿保留证据原文。把同条件前后值填在口径栏。例如 80% 到 90% 相差 10 个百分点，相对提升 12.5%。可复算部分时间、速率、百分率和倍数。缺少可比数据时，先写清做过的工作。
3. **岗位核对**。选填 JD，建议每项一行，最多 6000 字。资格、职责与技能、加分项分别显示。展开待核对原句可以找回遗漏的技术和限制条件。只按常见技术词提供线索，分工、熟练度和资格仍需本人核实。已有练习记录时修改 JD 会切换版本。
4. **控制篇幅**。选 60、105 或 150 字，包含标点、空格和换行。按当前顺序尝试放入每条完整事实，保留「模拟」「仅参与讨论」等限定。放不下的可以展开查看，适当精简后再试。
5. **面试复练**。从证据或风险点进入 17 个考点、51 个情境。写下首答后点「根据回答追问」，补答后按首答自评。打开「查看复盘卡」能单独保存本题、两次回答和复核方法。卡住时立即换题，独立答出后隔天再练。隔天复测前看同考点的旧卡会记为借助提示。岗位、阶段和简历版本分别统计。关闭前用「导出进度」保留记录，下次导入继续。

例如，回答「召回变好，所以最终答案一定更准」时，练习室会追问最终任务的验证结果。离线规则只负责选题和记录，无法判断技术答案是否正确。想结合代码深入追问，可交给 Skill。[查看 v1.4 的盲测结果、失败案例与限制](docs/validation-v1.4.md)。

### 可选 · 从 Git 报告开始

在解压后包含 `SKILL.md` 的目录中执行。按需选一条，替换路径、身份和项目代号。把输出放在自己的私有目录，用练习室「项目证据 → 读取 Git 报告」导入。

```sh
python scripts/git_evidence.py "/path/to/repo" --author "Git 显示名" --project "选课系统" --focus "并发选课" > project.json
python scripts/git_evidence.py https://github.com/owner/repo/pull/18 --login username --project "选课系统" --path src/CourseService.java > project.json
```

`--focus` 在指定版本的文件树中按技术词查找实现和测试，`--path` 可点名仓库内的源文件。最多读取 5 个实现和 3 个测试。关键词在本机匹配，访问 GitHub 时只用选中对象的 ID 读取内容。行号供回查，不能证明实现有效或归属本人。省略这两个选项仍只给目录概况和提交样本。

本地用 `--ref feature/enroll --base main` 只看分支独有历史。快照仍覆盖所选版本，PR 快照同样可能包含继承的代码。公开仓库或 PR 默认匿名读取 GitHub，限流时可改用本地副本，或自行加 `--gh` 使用已登录的 GitHub CLI。省略身份只看项目。报告不输出代码正文或作者邮箱。详见[核对范围](offer-helper/skills/offer-helper/experience/github.md)。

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
- **练习室不自动保存或上传材料**。导出的体检报告及进度文件是明文，包含简历原句、事实和选填的 JD，进度另含答题摘要。复盘卡包含本人填入的回答要点和自评，请私密保管。只保存选用的 Git 来源，不保存整份 Git 报告。换版保留旧版答题摘要，需要保留旧版原文或 JD 时请先单独导出。
- **先脱敏再使用。** 文件存到本地时，输入和工具读取的内容仍可能由所选模型服务处理。请隐去电话、住址和公司内部信息，不发送密码、令牌、未获准分享的代码或他人简历。检索 GitHub 时会访问对应服务。
- 体检默认只在对话里展示。使用私有持久目录时，经历库在 `~/offer-helper-data/profile.md`，简历在同一目录。选择保存的复练摘要在 `interviews/` 下，每轮一份。可自行备份、修改或删除对应文件。聊天记录和云端数据需按所用服务单独管理。
- 没有持久目录时，复制 Markdown 摘要留存，下次粘贴即可继续。无法直接生成 PDF 时拿到 HTML 后按[导出指南](offer-helper/skills/offer-helper/references/export-guide.md)打印。
- 模型可能误判经历或归属，投递前请核实本人分工、数字和日期。技能不代投，也不自动联系招聘方。

## 试用与贡献

正在邀请准备实习或校招的同学试用。只用示例也可以。**哪一句判断错了，或你在哪一步停下了？** [留一句反馈](https://github.com/dominciyue/resume_skill/issues/5) · [报告问题](https://github.com/dominciyue/resume_skill/issues/new/choose) · [试用任务](docs/pilot.md) · [验收场景](tests/acceptance.md)

GitHub 留言公开，请勿贴简历、仓库资料、作答原文或进度文件。

开发者可用 Python 3.9+、Git 和 Node.js 20+ 在仓库根目录运行以下命令。

```sh
python -m unittest discover -s tests -v
node --test tests/coach.test.cjs tests/claims.test.cjs tests/job.test.cjs tests/practice.test.cjs
python tools/build_release.py
```

`dist/` 中会生成 Skill ZIP、独立 HTML 和 `SHA256SUMS.txt`。本机有 Playwright 和 Chrome 时可再运行 `node tests/lab.smoke.cjs`，在断网环境模拟桌面和手机宽度的操作。

[MIT 许可](LICENSE)
