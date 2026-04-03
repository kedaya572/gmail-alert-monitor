const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const { google } = require("googleapis");

function loadEnv(projectRoot = process.cwd()) {
  const envPath = path.join(projectRoot, ".env");
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
  }

  const required = [
    "GMAIL_CLIENT_ID",
    "GMAIL_CLIENT_SECRET",
    "GMAIL_REFRESH_TOKEN",
  ];

  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  return {
    clientId: process.env.GMAIL_CLIENT_ID,
    clientSecret: process.env.GMAIL_CLIENT_SECRET,
    refreshToken: process.env.GMAIL_REFRESH_TOKEN,
    userId: process.env.GMAIL_USER_ID || "me",
  };
}

function loadRules(projectRoot = process.cwd()) {
  const rulesPath = path.join(projectRoot, "rules.json");
  if (!fs.existsSync(rulesPath)) {
    throw new Error(`rules.json not found at ${rulesPath}`);
  }

  const raw = fs.readFileSync(rulesPath, "utf8");
  const parsed = JSON.parse(raw);

  if (!parsed || !Array.isArray(parsed.rules)) {
    throw new Error("rules.json must contain a top-level \"rules\" array");
  }

  return parsed;
}

function createGmailClient(env) {
  const oauth2Client = new google.auth.OAuth2(env.clientId, env.clientSecret);
  oauth2Client.setCredentials({
    refresh_token: env.refreshToken,
  });

  return google.gmail({
    version: "v1",
    auth: oauth2Client,
  });
}

function extractHeaders(payload) {
  const headers = payload?.headers || [];
  const map = {};

  for (const header of headers) {
    if (header && header.name) {
      map[header.name.toLowerCase()] = header.value || "";
    }
  }

  return {
    from: map["from"] || "",
    subject: map["subject"] || "",
    date: map["date"] || "",
  };
}

function buildSearchQuery(rule) {
  const parts = [];

  if (Array.isArray(rule.from) && rule.from.length > 0) {
    const senderQuery = rule.from.map((item) => `from:${item}`).join(" OR ");
    parts.push(rule.from.length > 1 ? `(${senderQuery})` : senderQuery);
  }

  if (Array.isArray(rule.subjectIncludes) && rule.subjectIncludes.length > 0) {
    const subjectQuery = rule.subjectIncludes
      .map((item) => `subject:${JSON.stringify(item)}`)
      .join(" OR ");
    parts.push(rule.subjectIncludes.length > 1 ? `(${subjectQuery})` : subjectQuery);
  }

  if (rule.search && Number.isInteger(rule.search.newerThanDays)) {
    parts.push(`newer_than:${rule.search.newerThanDays}d`);
  }

  return parts.join(" ").trim();
}

module.exports = {
  loadEnv,
  loadRules,
  createGmailClient,
  extractHeaders,
  buildSearchQuery,
};
