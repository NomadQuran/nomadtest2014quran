# Later sessions: what the developer may ask for after the setup

For the Quran Lab SDK skill (SDK 3). Each section is something the developer asks for; do none of it on
your own idea.

## Signing in without a prompt

Read the stored assistant token (`~/.config/quranlab/assistant-token`, Windows
`%APPDATA%\quranlab\assistant-token`) and `GET /v1/assistant/me` with `Authorization: Bearer qla_v1_...`: the
developer's workspaces (with their role and what they `can`), their keys and the apps seen with each. 401:
delete the file. Then get a setup token for the key you work on:
`POST /v1/assistant/keys/{key id}/setup-token {"tool"}`. With no stored token, ask the developer for the
"Let my assistant reconfigure" prompt on the key's page. The assistant token can make a key and a setup
token; it can never revoke, move or delete anything. The developer sees and revokes it on the portal's AI
coding tools page. Sign out: `DELETE /v1/assistant/token`, then delete the file.

## Another platform of the same project

One key per app and kind: an iOS app and its macOS build, or a mobile app and its website, are two keys.
`POST /v1/assistant/keys {"tool", "workspace", "name", "type", "environment", "origins"}` (a web key needs
its `origins`) answers `key_value` and `setup_token`; then the Flow for that platform. A key's type cannot
change once it is used.

## A development key

When the developer wants test traffic kept out of their production figures, and for a web app's dev server
(`ref/web.md`): `POST /v1/setup/sibling {"tool", "name": "<app name>, <platform>, development"}` answers
`key_value` and a setup token for it. Debug builds use it, release builds the production key. A production
key refuses Apple's development App Attest environment, and a production web key refuses a local origin:
only a development key takes `http://localhost:*`.

## The organisation

`GET /v1/setup` lists, for a key in a personal workspace, the organisations it could move to, with a
`move_url`. Give the developer the link; never move a key yourself. A move is one way and takes the key,
its apps and their history.

## Teammates

Only when the developer asks to invite people, and only into an organisation (a personal workspace has no
members). Collect who works on the project from what the project shows: `git log` authors mapped to GitHub
handles only where a `users.noreply.github.com` address, `gh api repos/{owner}/{repo}/contributors` or
CODEOWNERS gives them. Never send email addresses. Then
`POST /v1/setup/team/candidates {"tool", "candidates": [{"github", "name", "source"}]}` with each person's
`source` truthfully (`collaborators`, `codeowners`, `git_log`, `contributors`). Nobody is invited by that
call. Ask the developer once which of the matches to invite, and send only those:
`POST /v1/setup/team/invite {"tool", "invites": [{"hf_username", "role": "developer"}]}`. Each invitation
waits until that person accepts.

## A newer model version, a channel, a pin, the response time

The core's "The model the app is served" and `ref/models.md`. A later session reads it with one call,
`GET /v1/assistant/updates`, which also names the newest SDK of each product.

## A newer SDK

The AGENTS.md block tells every session to look at `GET /v1/sdk/latest` before it changes code that touches
the SDK. The core's Update mode does the upgrade. `GET /v1/setup/check` also answers `sdk.apps[]` with each
app's `current` and `latest` version; `outdated` turns false once the new build has launched once.

## Questions about numbers

The app's page in the portal (`apps[].settings_url`) updates live while it is open. App opens show within
about a minute, takes and minutes during the day, and any day or group under 10 installs stays hidden, so a
new app says "Data is arriving" until then.
