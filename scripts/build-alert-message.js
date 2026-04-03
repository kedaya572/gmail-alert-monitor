const fs = require("fs");
const path = require("path");

function readJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw);
}

function formatDate(dateText) {
  if (!dateText) return "未知";
  const date = new Date(dateText);
  if (Number.isNaN(date.getTime())) return dateText;
  return date.toLocaleString("zh-CN", { hour12: false });
}

function buildMessage(alert) {
  return [
    "【Gmail 余额预警】",
    `规则：${alert.ruleName || "未知规则"}`,
    `发件人：${alert.from || "未知"}`,
    `主题：${alert.subject || "无主题"}`,
    `余额：${alert.balance ?? "未知"} ${alert.currency || ""}`.trim(),
    `阈值：${alert.threshold ?? "未配置"}`,
    `时间：${formatDate(alert.date)}`,
  ].join("\n");
}

function main() {
  const target = process.argv[2] || path.join(process.cwd(), "alert-result.json");
  const result = readJsonFile(target);

  const alerts = Array.isArray(result.alerts)
    ? result.alerts.filter((item) => item && item.alert === true)
    : [];

  if (alerts.length === 0) {
    console.log("没有需要发送的预警消息");
    return;
  }

  const messages = alerts.map(buildMessage);
  console.log(messages.join("\n\n"));
}

main();
