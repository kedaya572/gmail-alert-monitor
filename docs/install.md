# 安装说明

## 环境要求

- Node.js 18+
- npm
- 一个可用的 Gmail 账号
- 已完成 Gmail API OAuth 配置

---

## 第一步：进入 Skill 目录

```bash
cd gmail-alert-monitor
```

---

## 第二步：安装依赖

```bash
npm install
```

---

## 第三步：准备配置文件

复制模板文件：

```bash
cp templates/.env.example .env
cp templates/rules.example.json rules.json
```

然后按实际情况填写：

- `.env`
- `rules.json`

---

## 第四步：测试 Gmail OAuth

```bash
npm run auth:test
```

如果认证成功，预期输出：

```text
[OK] Gmail API auth success
```

---

## 第五步：执行检测

```bash
npm run check:json
```

如需生成中文预警文案：

```bash
npm run build:message
```

---

## 配置项说明

### `.env`
需要至少填写：

- `GMAIL_CLIENT_ID`
- `GMAIL_CLIENT_SECRET`
- `GMAIL_REFRESH_TOKEN`

### `rules.json`
用于定义告警规则，例如：
- 发件人
- 主题关键词
- 正文关键词
- 金额阈值

---

## 相关文档

- `oauth-setup.md`：Google Cloud / Gmail OAuth 配置
- `usage.md`：脚本使用方式
- `rules.md`：规则说明
- `openclaw-integration.md`：OpenClaw 集成说明
