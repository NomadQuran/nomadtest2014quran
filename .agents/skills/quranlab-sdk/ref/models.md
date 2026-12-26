# The model the app is served: versions, channels, a pin and the response time

For the Quran Lab SDK skill (SDK 3). Fetch this when a newer model version is available for the key, or when
the developer asks about versions, channels, a pin, a model version per app version or the response time.
Nothing here is changed without the developer's yes.

An app follows a channel or is pinned to a version. A channel is a line of releases: the API lists the ones
this key may follow, least risky first, each with one line of meaning. The developer's page for it is the
docs page "Model versions and channels" (https://sdk.quranlab.ai/docs).

## Read what is served

`serving` is in `GET /v1/setup`, in `GET /v1/setup/model`, and in the answer to a `POST /v1/setup` that
changed a model setting. It is per key.

| Field | What it says |
|---|---|
| `applies_to` | whose installs this key's model settings reach: `environment`, `installs` (one sentence) and, for a production key, the `apps` it writes |
| `channel`, `channels` | the channel the key's installs are served under, and every channel this key may follow: `[{id, what, current}]` |
| `pin` | `{model, version}`, or null |
| `app_version_rules` | the rules of the key's app by app version (below): `app`, `rules` (`[{position, app_versions or builds, pin or follow, says}]`), `how`, `precedence`, `reaches`, `cannot_serve`, `takes_effect` |
| `install` | the install the answer describes: `{platform, sdk, basis}` |
| `served` | `{model, version, build, source, reason}`: `source` is the channel that supplies it, `pin` or `not_released`; `reason` is one sentence. `staged: {percent, outside}` while its release reaches only a share of installs |
| `newer` | the versions above the served one that this key may get |
| `versions[]` | every version this key may get, newest first: `version`, `status` (`newer`, `served`, `older`), `released_on` (`[{channel, rollout_percent, state}]`), `sdk` (`needed`, `install`, `ok`), `get_it` (the request bodies that get it, by channel and by pin), `guide`, `default_context`, `contexts`, `context`, `download` (`bytes`), `differs_from_served` |
| `precedence` | which setting wins, for the version and for the context |
| `change` | the three requests (channel, pin, context), `moves`, `takes_effect`, `back` |

A later session that has the stored sign-in and no setup token asks `GET /v1/assistant/updates` once
(`?key=<key id>` for one key): per key `channel`, `channels`, `pin`, `applies_to`, `served`, `install` and
`newer` (`[{version, released_on, sdk, get_it}]`), with `anything_new` and, per product, `sdk_latest`. It
changes nothing. `anything_new` false: say nothing. A newer SDK in `sdk_latest`: the core's Update mode. To
change something, get a setup token for the key first (`ref/later.md`, "Signing in without a prompt").

## Whose installs a change reaches

An install that came with a development key follows that key's own channel, pin and response time. Every
other install follows the app, which the production key writes. So a newer version is tried in this order:
the development key first, a test, then production. Recommend that order. A project with a production key
only: `POST /v1/setup/sibling` gives its development key (`ref/later.md`).

Every answer to a change carries `applies_to`: repeat its `installs` sentence to the developer, so they know
which installs moved.

## What you tell the developer

One or two plain sentences, from the answer and in its words:

- what they are served and why: `served.version` and `served.reason`;
- what is newer, and where it is released: for each channel repeat `channels[].what` as the API gives it.
  Name no channel that `channels` does not hold, and offer no version that `versions` does not hold;
- that a version still in testing can change or be withdrawn without notice;
- that going back is the same request with the earlier value, and that the app is served the earlier version
  again at its next config check, within about five minutes.

When they want more before deciding, give it from `versions[]`: what an install downloads for the version
(`download.bytes`); whether the installed SDK can read it (`sdk.ok` false: it needs `sdk.needed`, so the
core's Update mode comes first); and what differs from the served one (`differs_from_served`: `tokens`,
`heads`, `thresholds`, `contexts`, `calibration_classes`). An app with its own rules on the model's output
depends on those: say which of them differ. `GET /v1/setup/model?version=<version>` is the whole guide of a
version the app is not on yet; it changes nothing. The developer can see the same on the `settings_page` of
`GET /v1/setup/model`: give them the link.

## Before a switch: look in the app's code

The API cannot see what the app's code names, and the code wins: a version named in code
(`client.model("<version>")`) comes before the app's rules by app version, which come before the key's pin,
which comes before the channel, and a context named in code (the `context` option of `TajweedSessionOptions`,
C `TfSessionOptions`) comes before the key's.

So before any switch, search the project for a named version and a named context (ids look like `c16_l64`),
and compare a named context with the target version's `contexts[].id`:

- A context named in code that the target version does not ship fails with `invalid_argument` once the app is
  served that version. Say so before anything changes. The fix is the developer's to choose: take the name out
  of the code, so that the key's choice or the version's default applies (recommended: the docs say not to
  name a context in code), or name one the target ships. Never switch first and repair afterwards.
- A context stored on the key that the target does not ship is only left out: installs then use the version's
  default, and the stored choice holds again on a version that ships it. `versions[].context` says this before
  the switch (`stored`, `shipped`, `in_config`, `used_without_app_code`, and a `note`): read it to the developer.
- A version named in code: a change on the key does nothing for that app. Say so, and change the code only
  if the developer asks.

## Switch, after the yes

Write down the earlier values first (`serving.channel`, `serving.pin`, the key's context): going back is
sending them again.

- **A channel**: `POST /v1/setup {"tool", "key": {"channel": "<an id from serving.channels>"}}`. A channel the
  key may not follow is 403 `channel_not_allowed` with the `channels` it may: nothing was applied; tell the
  developer which ones the key may follow.
- **A pin**: `{"tool", "key": {"pin": {"model": "<serving.served.model>", "version": "<one of versions[].version>"}}}`;
  `"pin": null` unpins. Only for a reason the developer gives (one version on every install for a test, a
  version their teachers reviewed). A pin the key already has stays as it is unless the developer asks. A
  version this key cannot have is 400 `unknown_version`; the message lists the key's versions.
- The ready bodies are in `versions[].get_it` (by channel, by pin), each with a `note` where it matters:
  send one as it is, with `"tool"` added.
- **A staged release** reaches only its share of installs (`served.staged`, the `note` of `get_it`). To test a
  version on every development install, pin it on the development key.

The answer carries `serving` again. Tell the developer what it now says: `served`, the `installs` sentence of
`applies_to`, and when it takes effect (`change.takes_effect`): at each install's next config check, within
about five minutes, a development key's within a minute. Nothing is pushed to a device. An install that
moves to another version downloads that version (`download.bytes`). Then run the app (step 7) and read
`client.diagnose()`: its `model` names the version the device now holds.

## A model version per app version

When the developer wants older releases of the app to keep the model they were built for while newer
releases get a newer one ("7.0 keeps 4.0.0, 7.1 and later get 4.1.0" or "... follow the channel"), set rules
by app version. A rule is a range of the app's version (`app_versions`) or of its build number (`builds`),
`from` (inclusive) and/or `below` (exclusive), dotted numbers compared number by number (7 = 7.0 = 7.0.0;
7.10 is above 7.9), then `pin: {"version": "<x.y.z>"}` (with `"model"` when it is not the served model) or
`follow: "channel"`. The first rule that matches an install decides. Order: a version named in code, then the
first matching rule, then the pin, then the channel.

- Set them: `POST /v1/setup {"tool", "key": {"app_version_rules": [{"app_versions": {"below": "7.1"},
  "pin": {"version": "4.0.0"}}, {"app_versions": {"from": "7.1"}, "follow": "channel"}]}}`. The list is the
  app's whole list, in order, each time; `"app_version_rules": null` removes them all. A production key only:
  the rules are the app's, for every install of it (the answer's `app_version_rules.apps` names the apps the
  key wrote). A pinned version must be one of `serving.versions[].version`.
- Read the answer's `app_version_rules`: `rules[].says` is each rule in words, and `check` says for each app
  and rule whether the SDK the app registered with can be given that version (`ok` false, with `why`: those
  installs get what they would get without rules). Tell the developer both, in their words.
- What reaches an install (`reaches`): SDK 4.0.1 and later send the app's version and build with every config
  request. SDK 3.x and 4.0.0 send neither, so a rule on `app_versions` does not reach them until the app
  updates its SDK; on iOS and macOS a rule on `builds` (the app's CFBundleVersion) reaches every SDK from
  3.0.0. Say this plainly before the developer relies on a rule, and ask for the build numbers of their
  releases when the app is on Apple with an SDK before 4.0.1.
- A version a rule names that an install's SDK cannot run (released only encrypted, for SDK 4.0, asked by
  3.x; no build for that SDK) is skipped for that install, which gets what it would get without rules; Quran
  Lab records it, and the app's Setup tab shows it. A rule never takes a model away.
- The developer can see and change the same rules on the app's Setup tab, "Model version by app version",
  with what each recently seen app version gets now.

## The response time (the context)

The context is the one model setting: how often output arrives, and how much audio the model hears before
each step. Each version has its own list, `versions[].contexts`, the default first.

| Field | What it says |
|---|---|
| `id`, `default` | the context's name, and whether it is the version's default |
| `chunk_ms` | output arrives every so many milliseconds: the response time |
| `left_context_ms` | how much audio before each step the model hears |
| `meaning` | both in one sentence |
| `measured` | present when the model's makers published measurements for this context: their own names, units and definitions |

- Show the developer the version's choices as a small table: the id, the response time, what `measured`
  holds as it is given (never renamed, rounded or computed), which is the default and which is in force.
  A context without `measured`: say that no measurement is published for it, and estimate nothing.
- In force is, in this order: a context named in the app's code, the key's stored choice
  (`key.inference.context`; `versions[].context.in_config` for that version), the version's default. Look
  in the code before you say which.
- Set it: `POST /v1/setup {"tool", "key": {"inference": {"context": "<one of the version's contexts[].id>"}}}`;
  `{"key": {"inference": null}}` clears it. No new build is needed. A context the served build does not ship
  is dropped and named in `inference_dropped`; the rest of the request is kept.
- What moving to another version does to the choice is in "Before a switch", above: say it before the move.

## Refusals

| Status and code | What it means | What you do |
|---|---|---|
| 403 `channel_not_allowed`, with `channels` | this key may not follow that channel | nothing was applied: name the channels it may follow |
| 400 `unknown_version` | this key's model has no such version | use one of `versions[].version` |
| 409 `version_unreadable` | the install's SDK cannot read that version's builds | the message names the SDK to ask the guide for with `?sdk=`; the app needs that SDK first (the core's Update mode) |
| 400 `invalid_body` | a field is malformed; the message names it (for a rule: its index and field); `app_version_rules` with a development key | fix that field; set rules with the production key |
| 409 `app_not_registered` | `app_version_rules` before any app registered with the key | run the app once, then send the rules |
