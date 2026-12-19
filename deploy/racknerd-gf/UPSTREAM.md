# NavtoAI 上游同步

本次基线为 GitHub dev 的 fb4a57640。原导入点 4fbb4e929 与上游 bee339d27 的根目录树相同。此次引入 QuantumNous/new-api 的 bd900c868，保留双亲，后续可按 Git 共同祖先合并。

- navtoai-web 是产品前端，保留原有首页、控制台、文档、登录、注册、多语言和品牌资源。未找到为该独立网关登记的 Jiffoo Web Foundation，暂以目录隔离。此次没有新增需要回流的通用组件。
- web 保留上游前端源码。产品构建从仓库根目录运行 `make build-web`，将 NavtoAI 资源输出至 Go 嵌入的 web/dist。单独在 web 中运行上游构建会覆盖此目录。
- 使用根 Dockerfile 构建完整镜像。使用 Dockerfile.prebuilt-web 时，先构建产品前端并检查 web/dist/index.html 的标题和品牌图标。
- 上线前在隔离环境检查旧版控制台与新版 API 的登录、令牌、充值、管理权限及邮件注册兼容性，核对数据库迁移和恢复方案。不要直接用生产库启动测试实例。

## v0.0.2 发布检查

应用提交 179c1c87a，保留旧版 Redis DB 0，新版使用空闲 DB 1。构建完成后以旧版运行时镜像为基础替换静态 Linux amd64 二进制，保留原服务的会话密钥和 SMTP 登录。启用 HTTPS Cookie、可信来源与 SMTP 587 STARTTLS。原库保留为 newapi_pre_002，升级副本在首次启动前将 system_task_setting.retention_days 设为 365，避免默认 30 天任务清理删除 168 条记录。恢复原库前先停写并检查切换后新增的数据。

- 数据库验证使用 SQLite 3.50.4、MySQL 5.7.24、PostgreSQL 16.14。临时测试入口调用 model.InitDB 和 model.InitLogDB。执行 `python3 -u verify.py sqlite postgres mysql`，另用 `python3 -u verify.py mysql` 复核 1062 重复值错误。每种数据库覆盖全新、fb4a57640 升级、rc.53 等价数据库代码，主库和独立日志库各核对两次启动，9 项通过。生产副本两次启动均为 38 表、191 索引，结构摘要一致。
- 在 relaykit、tokenkit、pluginkit 各执行 `GOWORK=off go build ./...`。构建参数为 `GOWORK=off CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -p 4 -ldflags "-s -w -X github.com/QuantumNous/new-api/common.Version=v0.0.2" -o new-api .`。
- 按 OWASP ASVS 5.0.0 V3.3、V3.5、V7.4 及 Authentication、Session Management、CSRF、MFA 指南核对部署配置。执行 `GOWORK=off go test -p 2 ./middleware ./controller ./service -run 'Test(SessionCookie|AuthLogout|LoginSessionCreateRefreshAndRevoke|RegistrationEmailRequiresSuccessfulLookupAndSingleUseCode|SecurityLoginCodeCompletesOnce|SecurityLoginRejectsChangedOrExpiredAuthorization)' -count=1`。覆盖来源检查、会话续期与注销、验证码一次性使用及过期挑战。未做完整 ASVS 认证。旧控制台的敏感操作二次验证及个人访问令牌入口仍需适配。
