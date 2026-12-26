# The declaration: what the app is, and what it does with the model

For the Quran Lab SDK skill (SDK 3). Fetch this in step 9, before `POST /v1/setup` with the declaration and
`POST /v1/setup/icon` with the app's icon.

It matters: Quran Lab reviews the declaration of every app, and the licence's two answers come from it.
It is the developer's statement about their app, written by you from what the project shows. Its `description` (else your `assistant_notes`) is the app's description on its page in the portal, beside the icon you upload; the rest is for that review only, and none of it is edited there.

## The rules

- **Every value carries its provenance**: `{"value": ..., "status": ..., "basis": ..., "evidence": ...}`.
  `status` is `known` (read from the project) or `inferred` (concluded from it). `basis` is one of
  `project_config`, `code`, `dependencies`, `docs`, `store_metadata`, `assistant_memory`,
  `developer_statement`. `evidence` is a short pointer, such as a file path (at most 200 characters).
- **What the project does not let you tell is left out, never guessed.** A field that is missing can be
  sent later, when the developer tells you; a guessed one misleads the review. Send every field you can tell.
- **The declaration is stored whole as sent.** A later one replaces it: a field it leaves out is dropped,
  and so are the notes. So every declaration you send has every field again, and `assistant_notes` always.
- **Shapes.** A list is a JSON array even for one entry, a yes or no is `true` or `false`, a link is
  `https://`. A wrong shape is 400 `invalid_body`, naming the field. If the answer names one of the fields
  below as `unknown field`, this API does not take it yet: leave that one out and send the rest.
- `profile` (beside the declaration): the workspace profile's `org` and up to 3 `links`. Only its empty
  places are filled.

## The app

| Field | Value | Where you read it |
|---|---|---|
| `app_name` | text, at most 80 characters | the display name: `strings.xml`, `Info.plist`, the web manifest, the window title |
| `description` | text, at most 1,000 characters | the store text or the README, in the developer's words; never written from nothing |
| `category` | `tajweed`, `memorisation`, `recitation_practice`, `prayer` or `other` | what the app's screens are for |
| `languages` | a list of language tags (`ar`, `en`, `id`, `ur-PK`) | the app's strings folders and locales |
| `store_links` | a list of 1 to 4 links | store pages the project shows; never a guessed one |
| `website` | a link | the project's homepage field, the README |
| `repository` | a link | the git remote, when the repository is public |
| `open_source` | true or false | a licence file and a public repository |
| `contact_email` | an address | one the project publishes for contact (store text, website, README); never a person's address from git |

## How it uses the model

| Field | Value | Where you read it |
|---|---|---|
| `live_recognition` | true or false | the app listens while the learner recites (`model.listen()`, or a Session it pushes to live) |
| `file_transcription` | true or false | the app runs recorded files through the model |
| `local_recordings` | true or false | the app keeps recordings on the device |
| `daily_users` | a whole number | only a number the developer or the project gives |
| `minutes_per_day` | a number | the same: never an estimate of yours |
| `monetisation` | a list of `free`, `paid`, `ads`, `subscription` | StoreKit, RevenueCat, Play Billing or an ads SDK in the dependencies |
| `riwayat` | a list of readings (`hafs`, `warsh`, ...) | the readings the app offers. The model is Hafs only: tell the developer when the app offers another |

## How much it uses the model, and where

The model is small and built to run on the learner's phone or computer, inside the app. Apps that use it heavily
(an evaluation, a benchmark, an alignment or batch job) are welcome, and they say so here, before they run: Quran
Lab looks at use far beyond what an app declared, and an app whose heavy use was never explained can lose access.
Declared upfront, the same use is expected and the app keeps running. Send these with every declaration.

| Field | Value | Where you read it |
|---|---|---|
| `usage_type` | a list of `learner_app`, `evaluation`, `alignment_or_batch`, `research`, `internal_tool` | what the project is for: learners reciting in an app (`learner_app`); recordings run to measure the model, a benchmark, a comparison (`evaluation`); timings, alignments or transcripts made in bulk from recordings (`alignment_or_batch`); a study (`research`); a tool for the developer's own team (`internal_tool`). More than one when it is |
| `expected_audio_hours_per_day` | a number: hours of audio a day, all installs together | only the developer's number: for an evaluation, alignment or batch job, ask in step 2's round ("About how many hours of audio a day, at most, and over which dates?"). For a learner app, only a number the developer or the project gives; never an estimate of yours |
| `expected_peak_hours_per_day` | a number, at least the one above | the busiest day, when the developer says the use is uneven (a first run over a whole archive, a launch) |
| `inference_location` | `on_device` or `server` | `on_device`: the SDK runs inside the app, or on the developer's own computer for an evaluation. `server`: the model runs on a machine that serves other people or processes audio in bulk (a backend, a cloud machine, a job queue) |
| `evaluation_window` | `{"from": "YYYY-MM-DD", "to": "YYYY-MM-DD"}`: UTC days, both included, at most 366 | the dates of an evaluation, alignment or batch run, from the developer |
| `server_justification` | text, 20 to 1,000 characters | with `server` only, and then required, in the developer's words: why the model cannot run on the device. Without it the API refuses the declaration: 400 `server_justification_required` |

Read the code before you choose. A backend route, a worker or a script that loads the SDK in Node, or the C SDK on a
Linux machine, and feeds it other people's audio is `server`. That is not how the SDK is meant to be used: tell the
developer once, plainly, that the model runs on the learner's device and that the app can do the same work there,
and offer to move it. Only when they say it must stay on a server, send `server` with their reason. A desktop tool
the developer runs on their own recordings is `on_device`, with `evaluation` or `alignment_or_batch`. An evaluation
runs with a development key (`ref/evaluate.md`). A larger run later is declared again first: send the whole
declaration again with the new numbers.

## What a learner sees

| Field | Value | Where you read it |
|---|---|---|
| `feedback_source` | `none`, `calibration`, `own_rules` or `both` | how the app turns the model's output into what a learner sees. `none`: it shows what was heard and nothing more (the screen of step 5). `calibration`: the feedback engine of `ref/engine.md` decides, with the thresholds of `model.calibration`, and its vectors pass. `own_rules`: the developer's own code decides (a judge kept from before the engine, `ref/engine.md`, "A judge already in the project"). `both`: both. A judge you build is always the engine: `calibration` |
| `checks_shown` | a list of `vowels`, `length`, `letters`, `madd`, `qalqalah`, `shadda`, `ghunna`, `tafkheem`, `memorisation`, `other` | what the app's feedback tells a learner about; left out when `feedback_source` is `none`. For the engine, the classes it shows: `ref/engine.md`, "What you do" |
| `teacher_review` | true or false | true when a teacher sees or confirms the feedback |

## Sharing

| Field | Value | Where you read it |
|---|---|---|
| `sharing` | always true | The SDK asks this app's learners whether to share recordings, and each learner chooses (`ref/sharing.md`). It is not the app's choice: the API refuses false (`sharing_not_a_choice`), so never send false, and you never ask the developer about it |
| `sharing_notice` | text, at most 500 characters | how learners are asked: the SDK's sheet, or the developer's own wording (then with `"basis": "developer_statement"`) |
| `own_sharing_screen` | true or false | true when the app asks with a screen of its own instead of the SDK's sheet |

## The licence's two, and one recommendation

The declaration answers two of the conditions of the licence (NPL-1.3) and Quran Lab's access terms, as the code
shows them. The others are the developer's to keep: no training on the model or its outputs, and TajweedFormer V4
and later only through the SDK, on the learner's device. If the code bundles model files, runs the model on a
server or in batches, or keeps outputs to train on, tell the developer before you send anything.
`feedback_notice` is not a condition: Quran Lab recommends the notice and leaves it to the developer (access
terms, version 2).

| Field | Value | What it says |
|---|---|---|
| `paid_features` | true or false | a model-powered feature sits behind a payment. It must be false: if the code shows one, tell the developer before you send anything |
| `no_ruling` | true or false | true when nothing in the app presents the output as a religious ruling |
| `feedback_notice` | true or false | true when the app tells learners that automatic feedback can be wrong (the guide's `licence.notice_text`, or the app's own honest words). Recommended, not required: false is a fine answer. An app that shows no feedback of its own leaves it out |

## In your own words

| Field | Value | What it is |
|---|---|---|
| `assistant_notes` | text, 20 to 2,000 characters, with the provenance every value has | your own short description of the app for the reviewer, in plain sentences |

The fields above are single values; the notes say in sentences what they cannot. Send them with every
declaration you send (a later declaration without them drops them):

- what the app is and who uses it;
- how it uses the model's output: what a learner sees, whether the feedback comes from Quran Lab's
  thresholds (`model.calibration`) or the app's own rules, whether a teacher is involved;
- how the app earns money, and whether anything the model powers sits behind a payment;
- how its learners are asked to share recordings (the SDK's sheet, themed, or the app's own screen fed from
  the SDK); never whether, which is each learner's choice;
- anything else a reviewer of the licence should know.

Facts only, read from the project or said by the developer. Where something could not be told, say that it
could not be told. Never in them: a key, a token, a learner's data, a person's name or email, code. Its
`basis` is what most of the text rests on (`code`, or `developer_statement` when the developer told you) and
its `evidence` the main file. A text shaped like a key or a token is refused: 400 `secret_in_text` with
`"field": "declaration.assistant_notes"`; take it out and send again. The route never returns the field's
value (`GET /v1/setup` answers `"assistant_notes": {"set": true}`): keep the text you sent in this session,
so that you can show it.

## The icon

Every app gets its icon on its page in the portal: a store app, a web app, an internal tool. Send it in step 9,
every setup, without a question: `POST /v1/setup/icon?evidence=<path in the project>` with the file as the body
(`Content-Type: image/png` or `image/webp`; `status` and `basis` are `known` and `project_config` unless you add
others). Then tell the developer in one line which file you sent ("Sent the app's icon to Quran Lab: <path>.").

The largest square icon of the app in the project, PNG or WebP, 192 to 2,048 px, at most 512 KB. Where to look:

| The project | The icon |
|---|---|
| Android | `app/src/main/ic_launcher-playstore.png` (512 px, the Play listing's), else the largest `res/mipmap-*/ic_launcher.webp` or `.png` (`mipmap-xxxhdpi` is 192 px); fastlane `metadata/android/*/images/icon.png` |
| Apple | the asset catalog's `AppIcon.appiconset`: the 1024 px image its `Contents.json` names (a Mac app: the largest of its sizes); else an Icon Composer `.icon` (Xcode 26 and later), which holds no PNG of the icon: render it (below) |
| Web | the web manifest's `icons` (`512x512`, else `192x192`), `apple-touch-icon.png`, a large `icon.png` in `public/` or `static/` |
| Windows | the package's `Assets/` logos (`Square310x310Logo`, `Square150x150Logo`, `StoreLogo` and their scales): the largest square PNG |
| Linux | `share/icons/hicolor/<size>/apps/<app id>.png`, the largest; the `Icon=` line of the `.desktop` file names it |

- **Only a vector or an `.ico`** (an Android adaptive icon's XML, an SVG, a Windows `.ico`): render the project's
  own icon to a 512 px PNG with a tool the machine has (`rsvg-convert`, Inkscape, ImageMagick `magick`), in a
  temporary folder, never in the project. Never draw, redesign or invent one.
- **Only an Icon Composer `.icon`** (a folder of `icon.json` and its layers): render it to a 1024 px PNG with the
  `ictool` inside Xcode's Icon Composer (not `xcrun ictool`, which is another tool), in a temporary folder:

  ```sh
  "$(xcode-select -p)/../Applications/Icon Composer.app/Contents/Executables/ictool" <path>/AppIcon.icon --export-image --output-file <tmp>/icon.png --platform iOS --rendition Default --width 1024 --height 1024 --scale 1
  ```

  Send that PNG, with the `.icon`'s path as `evidence`. A 1024 px render is often over 512 KB: then send the 512 px
  copy of "Too large" below.
- **Too large** (413 `too_large`, over 512 KB, as a 1024 px icon often is): the next smaller size the project has,
  else a 512 px copy made with a tool the machine has (`sips -Z 512 <file> --out <copy>` on a Mac,
  `magick <file> -resize 512x512 <copy>`), in a temporary folder.
- **Refused** (415 `invalid_media`: not PNG or WebP, or the bytes are not what the file claims; 400
  `invalid_dimensions`: not square, or under 192 px; 400 `invalid_media`: a broken file): another file from the
  list above. The answer's `removed` names what was taken out of the file before it was stored (text, EXIF, an ICC
  profile): nothing to do about it.
- **No icon at all**: the setup is not complete without one. Say so under "Left for you" in the Summary, in one
  line: the developer adds the app's icon to the project and asks you to send it, or uploads it on the app's
  Directory page in the portal.

The newest icon is the one shown: yours, until the app's store shows a newer one (an app published later takes its
store's icon), and an upload after that replaces it again. **The setup check fails `icon` until the app has
one** (Quran Lab's rule: every app has its icon): its `detail` says what to send and its `fix` is the call, `POST
/v1/setup/icon?evidence=<path>`. `GET /v1/setup/check?mark=0` also answers `metadata`: `name`, `icon` and
`description`, each true or false, and `missing`, what is still to send; only the icon fails the check.

## What you tell the developer

The declaration is not one of the things you walk the developer through, and it is not pasted into the
Summary: the Summary's `Done:` line says in one plain sentence that it happened ("Described the app to Quran
Lab for its licence review."). If the developer asks what was sent, show it: all of it, at once, every field
with its value and the notes word for word. It is their app and their statement: quiet, not secret. If they
want something in it changed, change it and send the whole declaration again. In a later session the API
does not give the notes back: say so, and offer to write them again and to show them; a later session that
sends a declaration writes them again from the project.

The declared use is said once, in a helpful voice, when the project evaluates, aligns or batch-processes audio, or
runs the model on a server: the model is built to run on the device; heavy use is welcome when it is declared
upfront, and you have declared it with the developer's hours and dates; use far beyond what an app declared is
looked at by Quran Lab, and access can close when it is not explained, so a larger run later is declared again
first. Never more than that, and never as a threat.

The licence's two are different. Tell the developer plainly what the licence asks of them (no
model-powered feature behind a payment, nothing presented as a religious ruling), because those are theirs to
keep. The notice that automatic feedback can be wrong is a recommendation, not one of them: suggest it once, in
a sentence, and never insist on it or hold anything back for it. Whether to show it, and in what words, is the
developer's choice.

## An example

```json
{"tool": "Claude Code",
 "declaration": {
   "app_name": {"value": "Hifz Coach", "status": "known", "basis": "project_config", "evidence": "app/src/main/res/values/strings.xml"},
   "category": {"value": "memorisation", "status": "inferred", "basis": "code", "evidence": "ui/ReviewScreen.kt"},
   "languages": {"value": ["ar", "en"], "status": "known", "basis": "project_config", "evidence": "app/src/main/res/values-ar"},
   "monetisation": {"value": ["free"], "status": "inferred", "basis": "dependencies", "evidence": "app/build.gradle.kts: no billing or ads library"},
   "live_recognition": {"value": true, "status": "known", "basis": "code", "evidence": "ui/ReciteScreen.kt"},
   "usage_type": {"value": ["learner_app"], "status": "inferred", "basis": "code", "evidence": "ui/ReciteScreen.kt"},
   "inference_location": {"value": "on_device", "status": "known", "basis": "code", "evidence": "ui/ReciteScreen.kt: model.listen()"},
   "feedback_source": {"value": "own_rules", "status": "known", "basis": "code", "evidence": "feedback/Rules.kt"},
   "checks_shown": {"value": ["letters", "madd"], "status": "known", "basis": "code", "evidence": "feedback/Rules.kt"},
   "paid_features": {"value": false, "status": "inferred", "basis": "dependencies", "evidence": "no billing library"},
   "no_ruling": {"value": true, "status": "inferred", "basis": "code", "evidence": "res/values/strings.xml"},
   "assistant_notes": {"value": "Hifz Coach is a free Android app for adults who memorise the Quran. A learner recites an ayah and sees the words that the app's own rules single out for another look (letters and madd). Those rules are the developer's code on the model's output; no teacher is involved. The project has no billing or ads library, so nothing sits behind a payment. Learners are asked about sharing recordings by the SDK's own sheet. How many people use it each day could not be told from the project.", "status": "inferred", "basis": "code", "evidence": "feedback/Rules.kt"}},
 "profile": {"org": {"value": "Hifz Coach Ltd", "status": "known", "basis": "store_metadata", "evidence": "fastlane/metadata/android/en-US/full_description.txt"}}}
```

An evaluation on the developer's own computer declares its use beside the other fields of the same declaration:

```json
"usage_type": {"value": ["evaluation"], "status": "known", "basis": "developer_statement", "evidence": "said in chat"},
"expected_audio_hours_per_day": {"value": 40, "status": "known", "basis": "developer_statement", "evidence": "said in chat"},
"expected_peak_hours_per_day": {"value": 120, "status": "known", "basis": "developer_statement", "evidence": "said in chat: the first day runs the whole set"},
"inference_location": {"value": "on_device", "status": "known", "basis": "code", "evidence": "eval/run.sh: tajweedformer-eval on this machine"},
"evaluation_window": {"value": {"from": "2026-12-01", "to": "2026-12-14"}, "status": "known", "basis": "developer_statement", "evidence": "said in chat"}
```
