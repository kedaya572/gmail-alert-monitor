const { spawnSync } = require("child_process");
const path = require("path");

function runCheck(projectRoot) {
  const scriptPath = path.join(projectRoot, "scripts", "run-openclaw-check.js");
  const result = spawnSync(process.execPath, [scriptPath, "--json"], {
    cwd: projectRoot,
    encoding: "utf8",
    env: process.env,
  });

  if (result.error) {
    throw result.error;
  }

  const stdout = (result.stdout || "").trim();
  const stderr = (result.stderr || "").trim();

  if (result.status !== 0 && !stdout) {
    throw new Error(stderr || `run-openclaw-check exited with code ${result.status}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(stdout || "{}");
  } catch (error) {
    throw new Error(`Invalid JSON from run-openclaw-check: ${stdout || stderr || error.message}`);
  }

  return {
    status: result.status || 0,
    data: parsed,
    stderr,
  };
}

function buildDispatchOutput(checkResult) {
  const data = checkResult.data || {};
  const notify = data.notify || {};

  return {
    ok: Boolean(data.ok),
    shouldNotify: Boolean(data.ok && data.hasAlert && notify.enabled !== false && notify.channel === "telegram" && notify.to && notify.message),
    channel: notify.channel || data.channel || "telegram",
    target: notify.to || data.target || null,
    message: notify.message || data.message || "",
    dedupeKeys: Array.isArray(data.dedupeKeys) ? data.dedupeKeys : [],
    alerts: Array.isArray(data.alerts) ? data.alerts : [],
    errors: Array.isArray(data.errors) ? data.errors : [],
    meta: {
      source: "gmail-alert-monitor",
      script: "openclaw-dispatch.js",
      userId: data.meta?.userId || null,
      alertCount: data.meta?.alertCount || 0,
      checkExitCode: checkResult.status,
    },
  };
}

function formatText(output) {
  if (!output.ok) {
    return `[ERROR] ${(output.errors || []).join("; ") || "dispatch failed"}`;
  }

  if (!output.shouldNotify) {
    return "NO_NOTIFY";
  }

  return output.message;
}

function main() {
  const asJson = process.argv.includes("--json");
  const projectRoot = path.resolve(__dirname, "..");

  try {
    const checkResult = runCheck(projectRoot);
    const output = buildDispatchOutput(checkResult);

    if (asJson) {
      console.log(JSON.stringify(output, null, 2));
    } else {
      console.log(formatText(output));
    }

    if (!output.ok) {
      process.exitCode = 1;
    }
  } catch (error) {
    const result = {
      ok: false,
      shouldNotify: false,
      channel: process.env.ALERT_NOTIFY_CHANNEL || "telegram",
      target: process.env.ALERT_NOTIFY_TO || null,
      message: "",
      dedupeKeys: [],
      alerts: [],
      errors: [error?.message || String(error)],
      meta: {
        source: "gmail-alert-monitor",
        script: "openclaw-dispatch.js",
      },
    };

    if (asJson) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.error(formatText(result));
    }

    process.exitCode = 1;
  }
}

main();
