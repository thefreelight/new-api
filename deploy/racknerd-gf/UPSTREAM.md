# NavtoAI 上游同步

本次基线为 GitHub dev 的 fb4a57640。原导入点 4fbb4e929 与上游 bee339d27 的根目录树相同。此次引入 QuantumNous/new-api 的 bd900c868，保留双亲，后续可按 Git 共同祖先合并。

- navtoai-web 是产品前端，保留原有首页、控制台、文档、登录、注册、多语言和品牌资源。未找到为该独立网关登记的 Jiffoo Web Foundation，暂以目录隔离。此次没有新增需要回流的通用组件。
- web 保留上游前端源码。产品构建从仓库根目录运行 `make build-web`，将 NavtoAI 资源输出至 Go 嵌入的 web/dist。单独在 web 中运行上游构建会覆盖此目录。
- 使用根 Dockerfile 构建完整镜像。使用 Dockerfile.prebuilt-web 时，先构建产品前端并检查 web/dist/index.html 的标题和品牌图标。
- 上线前在隔离环境检查旧版控制台与新版 API 的登录、令牌、充值、管理权限及邮件注册兼容性，核对数据库迁移和恢复方案。不要直接用生产库启动测试实例。
