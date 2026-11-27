# 项目文档目录

## 项目知识库
- [项目主上下文](../PROJECT_CONTEXT.md)
- [AI/开发助手规则](../AGENTS.md)
- [知识库维护与跨聊天同步规范](knowledge-base-maintenance.md)

## 产品需求
- [项目概述](product/project-overview.md)
- [产品需求说明（PRD）](product/requirements.md)
- [商品管理页面需求](product/product-management.md)
- [图像工作台功能需求](product/image-workbench.md)

## 技术方案
- [总体技术架构](architecture/technical-architecture.md)
- [数据库设计草案](architecture/database-design.md)
- [Ozon API 集成方案](architecture/ozon-api-integration.md)
- [图像工作台与 API 集成方案](architecture/image-generation-integration.md)
- [图像工作台参考功能拆解](architecture/image-workbench-reference.md)

## 开发管理
- [开发路线图](development/roadmap.md)
- [开发任务清单](development/task-list.md)
- [决策记录](decisions/decision-log.md)

## 聊天归档
- [聊天记录归档说明](../chat-history/README.md)
- [2026-11-27 项目讨论纪要](../chat-history/2026-11-27-project-discussion.md)
- [2026-11-27 当前上下文可见原文](../chat-history/2026-11-27-visible-transcript.md)

## 参考资料
- [参考资料索引](reference/README.md)
- [Ozon Seller API 接口总目录](reference/Ozon_Seller_API_接口总目录_2026-11-15.md)
- [Ozon 价格管理 API 说明](reference/Ozon_价格管理_API说明.md)
- [Ozon 后台界面参考摘要](reference/ui-reference.md)

## 维护规则
1. 需求变化先更新 PRD，再更新架构、数据模型和任务清单。
2. API 以官方当前文档和真实店铺测试结果为准；用户整理的接口索引作为查找入口。
3. 对尚未确认的 API 字段、审核流程和技术选型明确标注“待验证/待确认”。
4. 重要决策同步写入决策记录和聊天纪要。
5. 每次实质项目讨论后更新 PROJECT_CONTEXT.md，确保新聊天可接续。
