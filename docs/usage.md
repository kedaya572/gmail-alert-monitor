# 使用说明

## 1. 测试 Gmail 认证

用于验证 Gmail OAuth 凭证是否可用：

```bash
npm run auth:test
```

成功时输出：

```text
[OK] Gmail API auth success
```

---

## 2. 执行 Gmail 告警检测

### 人类可读输出

```bash
npm run check
```

### JSON 输出

```bash
npm run check:json
```

这两个命令主要用于：
- 调试检测逻辑
- 查看结构化结果
- 验证规则是否命中

---

## 3. 调试真实邮件搜索

如果你想确认真实邮箱中的发件人、主题和时间格式，可以使用调试命令。

### 按发件人搜索

```bash
npm run debug:search -- --from notifications@email.gptproto.com
```

### 按发件人 + 主题关键词搜索

```bash
npm run debug:search -- --from notifications@email.gptproto.com --subject balance
```

### 指定最近多少天

```bash
npm run debug:search -- --from notifications@email.gptproto.com --days 90
```

### 限制返回数量

```bash
npm run debug:search -- --from notifications@email.gptproto.com --max 20
```

---

## 4. 生成中文预警文案

如果你已经把检测结果保存为 JSON 文件，可以生成适合 Telegram 使用的中文文案。

```bash
npm run build:message
```

或者：

```bash
node scripts/build-alert-message.js ./alert-result.json
```

---

## 5. OpenClaw 单入口执行

这是当前最重要的入口命令，适合后续给 OpenClaw 调度使用。

### 文本模式

```bash
npm run openclaw:check
```

#### 有新预警时
输出中文预警消息，例如：

```text
【Gmail 余额预警】
规则：gptproto-low-balance
发件人：notifications@email.gptproto.com
主题：Your account balance has dropped to $15
余额：15 USD
阈值：20
时间：2026/3/31 10:27:00
```

#### 没有新预警时
输出：

```text
NO_ALERT
```

### JSON 模式

```bash
npm run openclaw:check:json
```

输出字段重点：

- `ok`
- `hasAlert`
- `message`
- `notify.channel`
- `notify.to`
- `dedupeKeys`

示例：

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

推荐由 OpenClaw 调度层读取 JSON 模式；文本模式更适合人工调试。

---

## 当前版本说明

当前版本已支持：
- Gmail 检测
- 规则匹配
- 金额提取
- 中文文案生成
- OpenClaw 单入口执行
- 基于 `messageId` 的去重

当前版本暂未直接实现：
- OpenClaw cron 自动写入
- Telegram 自动发送动作（仍由 OpenClaw 侧承担）
- 状态自动清理
