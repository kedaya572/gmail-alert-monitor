const { loadEnv, createGmailClient, extractHeaders } = require("./utils");

function getArg(flag) {
  const index = process.argv.indexOf(flag);
  if (index === -1) return null;
  return process.argv[index + 1] || null;
}

async function main() {
  try {
    const env = loadEnv();
    const gmail = createGmailClient(env);

    const from = getArg("--from");
    const subject = getArg("--subject");
    const newerThanDays = getArg("--days") || "30";
    const maxResults = Number(getArg("--max") || "10");

    const queryParts = [];
    if (from) queryParts.push(`from:${from}`);
    if (subject) queryParts.push(`subject:${JSON.stringify(subject)}`);
    if (newerThanDays) queryParts.push(`newer_than:${newerThanDays}d`);

    const query = queryParts.join(" ").trim();

    const listRes = await gmail.users.messages.list({
      userId: env.userId,
      q: query,
      maxResults,
    });

    const messages = listRes.data.messages || [];

    if (messages.length === 0) {
      console.log("[OK] No messages found");
      console.log(`Query: ${query || "(empty)"}`);
      return;
    }

    console.log(`[OK] Found ${messages.length} message(s)`);
    console.log(`Query: ${query || "(empty)"}`);

    for (const message of messages) {
      const detail = await gmail.users.messages.get({
        userId: env.userId,
        id: message.id,
        format: "metadata",
        metadataHeaders: ["From", "Subject", "Date"],
      });

      const headers = extractHeaders(detail.data.payload);

      console.log("----");
      console.log(`From: ${headers.from}`);
      console.log(`Subject: ${headers.subject}`);
      console.log(`Date: ${headers.date}`);
      console.log(`Message ID: ${detail.data.id}`);
      console.log(`Thread ID: ${detail.data.threadId}`);
    }
  } catch (error) {
    const message =
      error?.response?.data?.error?.message ||
      error?.message ||
      String(error);

    console.error(`[ERROR] Debug search failed: ${message}`);
    process.exitCode = 1;
  }
}

main();
