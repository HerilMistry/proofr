# Reachout Chrome extension

The Manifest V3 extension lets you send the active tab's title and URL to the
Reachout review form. It does not read page contents, run on pages in the
background, or send founder outreach.

## Install for development

1. Deploy Reachout to Vercel and configure its private PostgreSQL database and
   `APP_PASSWORD` as described in the project README.
2. In Chrome, open `chrome://extensions`, enable **Developer mode**, and choose
   **Load unpacked**.
3. Select this `chrome-extension` folder.
4. Open the extension and enter your deployed Reachout URL, such as
   `https://your-app.vercel.app`.
5. On a regular web page, fill in the company and founder names, then select
   **Review in Reachout**. Sign in if prompted and confirm the details before
   saving.

The extension uses Chrome's `activeTab` and local `storage` permissions only.
Its source URL and editable fields are passed to Reachout in the opened review
page; no workspace password or API credential is stored in the extension.
Records created from a capture remain explicitly unverified for manual
follow-up.

To submit to the Chrome Web Store, create a ZIP containing the files in this
directory (with `manifest.json` at the ZIP root) and follow Google's extension
publishing process.
