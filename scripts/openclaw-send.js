const { spawnSync } = require("child_process");
const path = require("path");

function runNodeScript(scriptName, args = []) {
  const projectRoot = path.resolve(__dirname, "..");
  const scriptPath = path.join(projectRoot, "scripts", scriptName);
  const result = spawnSync(process.execPath, [scriptPath, ...args], {
    cwd: projectRoot,
    encoding: "utf8",
    env: process.env,
  });

  if (result.error) throw result.error;

  const stdout = (result.stdout || "").trim();
  const stderr = (result.stderr || "").trim();

  if (result.status !== 0 && !stdout) {
    throw new Error(stderr || `${scriptName} exited with code ${result.status}`);
  }

  return { status: result.status || 0, stdout, stderr };
}

function parseJson(stdout, label) {
  try {
    return JSON.parse(stdout || "{}");
  } catch (error) {
    throw new Error(`Invalid JSON from ${label}: ${stdout || error.message}`);
  }
}

function sendTelegramMessage({ target, message }) {
  const args = [
    "message",
    "send",
    "--channel",
    process.env.ALERT_NOTIFY_CHANNEL || "telegram",
    "--target",
    String(target),
    "--message",
    message,
    "--json",
  ];

  const result = spawnSync("openclaw", args, {
    cwd: path.resolve(__dirname, ".."),
    encoding: "utf8",
    env: process.env,
  });

  if (result.error) throw result.error;

  const stdout = (result.stdout || "").trim();
  const stderr = (result.stderr || "").trim();

  if (result.status !== 0) {
    throw new Error(stderr || stdout || `openclaw message send exited with code ${result.status}`);
  }

  return parseJson(stdout, "openclaw message send");
}

function formatText(result) {
  if (!result.ok) {
    return `[ERROR] ${(result.errors || []).join("; ") || "send failed"}`;
  }

  if (!result.sent) {
    return "NO_NOTIFY";
  }

  return `[SENT] ${result.channel}:${result.target}`;
}

function main() {
  const asJson = process.argv.includes("--json");

  try {
    const dispatchRun = runNodeScript("openclaw-dispatch.js", ["--json"]);
    const dispatch = parseJson(dispatchRun.stdout, "openclaw-dispatch.js");

    if (!dispatch.ok) {
      const result = {
        ok: false,
        sent: false,
        channel: dispatch.channel || process.env.ALERT_NOTIFY_CHANNEL || "telegram",
        target: dispatch.target || process.env.ALERT_NOTIFY_TO || null,
        message: dispatch.message || "",
        dedupeKeys: dispatch.dedupeKeys || [],
        alerts: dispatch.alerts || [],
        errors: dispatch.errors || ["dispatch failed"],
        meta: {
          source: "gmail-alert-monitor",
          script: "openclaw-send.js",
          phase: "dispatch",
        },
      };

      if (asJson) console.log(JSON.stringify(result, null, 2));
      else console.error(formatText(result));
      process.exitCode = 1;
      return;
    }

    if (!dispatch.shouldNotify) {
      const result = {
        ok: true,
        sent: false,
        channel: dispatch.channel,
        target: dispatch.target,
        message: "",
        dedupeKeys: dispatch.dedupeKeys || [],
        alerts: dispatch.alerts || [],
        errors: [],
        meta: {
          source: "gmail-alert-monitor",
          script: "openclaw-send.js",
          phase: "noop",
        },
      };

      if (asJson) console.log(JSON.stringify(result, null, 2));
      else console.log(formatText(result));
      return;
    }

    if (!dispatch.target || !dispatch.message) {
      throw new Error("dispatch returned shouldNotify=true but target/message is missing");
    }

    const sendResult = sendTelegramMessage({
      target: dispatch.target,
      message: dispatch.message,
    });

    const result = {
      ok: true,
      sent: true,
      channel: dispatch.channel,
      target: dispatch.target,
      message: dispatch.message,
      dedupeKeys: dispatch.dedupeKeys || [],
      alerts: dispatch.alerts || [],
      errors: [],
      delivery: sendResult,
      meta: {
        source: "gmail-alert-monitor",
        script: "openclaw-send.js",
        phase: "sent",
      },
    };

    if (asJson) console.log(JSON.stringify(result, null, 2));
    else console.log(formatText(result));
  } catch (error) {
    const result = {
      ok: false,
      sent: false,
      channel: process.env.ALERT_NOTIFY_CHANNEL || "telegram",
      target: process.env.ALERT_NOTIFY_TO || null,
      message: "",
      dedupeKeys: [],
      alerts: [],
      errors: [error?.message || String(error)],
      meta: {
        source: "gmail-alert-monitor",
        script: "openclaw-send.js",
        phase: "error",
      },
    };

    if (asJson) console.log(JSON.stringify(result, null, 2));
    else console.error(formatText(result));
    process.exitCode = 1;
  }
}

main();
