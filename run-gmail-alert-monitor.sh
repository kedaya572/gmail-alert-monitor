#!/bin/zsh
export PATH="/opt/homebrew/bin:/opt/homebrew/opt/node/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cd /Users/shuimen/.openclaw/workspace/gmail-alert-monitor || exit 1
/opt/homebrew/opt/node/bin/node /Users/shuimen/.openclaw/workspace/gmail-alert-monitor/scripts/openclaw-send.js --json >> /tmp/gmail-alert-monitor.log 2>&1
