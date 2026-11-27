# 项目知识库维护与跨聊天同步规范

## 1. 唯一知识库

GitHub 仓库 szj666i/OZON-AI-VISUAL-STUDIO 是 Ozon 智图工坊的项目知识库、文档基线和跨聊天交接中心。

各聊天是讨论入口，不是独立的项目事实来源。不同聊天要继续项目，必须连接同一仓库并读取最新文件。

## 2. 内容与维护位置

| 内容 | 管理方式 | 主要文件 |
|---|---|---|
| 产品需求变化 | 更新 PRD | docs/product/requirements.md、相关功能 PRD |
| 技术方案变化 | 更新 architecture | docs/architecture/ |
| 数据库变化 | 更新数据库设计 | docs/architecture/database-design.md |
| 新功能开发 | 更新 task-list | docs/development/task-list.md |
| 已确认决策 | 更新 decision-log | docs/decisions/decision-log.md |
| 每次项目讨论 | 更新 chat-history | chat-history/YYYY-MM-DD-*.md |
| 项目当前状态/跨聊天交接 | 更新主上下文 | PROJECT_CONTEXT.md |
| AI/开发助手工作规则 | 更新协作规则 | AGENTS.md |
| 代码开发 | Git commit | 对应源代码目录 |
| 阶段性功能交付 | Git 分支 + Pull Request | GitHub Pull Requests |

## 3. 每次讨论后的同步流程

1. 识别本次讨论是否产生需求、决策、技术方案、风险、任务或进度变化。
2. 将用户明确表达与 AI 建议分开记录。
3. 保存可访问的用户原文或准确纪要；不能访问的原文标记缺失。
4. 更新相关 PRD、架构、数据库设计、任务清单和决策日志。
5. 更新 PROJECT_CONTEXT.md，确保新聊天能快速获取最新状态。
6. 更新聊天归档索引。
7. 提交 Git commit。
8. 向用户说明提交 SHA、变更文件和仍未同步的内容。

一个变化可能同时影响多个文件，不能只更新聊天纪要而不更新正式需求文档。

## 4. 聊天记录归档原则

- 每个讨论日期建立独立归档文件，避免覆盖旧讨论。
- 优先保存用户原始消息；重要助手结论也可归档。
- 用户上传的图片、文档、API 资料应记录文件名称、用途和仓库位置。
- 选择题只保留字母而看不到选项文字时，记录字母并标记待确认。
- 不得把整理纪要伪称为逐字原始记录。
- 如果历史聊天只部分可见，明确写出可见范围和缺失区段。
- 用户提供完整聊天导出后，追加原始归档文件或按日期拆分归档，并保留来源说明。

## 5. 新聊天接入步骤

新聊天开始项目工作时，用户可发送：

~~~text
请连接 GitHub 仓库 szj666i/OZON-AI-VISUAL-STUDIO。
先读取根目录 PROJECT_CONTEXT.md、AGENTS.md、README.md，
再读取 docs/decisions/decision-log.md、docs/development/task-list.md、
docs/development/roadmap.md 和 chat-history/README.md。
根据本次任务继续读取相关 PRD、架构、数据库及 API 文档。
先核对 main 最新提交和文件现状，再继续项目。
所有新确认的需求、决策、技术方案和任务变化都同步回 GitHub，
更新相关文档、聊天记录和 PROJECT_CONTEXT.md，并提交 commit。
不要要求我重复仓库中已有的信息。
~~~

## 6. 同步能力边界

- 助手只有在当前会话连接了该 GitHub 仓库且拥有相应权限时，才能直接读取或提交。
- GitHub 不会自动把一个 ChatGPT 聊天的上下文注入另一个聊天。
- 助手不能保证在未触发会话时后台自动监控并同步其他聊天。
- 因此正确流程是：新聊天先读仓库；讨论有实质变化后，在该聊天中执行 GitHub 同步。
- 如果同步失败，必须明确告知，不能虚报成功。

## 7. 当前聊天归档的完整性

当前上下文含有平台标记的多个“Skipped messages”区段，原文无法访问。本次归档保存所有当前可见的用户消息、可见决定和可验证资料，并保留缺失标记。未获取完整 ChatGPT 导出前，不声称恢复了完整逐字记录。
