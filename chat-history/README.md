# 聊天记录归档

本目录用于保存 Ozon 智图工坊的项目讨论、用户需求原文、决策脉络和方案演进。

## 归档文件

- 2026-11-27-project-discussion.md：根据当前会话可见内容和已归档 API 资料整理的综合纪要。
- 2026-11-27-visible-transcript.md：当前上下文中可见的用户原始消息整理，尽量保留原话、顺序和上传资料说明，并标记不可见的历史区段。

## 完整性声明

- 当前 ChatGPT 上下文有若干历史区段仅显示为“Skipped messages”，无法读取其原始文字。
- 因此，本目录当前不是平台导出的完整逐字聊天记录；不可见消息不会被推测、伪造或补写。
- 当前文件保存了可访问的用户消息、明确决策、可见助手结论和项目资料索引。
- 如用户后续提供 ChatGPT 完整数据导出或原聊天记录文件，应按日期归档原文，并将本声明更新为准确的覆盖范围。

## 当前阶段约束\n\n用户已明确：当前聊天阶段先完整确定全套方案；后续再使用 Agent 编写代码。未经用户明确确认方案并明确授权进入代码开发，不得创建工程、编写/修改应用代码或擅自启动 Agent。该规则必须同步到 AGENTS.md、PROJECT_CONTEXT.md、decision-log、roadmap 和 task-list。\n\n## 当前阶段授权（2026-11-27）

用户明确要求由当前 ChatGPT 代替外部 Agent 完成全部方案（Plan-only），不写业务代码。方案分支：`docs/assistant-plan-completion`。外部 Agent 暂不指派；代码开发仍需用户另行明确授权。

## 后续归档规则

1. 每次有实质项目讨论后，追加当天的聊天记录，不覆盖旧记录。
2. 优先保存用户原始消息；关键助手结论和执行结果也应记录。
3. 需求、架构、数据库、决策和任务变化必须同步到正式文档，不得只写聊天纪要。
4. 每次同步后更新 PROJECT_CONTEXT.md 和相关索引，并提交 Git。
5. 维护细则见 docs/knowledge-base-maintenance.md。


首版方案交付文档见 `docs/agent-handoff/plan-review-report.md`，开放问题见 `docs/development/open-questions.md`。


- [2026-11-29 三份接口资料学习与路线更新](2026-11-29-project-discussion.md)\n- [2026-11-30 AI 图像工作台范围收敛](2026-11-30-ai-image-workbench-scope.md)

- [2026-12-02 桌面 Agent 开发移交](2026-12-02-desktop-agent-handoff.md)
