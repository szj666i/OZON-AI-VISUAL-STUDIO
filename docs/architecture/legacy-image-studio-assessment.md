# 现有独立生图 PHP 原型评估

## 1. 输入资料

用户上传文件：`taiji-image-studio-php.zip`。

## 2. 项目结构

- app.php：应用、SQLite 数据库、认证、太极 API 调用、任务处理。
- public/index.php：登录、API 设置、图片生成页面及任务操作。
- public/file.php：文件访问/下载。
- public/assets/app.css、app.js：前端样式和交互。
- bin/worker.php：CLI 队列 Worker。
- bin/generate-key.php：生成应用加密密钥。
- storage/：SQLite、上传参考图和生成结果存储位置。
- .env.example：环境变量模板。
- README.md：安装、API 和部署说明。

## 3. 已有能力

PHP 8.1+、PDO SQLite、管理员首次初始化和登录、太极 API Key 设置与加密保存、文生图任务、参考图上传/编辑请求、单次 1–20 张批量生成、SQLite 任务队列和 CLI Worker、生成历史、预览、下载和 ZIP 导出、图片 MIME 类型/大小校验和远程图片下载安全检查。

## 4. 本次静态检查

已对压缩包内所有 PHP 文件执行 `php -l`：
- app.php：通过。
- public/index.php：通过。
- public/file.php：通过。
- bin/generate-key.php：通过。
- bin/worker.php：通过。

检查未发现明显硬编码 API Key。此结果仅代表 PHP 语法检查通过，不代表完成安全审计、API 联调或生产部署验收。

## 5. 集成建议

不建议把原型直接视为最终 Ozon 系统。建议保留图像 API、任务队列、文件管理和历史记录的可复用逻辑，逐步拆分为 ImageProvider/TaijiClient、PromptBuilder、ImageGenerationService、GenerationQueue/Worker、ImageStorage 和 GenerationHistory，再与 Ozon 商品服务、商品同步服务、审核流程和图片回传服务连接。

## 6. 风险与待办

- `/images/edits` 和多图 multipart 约定尚未由太极 API 文档/实测确认。
- 生产部署需检查反向代理可信头、会话安全、登录限速、备份恢复、Worker 并发和日志脱敏。
- 原型 SQLite 结构是否适合多店铺及并发场景需要重新评估。
- 原型源代码包目前保留在本次聊天上传文件中；本次 GitHub 文档提交记录了评估结果，但没有将 ZIP 二进制或 PHP 源码文件复制进仓库。后续应通过本地 Git 或专门的文件导入流程将源代码纳入版本管理。
