# Gmail API OAuth Setup

This guide explains how to configure Google Cloud and obtain the three credentials required by `gmail-alert-monitor`:

- `GMAIL_CLIENT_ID`
- `GMAIL_CLIENT_SECRET`
- `GMAIL_REFRESH_TOKEN`

## Step 1: Create a Google Cloud Project

1. Open <https://console.cloud.google.com>
2. Click **Select a project** → **New Project**
3. Enter a project name, for example: `gmail-alert-monitor`
4. Click **Create**

## Step 2: Enable Gmail API

1. In the selected project, go to **APIs & Services** → **Library**
2. Search for **Gmail API**
3. Click **Enable**

## Step 3: Configure OAuth Consent Screen

1. Go to **APIs & Services** → **OAuth consent screen**
2. Choose **External**
3. Fill in:
   - App name
   - User support email
   - Developer contact email
4. Save and continue
5. Add this scope:
   - `https://www.googleapis.com/auth/gmail.readonly`
6. Add your Gmail account as a **Test user**
7. Save and continue until setup is complete

## Step 4: Create OAuth Client ID

1. Go to **APIs & Services** → **Credentials**
2. Click **Create Credentials** → **OAuth client ID**
3. Choose **Desktop app**
4. Enter a name
5. Click **Create**
6. Save the generated:
   - Client ID
   - Client Secret

## Step 5: Get Refresh Token with OAuth Playground

1. Open <https://developers.google.com/oauthplayground>
2. Click the **gear icon** in the top right
3. Enable **Use your own OAuth credentials**
4. Paste your:
   - Client ID
   - Client Secret
5. In **Step 1**, scroll to the bottom and find **Input your own scopes**
6. Enter:

```text
https://www.googleapis.com/auth/gmail.readonly
```

7. Click **Authorize APIs**
8. Sign in with the Gmail account you want to monitor
9. Grant access
10. In **Step 2**, click **Exchange authorization code for tokens**
11. Copy the generated **Refresh token**

## Required Credentials Summary

After completing the steps above, you should have:

```env
GMAIL_CLIENT_ID=...
GMAIL_CLIENT_SECRET=...
GMAIL_REFRESH_TOKEN=...
```

## Common Error: redirect_uri_mismatch

If OAuth Playground shows:

```text
Error 400: redirect_uri_mismatch
```

Use this fix:

1. Go to **Google Cloud Console** → **APIs & Services** → **Credentials**
2. Open your OAuth client
3. Add this redirect URI:

```text
http://localhost:3000/
```

4. Save
5. Retry in OAuth Playground

## Notes

- Gmail API is free for normal personal use within Google quota limits
- `gmail.readonly` is enough for this skill
- `GMAIL_REFRESH_TOKEN` is long-lived and is used to obtain short-lived access tokens automatically
