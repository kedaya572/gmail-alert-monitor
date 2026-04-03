# gmail-alert-monitor

一个面向 **OpenClaw + Telegram 预警场景** 的 Gmail 告警监控 Skill。

## 中文交付说明

这是一个可以直接用于 **Gmail 告警检测 + Telegram 自动推送** 的 Skill。

### 使用前你必须先做的事情

1. 复制配置模板：
   ```bash
   cp templates/.env.example .env
   cp templates/rules.example.json rules.json
   ```
2. 把 `.env` 中的以下字段替换成你自己的：
   - `GMAIL_CLIENT_ID`
   - `GMAIL_CLIENT_SECRET`
   - `GMAIL_REFRESH_TOKEN`
   - `ALERT_NOTIFY_TO`
3. 根据你的实际告警邮件，修改 `rules.json`
4. 执行：
   ```bash
   npm install
   npm run auth:test
   ```

### 推荐的生产入口

生产环境推荐直接使用：

```bash
npm run openclaw:send:json
```

这个命令会自动完成：
- Gmail 检测
- 阈值判断
- 去重
- 调用 OpenClaw 发送 Telegram

### OpenClaw / Telegram 相关脚本说明

- `npm run openclaw:check:json`：检测层，用于调试 Gmail 规则匹配
- `npm run openclaw:dispatch:json`：调度契约层，用于输出 `shouldNotify`
- `npm run openclaw:send:json`：生产发送层，用于自动发送 Telegram

### 自动运行

如果你要在 macOS 上自动运行，推荐使用 launchd：

- 部署说明：`docs/deploy-macos-launchd.md`
- 模板文件：`templates/gmail-alert-monitor.launchd.plist`

### 安全提醒

- 不要把真实 `.env` 提交到 Git
- 不要把真实 Gmail 凭据分享给别人
- 如果你曾经公开暴露过 refresh token / client secret，请重新生成并替换

它的核心作用是：

- 通过 Gmail API 检测指定告警邮件
- 根据规则匹配余额不足类通知
- 从邮件中提取金额
- 输出结构化 JSON
- 生成适合 Telegram 的中文预警文案
- 提供适合 OpenClaw 调度的单入口执行脚本
- 提供适合 OpenClaw 调度消费的 JSON 输出契约
- 作为 OpenClaw 自动化链路中的检测与预警基础模块

---

## 当前能力

已支持：

- Gmail API OAuth 2.0 认证
- 按规则搜索告警邮件
- 发件人 / 主题 / 正文关键词匹配
- 邮件金额提取
- JSON 输出
- 中文预警文案生成
- 搜索调试工具（debug-search）
- OpenClaw 单入口执行
- OpenClaw JSON 契约输出（供调度层消费）
- 基于 `messageId` 的去重

当前版本暂未直接内置：

- Telegram 发送逻辑（由 OpenClaw 侧负责）
- OpenClaw cron 配置自动写入
- 多账号支持
- 去重自动清理

---

## 目录结构

```text
gmail-alert-monitor/
├── SKILL.md
├── README.md
├── package.json
├── package-lock.json
├── .gitignore
├── scripts/
│   ├── auth-test.js
│   ├── check-alert.js
│   ├── debug-search.js
│   ├── parse-balance.js
│   ├── utils.js
│   ├── build-alert-message.js
│   └── run-openclaw-check.js
├── templates/
│   ├── .env.example
│   ├── rules.example.json
│   └── notified.example.json
├── state/
│   └── .gitkeep
└── docs/
    ├── install.md
    ├── oauth-setup.md
    ├── usage.md
    ├── rules.md
    ├── troubleshooting.md
    └── openclaw-integration.md
```

---

## 交付说明

这是一个面向 **OpenClaw + Telegram** 的 Gmail 告警监控 Skill。

当前版本已经支持：

- Gmail 邮件检测
- 规则匹配
- 余额提取
- 阈值判断
- 去重
- OpenClaw 集成
- Telegram 自动发送
- macOS launchd 定时运行

### 使用前必须替换成你自己的配置

以下内容必须替换成你自己的值：

- `GMAIL_CLIENT_ID`
- `GMAIL_CLIENT_SECRET`
- `GMAIL_REFRESH_TOKEN`
- `ALERT_NOTIFY_TO`

不要把真实 `.env`、日志文件、状态文件提交到 Git。

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 复制配置模板

```bash
cp templates/.env.example .env
cp templates/rules.example.json rules.json
```

然后编辑 `.env`，把示例值替换成你自己的 Gmail OAuth 凭据和 Telegram chat id。

### 3. 配置 Gmail OAuth

按 `docs/oauth-setup.md` 获取：

- `GMAIL_CLIENT_ID`
- `GMAIL_CLIENT_SECRET`
- `GMAIL_REFRESH_TOKEN`

### 4. 测试认证

```bash
npm run auth:test
```

### 5. 执行 OpenClaw 单入口检测

文本模式：

```bash
npm run openclaw:check
```

如果没有新预警，输出：

```text
NO_ALERT
```

如果有新的余额预警，输出中文消息，可直接交给 OpenClaw 作为 Telegram 通知内容。

JSON 模式（推荐给 OpenClaw 调度层使用）：

```bash
npm run openclaw:check:json
```

输出示例：

```json
{
  "ok": true,
  "hasAlert": true,
  "channel": "telegram",
  "target": "7600789277",
  "dedupeKeys": ["gmail:message:18f3abc123"],
  "message": "【Gmail 余额预警】\n规则：gptproto-low-balance\n...",
  "notify": {
    "enabled": true,
    "channel": "telegram",
    "to": "7600789277",
    "message": "【Gmail 余额预警】\n规则：gptproto-low-balance\n..."
  },
  "alerts": []
}
```

---

## 调试邮件搜索

如果需要先确认真实邮箱中的发件人和主题格式，可以执行：

```bash
npm run debug:search -- --from notifications@email.gptproto.com
```

也可以叠加参数：

```bash
npm run debug:search -- --from notifications@email.gptproto.com --subject balance --days 90 --max 20
```

---

### OpenClaw 调度包装入口

如果你希望给 OpenClaw 的 cron / workflow 一个更直接可消费的入口，可以执行：

```bash
npm run openclaw:dispatch:json
```

输出示例：

```json
{
  "ok": true,
  "shouldNotify": true,
  "channel": "telegram",
  "target": "7600789277",
  "message": "【Gmail 余额预警】\n规则：gptproto-low-balance\n...",
  "dedupeKeys": ["gmail:message:18f3abc123"]
}
```

这个入口不会直接发送 Telegram，而是把结果整理成更适合由 OpenClaw 调度层消费的结构。

### 生产环境推荐入口

如果你要真正用于生产自动通知，推荐直接使用：

```bash
npm run openclaw:send:json
```

这是当前项目的推荐生产入口，会完成：

- Gmail 检测
- 去重
- 判断是否需要通知
- 自动通过 OpenClaw 发送 Telegram

### OpenClaw 本地发送闭环测试

如果你想直接在本机完成“检测 + 发送 Telegram”的闭环测试，可以执行：

```bash
npm run openclaw:send:json
```

这个脚本会先调用 dispatch 结果；当 `shouldNotify=true` 时，再调用：

```bash
openclaw message send --channel telegram --target <target> --message <message>
```

如果当前没有新的告警，它会返回 `sent: false`。

## 自动运行部署

macOS 推荐使用 launchd 部署，详见：

- `docs/deploy-macos-launchd.md`
- `templates/gmail-alert-monitor.launchd.plist`

## OpenClaw 集成边界

推荐边界如下：

- Skill 负责：Gmail 检测、规则匹配、金额提取、去重、生成消息、输出 JSON 契约
- OpenClaw 负责：定时调度、读取 JSON、选择消息渠道、真正发送 Telegram 消息、失败重试和路由

**不建议**在当前版本中由 Skill 直接调用 Telegram Bot API 或直接耦合 OpenClaw 发信命令。

## 文档说明

- `docs/install.md`：安装说明
- `docs/oauth-setup.md`：Google Cloud / Gmail OAuth 配置
- `docs/usage.md`：脚本使用说明
- `docs/rules.md`：规则文件说明
- `docs/troubleshooting.md`：常见问题排查
- `docs/openclaw-integration.md`：OpenClaw 集成说明
