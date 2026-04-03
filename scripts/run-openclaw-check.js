const fs = require("fs");
const path = require("path");
const { loadEnv, loadRules, createGmailClient, extractHeaders, buildSearchQuery } = require("./utils");
const { parseBalance } = require("./parse-balance");

function getBodyText(payload) {
  if (!payload) return "";

  if (payload.body && payload.body.data) {
    const normalized = payload.body.data.replace(/-/g, "+").replace(/_/g, "/");
    return Buffer.from(normalized, "base64").toString("utf8");
  }

  if (Array.isArray(payload.parts)) {
    return payload.parts.map(getBodyText).filter(Boolean).join("\n");
  }

  return "";
}

function includesAny(text, keywords = []) {
  const normalized = (text || "").toLowerCase();
  return keywords.some((keyword) => normalized.includes(String(keyword).toLowerCase()));
}

function ensureStateFile(stateFile) {
  const dir = path.dirname(stateFile);
  fs.mkdirSync(dir, { recursive: true });

  if (!fs.existsSync(stateFile)) {
    fs.writeFileSync(
      stateFile,
      JSON.stringify({ notifiedMessageIds: {} }, null, 2),
      "utf8"
    );
  }
}

function loadState(stateFile) {
  ensureStateFile(stateFile);
  const raw = fs.readFileSync(stateFile, "utf8");
  const parsed = JSON.parse(raw);
  return parsed && parsed.notifiedMessageIds
    ? parsed
    : { notifiedMessageIds: {} };
}

function saveState(stateFile, state) {
  fs.writeFileSync(stateFile, JSON.stringify(state, null, 2), "utf8");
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

function buildJsonOutput({ env, alerts }) {
  const messages = alerts.map(buildMessage);
  const notify = {
    enabled: process.env.ALERT_NOTIFY_ENABLED !== "false",
    channel: process.env.ALERT_NOTIFY_CHANNEL || "telegram",
    to: process.env.ALERT_NOTIFY_TO || null,
    message: messages.join("\n\n"),
  };

  return {
    ok: true,
    hasAlert: alerts.length > 0,
    channel: notify.channel,
    target: notify.to,
    dedupeKeys: alerts.map((alert) => `gmail:message:${alert.messageId}`),
    message: notify.message,
    notify,
    alerts,
    meta: {
      userId: env.userId,
      alertCount: alerts.length,
    },
  };
}

async function main() {
  const asJson = process.argv.includes("--json");

  try {
    const env = loadEnv();
    const config = loadRules();
    const gmail = createGmailClient(env);
    const stateFile = path.resolve(process.cwd(), process.env.ALERT_STATE_FILE || "./state/notified.json");
    const state = loadState(stateFile);

    const freshAlerts = [];

    for (const rule of config.rules) {
      if (!rule || rule.enabled === false) continue;

      const query = buildSearchQuery(rule);
      const listRes = await gmail.users.messages.list({
        userId: env.userId,
        q: query,
        maxResults: rule.search?.maxResults || 10,
      });

      const messages = listRes.data.messages || [];

      for (const message of messages) {
        const detail = await gmail.users.messages.get({
          userId: env.userId,
          id: message.id,
          format: "full",
        });

        const payload = detail.data.payload;
        const headers = extractHeaders(payload);
        const body = getBodyText(payload);

        const fromMatched =
          !Array.isArray(rule.from) ||
          rule.from.length === 0 ||
          rule.from.some((item) => headers.from.toLowerCase().includes(String(item).toLowerCase()));

        const subjectMatched =
          !Array.isArray(rule.subjectIncludes) ||
          rule.subjectIncludes.length === 0 ||
          includesAny(headers.subject, rule.subjectIncludes);

        const bodyMatched =
          !Array.isArray(rule.bodyIncludes) ||
          rule.bodyIncludes.length === 0 ||
          includesAny(body, rule.bodyIncludes);

        if (!fromMatched || !subjectMatched || !bodyMatched) {
          continue;
        }

        const parsed = parseBalance({
          subject: headers.subject,
          body,
          currency: rule.currency || "USD",
        });

        const shouldAlert = parsed.found && typeof rule.threshold === "number" && parsed.balance < rule.threshold;

        if (!shouldAlert) {
          continue;
        }

        if (state.notifiedMessageIds[detail.data.id]) {
          continue;
        }

        const alert = {
          ruleName: rule.name,
          messageId: detail.data.id,
          threadId: detail.data.threadId,
          from: headers.from,
          subject: headers.subject,
          date: headers.date,
          balance: parsed.balance,
          threshold: rule.threshold ?? null,
          currency: parsed.currency || rule.currency || "USD",
          alert: true,
          reason: "balance_below_threshold",
        };

        freshAlerts.push(alert);
        state.notifiedMessageIds[detail.data.id] = new Date().toISOString();
      }
    }

    saveState(stateFile, state);

    if (asJson) {
      const result = buildJsonOutput({ env, alerts: freshAlerts });
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    if (freshAlerts.length === 0) {
      console.log("NO_ALERT");
      return;
    }

    const messages = freshAlerts.map(buildMessage);
    console.log(messages.join("\n\n"));
  } catch (error) {
    const message =
      error?.response?.data?.error?.message ||
      error?.message ||
      String(error);

    if (process.argv.includes("--json")) {
      console.log(JSON.stringify({
        ok: false,
        hasAlert: false,
        channel: process.env.ALERT_NOTIFY_CHANNEL || "telegram",
        target: process.env.ALERT_NOTIFY_TO || null,
        dedupeKeys: [],
        message: "",
        notify: {
          enabled: process.env.ALERT_NOTIFY_ENABLED !== "false",
          channel: process.env.ALERT_NOTIFY_CHANNEL || "telegram",
          to: process.env.ALERT_NOTIFY_TO || null,
          message: "",
        },
        alerts: [],
        errors: [message],
      }, null, 2));
    } else {
      console.error(`[ERROR] ${message}`);
    }

    process.exitCode = 1;
  }
}

main();
