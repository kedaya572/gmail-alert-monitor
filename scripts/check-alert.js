const { loadEnv, loadRules, createGmailClient, extractHeaders, buildSearchQuery } = require("./utils");
const { parseBalance } = require("./parse-balance");

function getBodyText(payload) {
  if (!payload) return "";

  if (payload.body && payload.body.data) {
    const normalized = payload.body.data.replace(/-/g, "+").replace(/_/g, "/");
    return Buffer.from(normalized, "base64").toString("utf8");
  }

  if (Array.isArray(payload.parts)) {
    const texts = payload.parts.map(getBodyText).filter(Boolean);
    return texts.join("\n");
  }

  return "";
}

function includesAny(text, keywords = []) {
  const normalized = (text || "").toLowerCase();
  return keywords.some((keyword) => normalized.includes(String(keyword).toLowerCase()));
}

function formatTextOutput(result) {
  if (!result.ok) {
    return `[ERROR] ${result.errors.join("; ")}`;
  }

  if (!result.matched || result.alerts.length === 0) {
    return "[OK] No alerts matched";
  }

  const lines = [`[OK] ${result.alerts.length} alert matched`];

  for (const alert of result.alerts) {
    lines.push(`- Rule: ${alert.ruleName}`);
    lines.push(`  From: ${alert.from}`);
    lines.push(`  Subject: ${alert.subject}`);
    lines.push(`  Date: ${alert.date}`);
    lines.push(`  Balance: ${alert.balance ?? "N/A"} ${alert.currency || ""}`.trim());
    lines.push(`  Threshold: ${alert.threshold ?? "N/A"}`);
    lines.push(`  Alert: ${alert.alert}`);
    lines.push(`  Reason: ${alert.reason}`);
  }

  return lines.join("\n");
}

async function main() {
  const asJson = process.argv.includes("--json");

  try {
    const env = loadEnv();
    const config = loadRules();
    const gmail = createGmailClient(env);

    const alerts = [];
    const errors = [];

    for (const rule of config.rules) {
      if (!rule || rule.enabled === false) {
        continue;
      }

      try {
        const query = buildSearchQuery(rule);
        const listRes = await gmail.users.messages.list({
          userId: env.userId,
          q: query,
          maxResults: rule.search?.maxResults || 10,
        });

        const messages = listRes.data.messages || [];
        const ruleAlerts = [];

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

          let alert = false;
          let reason = "matched_but_balance_not_found";

          if (parsed.found && typeof rule.threshold === "number") {
            alert = parsed.balance < rule.threshold;
            reason = alert
              ? "balance_below_threshold"
              : "matched_but_threshold_not_reached";
          } else if (parsed.found && typeof rule.threshold !== "number") {
            reason = "matched_but_threshold_not_configured";
          }

          ruleAlerts.push({
            ruleName: rule.name,
            messageId: detail.data.id,
            threadId: detail.data.threadId,
            from: headers.from,
            subject: headers.subject,
            date: headers.date,
            internalDate: Number(detail.data.internalDate || 0),
            balance: parsed.balance,
            threshold: rule.threshold ?? null,
            currency: parsed.currency || rule.currency || "USD",
            alert,
            reason,
          });
        }

        if (ruleAlerts.length > 0) {
          ruleAlerts.sort((a, b) => (b.internalDate || 0) - (a.internalDate || 0));
          alerts.push(ruleAlerts[0]);
        }
      } catch (ruleError) {
        const message =
          ruleError?.response?.data?.error?.message ||
          ruleError?.message ||
          String(ruleError);
        errors.push(`Rule ${rule.name || "unknown"} failed: ${message}`);
      }
    }

    const dedupedAlerts = Array.from(
      new Map(
        alerts
          .sort((a, b) => (b.internalDate || 0) - (a.internalDate || 0))
          .map((alert) => [`${alert.ruleName}`, alert])
      ).values()
    ).map(({ internalDate, ...alert }) => alert);

    const result = {
      ok: errors.length === 0,
      matched: dedupedAlerts.length > 0,
      alerts: dedupedAlerts,
      errors,
    };

    if (asJson) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(formatTextOutput(result));
    }

    if (!result.ok) {
      process.exitCode = 1;
    }
  } catch (error) {
    const message =
      error?.response?.data?.error?.message ||
      error?.message ||
      String(error);

    const result = {
      ok: false,
      matched: false,
      alerts: [],
      errors: [message],
    };

    if (asJson) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.error(formatTextOutput(result));
    }

    process.exitCode = 1;
  }
}

main();
