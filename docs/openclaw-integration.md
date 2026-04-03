# OpenClaw 集成手册

本文档说明如何把 `gmail-alert-monitor` 接入 OpenClaw，并最终通过 Telegram Bot 实现余额预警通知。

---

## 一、最终目标

希望达到的链路是：

```text
OpenClaw 定时触发
→ 执行 Gmail 检测
→ 命中余额不足邮件
→ 生成中文预警文案
→ 通过 OpenClaw 的 Telegram Bot 发给目标聊天
```

---

## 二、当前 Skill 能力

当前 Skill 已提供以下能力：

### 1. Gmail 检测层
- `scripts/check-alert.js`
- 负责 Gmail API 访问、规则匹配、金额提取、JSON 输出

### 2. 调试层
- `scripts/debug-search.js`
- 负责确认真实邮箱中的发件人、主题、邮件时间等信息

### 3. 中文告警文案层
- `scripts/build-alert-message.js`
- 负责把检测结果转换成适合 Telegram 使用的中文文案

### 4. OpenClaw 调度契约层
- `scripts/run-openclaw-check.js`
- 负责执行检测、去重，并输出文本或 JSON 契约给 OpenClaw 调度层消费

---

## 三、推荐集成方式

当前项目建议按以下三层理解：

### 1. 检测层

```bash
npm run openclaw:check:json
```

用于：
- Gmail 检测
- 规则匹配
- 金额提取
- 去重结果输出

### 2. 调度契约层

```bash
npm run openclaw:dispatch:json
```

用于：
- 产出 `shouldNotify`
- 输出 `target`
- 输出可由 OpenClaw 消费的消息结构

### 3. 生产发送层（推荐）

```bash
npm run openclaw:send:json
```

用于：
- 调用 dispatch
- 判断是否需要发送
- 自动调用 `openclaw message send`
- 自动把告警发到 Telegram

生产环境推荐直接使用第三层。

### Step 1：定时执行调度包装脚本

推荐由 OpenClaw 的 cron 或 workflow 定时执行：

```bash
npm run openclaw:dispatch:json
```

这个脚本会先调用：

```bash
npm run openclaw:check:json
```

然后把结果整理成更适合 OpenClaw 调度层消费的格式。

### Step 2：由 OpenClaw 消费 dispatch JSON 输出

OpenClaw 读取 `openclaw-dispatch.js --json` 的结果，重点关注：

- `ok`
- `shouldNotify`
- `message`
- `channel`
- `target`
- `dedupeKeys`

示例：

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

### Step 3：由 OpenClaw 负责发 Telegram

推荐由 OpenClaw 主流程在 `shouldNotify=true` 时，把 `message` 字段内容，通过现有 Telegram Bot 路由发送到 `target`。

如果你希望先在本地完成闭环验证，可以直接运行：

```bash
npm run openclaw:send:json
```

这个脚本会：

1. 调用 `openclaw:dispatch:json`
2. 判断是否需要通知
3. 在需要时执行：
   - `openclaw message send --channel telegram --target <target> --message <message>`

说明：
当前不建议由 Node 脚本直接调用 Telegram Bot API，也不建议脚本反调 OpenClaw CLI 发送消息。
最稳的方式是：

- Skill 负责检测和生成文案
- OpenClaw 负责调度和消息发送

---

## 四、为什么采用这种集成方式

原因有三点：

### 1. 更符合 OpenClaw 体系
你的消息出口本来就是 OpenClaw 的 Telegram Bot。

### 2. 避免权限和 pairing 问题
我们已经验证过，脚本直接调用 `openclaw system event` 在当前环境下会遇到 `pairing required`。

### 3. Skill 职责更清晰
- Skill：检测 + 去重 + 文案 + JSON 契约输出
- OpenClaw：调度 + 通知 + 路由

---

## 五、Telegram 通知建议文案

生成后的中文消息建议类似：

```text
【Gmail 余额预警】
规则：gptproto-low-balance
发件人：notifications@email.gptproto.com
主题：Your account balance has dropped to $15
余额：15 USD
阈值：20
时间：2026/3/31 10:27:00
```

这类文案适合直接通过 Telegram Bot 发送。

---

## 六、去重建议

为了避免 OpenClaw cron 每次执行都重复提醒，建议增加状态文件：

```text
state/notified.json
```

推荐结构：

```json
{
  "notifiedMessageIds": {
    "18f3abc123": "2026-03-31T19:30:00.000Z"
  }
}
```

### 建议逻辑
- 如果 `messageId` 已通知过 → 不再发送
- 如果未通知过 → 发送后写入状态文件

当前版本已预留：
- `state/` 目录
- `templates/notified.example.json`
- `.env` 中的 `ALERT_STATE_FILE`

---

## 七、推荐部署步骤

### 1. 完成 Gmail OAuth 配置
参考：
- `docs/oauth-setup.md`

### 2. 配置 `.env`
至少填写：

```env
GMAIL_CLIENT_ID=...
GMAIL_CLIENT_SECRET=...
GMAIL_REFRESH_TOKEN=...
GMAIL_USER_ID=me
ALERT_NOTIFY_ENABLED=true
ALERT_NOTIFY_CHANNEL=telegram
ALERT_NOTIFY_TO=7600789277
ALERT_STATE_FILE=./state/notified.json
```

### 3. 配置 `rules.json`
参考：
- `docs/rules.md`

### 4. 用真实邮箱调试搜索结果

```bash
npm run debug:search -- --from notifications@email.gptproto.com --days 90
```

### 5. 验证统一入口 JSON 契约

```bash
npm run openclaw:check:json
```

### 6. 验证 OpenClaw dispatch JSON 契约

```bash
npm run openclaw:dispatch:json
```

### 7. 确认 OpenClaw 消费字段

确认 OpenClaw 读取并使用：

- `shouldNotify`
- `message`
- `channel`
- `target`
- `dedupeKeys`

### 8. 最后再接入 OpenClaw cron 和 Telegram 发送

推荐先手工验证：

```bash
npm run openclaw:send:json
```

如果返回 `sent=true`，说明 Telegram 自动发送链路已经打通。

---

## 八、当前状态说明

当前版本已经具备：

- Gmail API 接入
- 规则检测
- 金额提取
- 中文告警文案生成
- OpenClaw JSON 契约输出
- OpenClaw 集成说明

当前版本还未直接实现：

- 自动写入 OpenClaw cron
- 自动完成 Telegram 发信链路
- 自动维护去重状态文件

这些属于下一阶段落地工作，接入前应由使用者确认具体 OpenClaw 环境和调度方式。

---

## 九、哪些步骤需要人工确认

根据当前环境特点，以下动作建议在部署前由使用者确认：

- OpenClaw 具体 cron 配置
- Telegram 目标聊天配置
- 是否启用去重状态文件
- 生产环境 Gmail 账号是否就是最终通知来源

---

## 十、生产环境建议

如果你要真正上线，推荐：

1. 使用 `npm run openclaw:send:json` 作为生产入口
2. 通过 macOS launchd 或系统级 cron 定时执行
3. 不要在生产链路中先手工执行 `dispatch` 再执行 `send`
4. 确保 `.env` 中的 Gmail / Telegram 配置都已经替换成你自己的

## 十一、结论

这个 Skill 当前已经可以作为：

# OpenClaw + Telegram 余额预警链路中的核心检测模块

如果继续补齐：
- 定时调度
- Telegram 发送动作
- 去重状态落盘

就能形成真正“拿到后按文档配置即可用”的完整交付版本。
