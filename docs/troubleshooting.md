# 常见问题排查

## 1. 错误：redirect_uri_mismatch

这是在 OAuth Playground 获取 refresh token 时最常见的问题。

### 解决方法

进入 Google Cloud Console：

- APIs & Services
- Credentials
- 打开你的 OAuth Client

添加这个回调地址：

```text
http://localhost:3000/
```

保存后重试。

---

## 2. 错误：invalid_grant

通常表示：

- refresh token 无效
- refresh token 被撤销
- client id / client secret 不匹配

### 解决方法

- 检查 `GMAIL_CLIENT_ID`
- 检查 `GMAIL_CLIENT_SECRET`
- 重新获取 `GMAIL_REFRESH_TOKEN`

---

## 3. 错误：insufficient_scope

说明当前 token 没有 Gmail 读取权限。

### 解决方法

重新授权时使用：

```text
https://www.googleapis.com/auth/gmail.readonly
```

---

## 4. 错误：unauthorized_client

说明 OAuth Client 配置不完整。

### 解决方法

确认以下内容：

- Gmail API 已启用
- OAuth consent screen 已配置
- 当前 Gmail 账号已加入 Test users

---

## 5. 搜不到邮件

常见原因：

- 发件人地址不完全一致
- 主题关键词设置太严
- `newerThanDays` 设置太小
- 测试邮箱中根本没有该邮件

### 建议做法

先用调试命令看真实邮箱数据：

```bash
npm run debug:search -- --from notifications@email.gptproto.com --days 90
```

确认：
- 真实发件人长什么样
- 真实主题是什么
- 邮件是不是在搜索窗口内

---

## 6. 金额提取失败

常见原因：

- 邮件正文格式和预期不一致
- 金额表达方式不是 `$15 / USD 15 / 15 USD`
- HTML 正文结构复杂

### 建议做法

- 先确认原始主题和正文
- 再补充金额提取规则
- 先优先匹配更稳定的关键词

---

## 7. `.env` 没生效

常见原因：

- `.env` 文件不存在
- 文件不在项目根目录
- 变量名拼错

### 解决方法

确认 `.env` 位于 Skill 根目录，并包含：

```env
GMAIL_CLIENT_ID=...
GMAIL_CLIENT_SECRET=...
GMAIL_REFRESH_TOKEN=...
```

---

## 8. `rules.json` 解析失败

通常是 JSON 格式错误。

### 解决方法

- 检查逗号和引号
- 对照 `templates/rules.example.json`
- 用 JSON 校验工具检查格式

---

## 9. OpenClaw 集成后消息没有发出

这通常不是 Gmail 检测问题，而是 OpenClaw 通知链路还没接通。

### 建议排查顺序

1. 先确认 `npm run check:json` 已经能命中邮件
2. 再确认 `build-alert-message.js` 能生成中文文案
3. 最后再检查 OpenClaw 的调度和 Telegram 路由
