# macOS launchd 部署说明

本文档用于把 `gmail-alert-monitor` 作为 macOS 后台定时任务运行，实现：

```text
定时检查 Gmail 告警
→ 命中低余额邮件
→ 自动发送到 Telegram
```

---

## 一、推荐生产入口

生产环境推荐直接执行：

```bash
npm run openclaw:send:json
```

这个入口会完成：

1. Gmail 检测
2. 阈值判断
3. 去重
4. Telegram 自动发送

---

## 二、创建执行脚本

创建文件：

```text
run-gmail-alert-monitor.sh
```

示例内容：

```bash
#!/bin/zsh
export PATH="/opt/homebrew/bin:/opt/homebrew/opt/node/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cd /Users/shuimen/.openclaw/workspace/gmail-alert-monitor || exit 1
/opt/homebrew/opt/node/bin/node /Users/shuimen/.openclaw/workspace/gmail-alert-monitor/scripts/openclaw-send.js --json >> /tmp/gmail-alert-monitor.log 2>&1
```

赋予执行权限：

```bash
chmod +x /Users/shuimen/.openclaw/workspace/gmail-alert-monitor/run-gmail-alert-monitor.sh
```

---

## 三、创建 LaunchAgent

创建文件：

```text
~/Library/LaunchAgents/ai.shuimen.gmail-alert-monitor.plist
```

参考模板见：

```text
templates/gmail-alert-monitor.launchd.plist
```

加载命令：

```bash
launchctl unload ~/Library/LaunchAgents/ai.shuimen.gmail-alert-monitor.plist 2>/dev/null || true
launchctl load ~/Library/LaunchAgents/ai.shuimen.gmail-alert-monitor.plist
launchctl start ai.shuimen.gmail-alert-monitor
```

---

## 四、查看状态

```bash
launchctl list | grep gmail-alert-monitor
```

---

## 五、查看日志

主日志：

```bash
tail -f /tmp/gmail-alert-monitor.log
```

stdout：

```bash
tail -f /tmp/gmail-alert-monitor.stdout.log
```

stderr：

```bash
tail -f /tmp/gmail-alert-monitor.stderr.log
```

---

## 六、修改执行频率

在 plist 中修改：

```xml
<key>StartInterval</key>
<integer>300</integer>
```

- `300` = 每 5 分钟
- `60` = 每 1 分钟
- `600` = 每 10 分钟

修改后重新加载：

```bash
launchctl unload ~/Library/LaunchAgents/ai.shuimen.gmail-alert-monitor.plist
launchctl load ~/Library/LaunchAgents/ai.shuimen.gmail-alert-monitor.plist
```

---

## 七、停用任务

```bash
launchctl unload ~/Library/LaunchAgents/ai.shuimen.gmail-alert-monitor.plist
```

---

## 八、常见问题

### 1. `env: node: No such file or directory`
说明 launchd 环境中的 PATH 不完整。
解决方式：
- 在执行脚本中显式设置 `PATH`
- 使用 Node 的绝对路径执行脚本

### 2. `openclaw: command not found`
说明 launchd 环境找不到 OpenClaw CLI。
解决方式：
- 确保 `/opt/homebrew/bin` 在 PATH 中
- 必要时把 `openclaw` 改成绝对路径

### 3. 没有新消息发送
先确认：
- 是否真的有新的低余额邮件
- 是否已经被 `state/notified.json` 去重
- 日志中是否显示 `sent: false`

---

## 九、上线前安全提醒

请确认以下内容已经替换成你自己的：

- Gmail Client ID
- Gmail Client Secret
- Gmail Refresh Token
- Telegram Chat ID

不要把真实 `.env`、日志文件、状态文件提交到 Git。
