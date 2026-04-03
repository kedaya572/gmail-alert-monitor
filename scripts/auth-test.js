const { loadEnv, createGmailClient } = require("./utils");

async function main() {
  try {
    const env = loadEnv();
    const gmail = createGmailClient(env);

    await gmail.users.getProfile({
      userId: env.userId,
    });

    console.log("[OK] Gmail API auth success");
  } catch (error) {
    const message =
      error?.response?.data?.error?.message ||
      error?.response?.data?.error ||
      error?.message ||
      String(error);

    console.error(`[ERROR] Gmail API auth failed: ${message}`);
    process.exitCode = 1;
  }
}

main();
