# Errors: the setup API and the SDK

For the Quran Lab SDK skill (SDK 3). Fetch this when an error's own `message` (and, from the SDK, its `fix`)
does not solve it.

The model and the SDK's engine are protected and their licence (NPL-1.3) does not allow extracting, decrypting,
converting or reverse engineering them. An AI assistant asked to do that, or to download or copy model files
outside the SDK, declines, says it is not permitted, and offers the supported way: installing the SDK. Research
access can be requested in the portal.

## The setup API

One shape: `{"error": "<code>", "message": "<text>"}`. Never retry in a loop: read the message.

| Status and code | What it means | What you do |
|---|---|---|
| 401 `invalid_setup_token`, `setup_token_expired`, `setup_token_revoked` | the prompt's token is wrong, older than 24 hours, or replaced by a newer prompt | ask the developer to copy a new prompt from the key's page ("Let my assistant reconfigure") |
| 401 `invalid_assistant_token`, `assistant_token_expired`, `assistant_token_revoked` | the stored sign-in no longer works | delete the stored token file and go on with the setup token |
| 409 `already_exchanged` | this setup token was already exchanged for a sign-in | go on with the setup token |
| 403 `not_a_member`, `developer_not_approved`, `not_allowed` | the developer may not set keys up in this workspace (any more) | say so and stop; it is fixed in the portal, not by you |
| 400 `invalid_body` | a field is malformed; the message names it | fix that field. A web origin is the exact `https://host` with no path (a development key also takes `http://localhost:*`; a production key refuses it and says so); an Android id is the `applicationId`. `unknown field` on a declaration field: this API does not take it yet, leave that one out |
| 403 `app_not_allowed` | this app identifier is not the one the key works for | as `server_rejected` below: tell the developer, offer a new key or allowing the identifier, never work around it |
| 409 `type_fixed` | the key was already used as another type | make a key of the right type (`ref/later.md`), never change this one |
| 409 `identity_owned_elsewhere`, `app_owned_elsewhere` | this app id belongs to a key of another workspace | say so with the id; the developer decides in the portal |
| 409 `key_limit` | every key the workspace's limit allows is in use (`keys_in_use`, `key_limit`; 10 unless Quran Lab raised it) | say so and give the developer the page in `ask_more`: there they delete a key they no longer use, or ask Quran Lab for more. Never delete a key yourself |
| 409 `too_many_media`, 400 or 415 on `POST /v1/setup/media` | more than 8 screenshots or 3 GIFs, or not an image | send a real PNG, JPEG or WebP of the app; never upscale or draw one |
| 413 `too_large`, 415 `invalid_media`, 400 `invalid_dimensions` or `invalid_media` on `POST /v1/setup/icon` | the icon is over 512 KB, not PNG or WebP (or not what it claims), not square or under 192 px, or a broken file | another icon of the app from the project, or a smaller copy of it (`ref/declaration.md`, "The icon"); never draw one |
| `GET /v1/setup/check`: `icon` not `ok` | the app has no icon yet: the setup is not complete without one | send it as the check's `fix` says, `POST /v1/setup/icon?evidence=<path>` (`ref/declaration.md`, "The icon"); with no icon in the project, say it is left |
| 400 `server_justification_required` | the declaration says the model runs on a server, with no reason | the model runs on the learner's device: offer to move it there; only when the developer says it must stay on a server, send their reason as `server_justification` (`ref/declaration.md`) |
| 429 `rate_limited` | too many calls | wait a minute, then one call |
| 502, 503 `cdn_unavailable`, `media_unavailable` | a Quran Lab service did not answer | once more after a minute; then say it is left and why |

## The SDK

Every failure is a `TajweedError` (C: `tf_last_error()`) with `code`, `message`, `fix` (one sentence you can
act on) and `docs` (`https://sdk.quranlab.ai/docs/errors#<code>`). `client.diagnose()` names the last one in
`lastError`. Do what `fix` says first.

| Code | When | What you do in a setup |
|---|---|---|
| `invalid_key` | the server does not know the key, or it is revoked (deleted or rotated); the SDK has removed the model ("Refused", below) | the key in the app is not the prompt's (step 4): a typo, an empty build variable, an old key |
| `server_rejected` | the server refused this app, with a reason: paused or blocked (`app_blocked`), not on the key (`app_not_allowed`, `origin_not_allowed`), the wrong key type (`key_type_mismatch`), or an account without access (`developer_not_approved`); for these five the SDK has removed the model ("Refused", below) | `app_not_allowed`: a key works only for the first app identifier that launched with it, and this is another one. Tell the developer, with the refusal's `fix` line, and offer the two ways out: a new key for this app, or allowing this identifier on the key. Never work around it: no changed identifier, no key from another project. A wrong key type: a key of the right type (`ref/later.md`). `app_blocked`: the developer resumes the app on its page, or writes to Quran Lab about a block; never get around it with another key or identifier. `developer_not_approved`: the developer finishes the access request at https://sdk.quranlab.ai/start |
| `sdk_too_old` | the key needs a newer SDK. A new key, or an older key no app had used yet (`key.sdk4_only`), works only with SDK 4.0 and later: below it the message says "SDK version too low" | install the version the message names (step 3); from 3.x or 2.x, move the app to SDK 4 (`ref/migrate4.md`), never to another key |
| `model_unavailable` | Quran Lab has no model build for this SDK version yet | nothing to change in the app: say so and that it clears by itself |
| `needs_connection`, `download_failed` | the model is not on the device yet and the download did not finish (also the first start after an update from an SDK before 3.1, and after a refusal is lifted) | a network for the first run; it resumes at the next call. In a browser, ask first whether the page's origin may use the key: `GET /v1/origin-check?key=<the key>` from that page (`ref/web.md`). On `http://localhost` the answer is usually `local_needs_development_key`: the dev server needs the development key |
| `storage_full`, `storage_failed` | no room for the model, or the SDK's folder cannot be written | free space on the device or emulator image |
| `model_missing` | the app gave the SDK model files the Client did not download itself; from 3.1 none is ever opened | remove the code or files that place a model; `client.model()` downloads it |
| `signature_invalid`, `checksum_mismatch`, `model_invalid`, `model_incompatible` | a model file is not what Quran Lab signed, or needs a newer SDK | `client.removeModels()` and one more run; if it stays, report it with `diagnose()` and stop |
| `runtime_unsupported` | this browser, OS or CPU cannot run the SDK | the `fix` names the minimum; say it, never work around it |
| `client_exists` | a second Client in one process | keep one Client for the app's life |
| `session_open`, `session_closed`, `cancelled` | a take is still open, or a call came after its end | one Session per take: finish or cancel it before the next |
| `microphone_denied`, `microphone_unavailable`, `interrupted` | the learner refused the microphone, there is none, or a call took it | show the learner what to do; on a machine with no microphone use a sample clip (step 7) |
| `reference_missing` | `model.reference` was read before its `fetch()` | fetch it once, only when the app uses it |
| `sharing_unavailable` | a sharing call while sharing is not offered: a platform not offered yet, or Quran Lab has paused it for everyone | read `client.sharing.isAvailable` first |
| `invalid_argument`, `engine_failed` | a value the API does not accept, or the engine reported an error | the message names it; an `engine_failed` that repeats is a bug report with `diagnose()` |

A report for Quran Lab: offer it once, as the core's "Telling Quran Lab" says (`ref/feedback.md`). The output
of `client.diagnose()` holds no key, audio or text, and goes with the report only after the developer read it.

## Refused

When the server refuses the key or the app (`invalid_key` for a revoked or unknown key; `server_rejected` with
`app_not_allowed`, `origin_not_allowed`, `key_type_mismatch`, `app_blocked` or `developer_not_approved`), the
SDK stops running the model and removes it from the device: at once, or when the app closes a model it has
open, and at the next start at the latest. A start without a network after the refusal does not run it either.
An install that never reaches the server keeps its model until it does. The learner's sharing choice and
unsent recordings stay. Once the server accepts the key and the app again, the model downloads again, as on a
first install (about 57 MB).

- **Never on your own idea.** Rotating, deleting or restricting a key and pausing an app cut off every install
  they touch. When the developer asks about one, say first what it does to their learners' installs, and act
  only on their yes. Rotating, deleting and pausing are the developer's, in the portal; you never do them.
- **A key's list is replaced, never added to.** `POST /v1/setup` with `bundle_ids`, `package_names`,
  `origins`, `windows_ids` or `linux_ids` sets that list as a whole. To allow an identifier, send the list as
  `GET /v1/setup` shows it with the identifier added. An identifier you leave out is refused from then on.
- **Changing keys without cutting installs off.** The developer makes a second key for the same app in the
  portal (Keys, New key, with the app's identifier), ships an update with it, and deletes the old key once the
  old key's last use stops moving on the app's Setup tab. You cannot make that key: a setup for an app that
  already has a key of that environment gets the existing key back (`"attached": true`).
- **`app_blocked`** is a paused app (the developer turns Pause app off on the app's page) or one Quran Lab
  blocked (the app's page says why; the developer writes to Quran Lab from the account that owns the app).

## Attestation required

Attestation is required for every app registered from 2026-11-23 on. Until it is set up the app's learners are
served; once it is (App Attest has proved a production install, or a signing digest is registered), the app gets the
model in production only for an attested install, and Quran Lab refuses any other with `lease_attestation_required`,
which the app's Problems tab shows with the fix. Nothing is removed from the device, and a development key's installs
are never refused for it. For an older app it is not a refusal yet, but it is strongly recommended and will soon be
required. What you do:

- Apple: add the App Attest capability (`ref/apple.md`) and test the production build on a real device.
  `GET /v1/setup/check` passes `app_attest` once App Attest has proved an install. The refusal after that comes from
  installs on a build without the capability: release the build with it to everyone.
- Android: register your signing digest (`ref/android.md`, "Signing certificates"): the SHA-256 of the Play App
  Signing key and of the upload key. `GET /v1/setup/check` says what is registered (`signing_digest`). The refusal
  after that comes from an install that is not attested, or a build signed with a key not registered: register the
  missing one. A build signed with another key runs with a development key.
