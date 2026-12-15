---
name: telegram-bot-delivery
description: Design and deliver Telegram bots, including serverless hosting, Iran connectivity checks, and owner-managed photo catalogs. Use for Telegram bot architecture, hosting, and handoff.
---

# Telegram bot delivery

## Decide where it runs

- A URL button opens existing content without invoking bot code. A reply keyboard or callback that sends new content needs a runtime, even in a one-person chat. If links are enough, consider a pinned channel post or Telegram Business greeting instead of a custom bot.
- For a small menu, prefer Telegram Serverless when the owner's BotFather account offers it. It runs JavaScript handlers in Telegram's runtime, not Python, arbitrary npm packages, or a persistent local filesystem. Check availability, current quotas and pricing in the owner's account before quoting. Keep the bot under the owner's account.
- If Python is required, use a small HTTPS webhook (e.g. FastAPI) on owner-controlled hosting. Check the ingress and outbound paths independently. Polling needs an ongoing process and outbound Bot API access; do not combine it with a configured webhook. For simple reply-keyboard menus, a webhook can return one Bot API method directly, avoiding a separate outbound request for that reply. Register the webhook from a permitted connection, validate Telegram's secret-token header, and verify messages in the chat: direct webhook method results are not returned to the handler.
- Iran: a hosted bot can run without the developer's VPN or PC. This does not make customers' Telegram apps reachable. Check the actual host's access to api.telegram.org over HTTPS without a bot token, confirm telegram can reach the webhook, then run end-to-end from the owner's actual network. A timeout alone does not establish a cause. Do not promise universal VPN-free access or pass the owner token through an untrusted relay. If VPN-free customer access is required, scope a separate public catalog and verify its reachability.

## Owner-managed photo catalog

- Fixed copy and links need no database. For owner edits, store each photo's Telegram file_id, caption, sort order and publication state in SQLite or another supported persistent store. Save the largest suitable PhotoSize ID from the admin's upload; resend via sendPhoto using that ID. Do not download and Base64-encode photos just to resend them. IDs work with the same bot; keep originals separately for re-upload, migration and backup.
- Authorize every add/edit/remove/publish action using the Telegram user ID and the intended private admin context. Use an owner allowlist, preview before publishing, and verify that a non-admin cannot mutate the catalog. Keep bot and webhook secrets out of logs, chat, source and public URLs.
- Check current published limits. sendPhoto documents 10 MB per photo and dimensions constraints. The 64 KB Serverless KV limit is per value, not a SQLite database quota. Do not invent a total quota. A small project cap is a product choice, not a Telegram restriction.
- Smoke test with approved sample assets: /start and each menu button with the developer PC off; owner adds, previews, publishes and removes a photo; a non-admin cannot publish; new chats see only published items. For a fixed menu quote, treat owner editing, hosting costs, and catalog access outside Telegram as explicit scope choices.

Sources checked 2026-12-11:
- https://core.telegram.org/bots/serverless/
- https://core.telegram.org/bots/api#getting-updates
- https://core.telegram.org/bots/api#setwebhook
- https://core.telegram.org/bots/api#sendphoto
- https://core.telegram.org/bots/faq#handling-media
