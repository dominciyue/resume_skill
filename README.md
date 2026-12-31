# offer-helper · 上岸 Offer 助手

把做过的项目写进简历，再练到能讲清楚。适合准备实习、校招和转岗的中文求职者。

**[下载 Skill 安装包](https://github.com/dominciyue/resume_skill/releases/latest/download/offer-helper.zip)**　·　[看 68 秒演示](https://github.com/dominciyue/resume_skill/releases/download/v1.1.0/offer-helper-demo.mp4)　·　[看一页简历](examples/resume.pdf)　·　[看完整对话示例](examples/demo.md)

不必先整理整份简历。装好后，先贴一句你最怕被面试官追问的话。下面这位同学做过 JMeter 测试，笔记里没写系统上线，也没说有真实用户。

[![体检示例。原文“支撑 200 人同时在线选课”缺乏依据，改为“用 JMeter 模拟 200 并发选课场景”。](examples/checkup.png)](examples/demo.md)

*图中为测试材料。可对照[原始笔记](tests/fixtures/profile-cs-newgrad.md)查看判断依据。*

## 直接试一句

```text
帮我做简历体检。我写的是「主导教务系统上线，支撑 200 人同时在线选课」。
实际是三人课程项目，我负责选课后端，用 JMeter 模拟了 200 并发。
请给我一个有依据的版本，再问我一道面试题。先不保存。
```

| 你现在想做什么 | 可以这样说 | 你会得到什么 |
| --- | --- | --- |
| 检查一句话 | 这句写得夸张吗？ | 风险、依据、保守改写和可能的追问 |
| 从项目提取经历 | 这是 GitHub 仓库和我提交的 PR，哪些能写？ | 项目概览、改动位置、分工待核实项和面试题。[看实测](examples/github-intake-example.md) |
| 复用旧材料 | 帮我把旧简历、仓库和项目报告合成经历库 | 按来源整理的个人材料，后续可增量更新 |
| 投一个岗位 | 这是 JD，帮我生成一页后端简历 | A4 简历、匹配依据、硬门槛和补齐建议。[看匹配报告](examples/demo.md) |
| 练面试 | 只练订单缓存，一次问一题 | 沿实际经历追问，结束后指出哪里解释不清。也能练自我介绍、行为面和反问 |
| 接着上次练 | 这是上次摘要，换个情境再考我 | 对比同一考点的独立回答和提示依赖，给出下一次练习目标 |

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

- 本项目按 MIT 许可提供，不需要单独注册账号。所用 AI 工具可能有订阅、调用费用和权限限制。体检、改写和面试无需 Python。核对本地 Git 历史时可选用 [只读脚本](offer-helper/skills/offer-helper/scripts/git_evidence.py)，需要 Python 3.9+ 和 Git，缺少它仍可用提交或 PR 片段。
- **先脱敏再使用。** 文件存到本地时，输入和工具读取的内容仍可能由所选模型服务处理。请隐去电话、住址和公司内部信息，不发送密码、令牌、未获准分享的代码或他人简历。检索 GitHub 时会访问对应服务。
- 体检默认只在对话里展示。使用私有持久目录时，经历库在 `~/offer-helper-data/profile.md`，简历在同一目录。选择保存的复练摘要在 `interviews/` 下，每轮一份。可自行备份、修改或删除对应文件。聊天记录和云端数据需按所用服务单独管理。
- 没有持久目录时，复制 Markdown 摘要留存，下次粘贴即可继续。无法直接生成 PDF 时拿到 HTML 后按[导出指南](offer-helper/skills/offer-helper/references/export-guide.md)打印。
- 模型可能误判经历或归属，投递前请核实本人分工、数字和日期。技能不代投，也不自动联系招聘方。

## 试用与贡献

最有帮助的反馈是**哪一句判断错了，或你在哪一步停下了**。[提交脱敏反馈](https://github.com/dominciyue/resume_skill/issues/new/choose) · [试用任务与记录方式](docs/pilot.md) · [验收场景](tests/acceptance.md)

开发者可用 Python 3.9+ 和 Git 在仓库根目录运行以下命令。安装包只含技能、模板、可选脚本和许可文件。

```sh
python -m unittest discover -s tests -v
python tools/build_release.py
```

下一轮优先验证贡献归属、不同岗位的改写质量和复练体验。欢迎提交匿名测试样例和可复现的问题。

[MIT 许可](LICENSE)
