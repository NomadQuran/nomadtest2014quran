# The Directory, and where an app can be had

For the Quran Lab SDK skill (SDK 3). Fetch this when the app is published, when an old Directory entry may
be this app, or when the developer wants a listing for an app that is on no store. Every call uses the
setup token.

## The rule

The Directory, https://quranlab.ai/apps, lists an app when people can actually get it:

| The app | Listed through |
|---|---|
| A phone app (iOS, Android) | its store: the App Store or Google Play |
| A web app | its own site |
| A desktop app | its store (Mac App Store, Microsoft Store, Flathub, Snap Store), or its download page or release page |
| A Linux app | any of those, and also its public source repository |

Nothing is public until the developer approves it in the portal and Quran Lab reviews it. You never
publish anything, and nothing is invented: never a guessed link, a made-up screenshot or description.

## The standard every listing meets

Since 2026-11-26 every listing has to meet one standard before the developer can submit it, whatever
store or site lists the app. `GET /v1/setup/listing/standard` answers it and, item by item, what is still
`missing` for this key's listing, with what was found (`have`). In short:

- an icon, square, at least 512 x 512 px (`POST /v1/setup/icon`; a store's icon is copied by itself);
- at least 2 screenshots of the real app (3 for a download or a phone app listed without its store), each
  at least 640 px on its short side and 1,000 px on its long side: a sharing card (1200 x 630), a banner or
  a logo is not a screenshot;
- the app's name; a description of 80 to 4,000 characters whose first paragraph, the one the Directory's
  card shows, is at most 600 characters;
- one to three categories and the languages of the app's screens;
- a link that answers: the app found on its store or its site, or for a listing without a store its first
  link;
- the app has run with a production key (that is the proof it uses Quran Lab's models);
- a desktop app does not point only to phone stores;
- a declaration with the monetisation and the two licence answers (paid features, results presented as a
  ruling). A listing without them can still be submitted, but a person reviews it; complete the
  declaration (step 9) so it does not wait.

Gather each missing item from the project and from the developer, send it, and ask again until `met` is
true. Then tell the developer to submit at https://sdk.quranlab.ai/directory.

## Where people get it

- A store link the project shows (the README, fastlane metadata): `listing.app_store_url` or
  `listing.play_store_url` in `POST /v1/setup`.
- A desktop app: ask the developer where people get it (the Flow's step 2 keeps a question for it) and
  declare that one link as `listing.download_url`. One link, the developer's own answer.
- A download page or a repository can be proven as the developer's: `POST /v1/setup/store/proof {}`
  answers one line to put in a file there, and `POST /v1/setup/store/proof/verify {}` reads it. Add the
  file to the project when the page is built from it; otherwise give the developer the line and the place.

## What Quran Lab found

`GET /v1/setup/check?mark=0` (a look: nothing is recorded) says it for each app:

- `apps[].store.availability`: `store`, `site`, `download`, `unlisted_store` or `none`.
- `apps[].store.state`: `found` (tell the developer "your app is on <store> as <name>"),
  `declared_not_verified` (a link was sent and is not confirmed yet), `no_longer_listed` (say so; change
  nothing) or `not_found`.
- `needs: "release_or_download"`: a Windows or Mac app's repository has nothing to download yet. It needs
  a release with a file, or a download page. Say exactly that under "Left for you".
- A phone app with `not_found` is not published yet: draft no listing. Tell the developer the app is
  private to their workspace until it is published, and that Quran Lab looks daily and offers the listing
  when a store lists it. An app published under another id: send its store link. Still give the app its
  face on the developer's own pages: its icon, with `POST /v1/setup/icon` (the Flow's step 9; `ref/declaration.md`,
  "The icon").

`POST /v1/setup/store/refresh {}` reads the store or the link again now: after a release, or after you
sent a link.

## Enriching the listing draft of an app people can get

`POST /v1/setup` with `listing`, provenance on every value: a plain description from the README or the
store text (no claim the project does not support, no Quran text), the links above, `web_links`, and
the icon through `POST /v1/setup/icon` (step 9), and through `POST /v1/setup/media?kind=screenshot` or `gif` real
screenshots from the project (fastlane `metadata/` and `screenshots/`, the README's images; at most 8 screenshots and
3 GIFs). Say only what the code shows:
that the app listens to recitation with TajweedFormer, offline support or accessibility only when the
code has it. Duplicates of the same app fold into one listing on the server.

- Categories: `listing.categories`, one to three of `memorisation`, `tajweed`, `tracking`, `learning`,
  `alignment`, `tools`, the main one first (`listing.category` still takes one).
- Arabic text: `listing.name_ar`, `listing.summary_ar` and `listing.description_ar`, each optional, written in
  Arabic letters. The Directory's Arabic pages show them in place of the name, summary and description. Send
  them only from the app's own Arabic text (its Arabic store listing, `fastlane/metadata/ar-SA/`, an Arabic
  README), never a translation of your own.

## An entry in the old Directory

`GET /v1/setup/claims` answers the old entries that match this developer: their Hugging Face account, their
keys, their profile links. It never matches by name, and you must not either: an entry that only has the
app's name is not this app until a proof says so. Each candidate has `confidence` (`verified` or `likely`),
its `evidence`, `proofs_available`, `suggested` (what public pages say, each value with its `source`) and
`review_reasons`.

1. Ask the developer which candidate is this project's app, showing each with its evidence in plain words.
   Claim only what they confirm: `POST /v1/setup/claims {"tool", "entry": "<id>"}`. The server decides
   with what it can verify itself; what you say about push access is never taken as proof. If the answer
   is `pending` because the app has not registered yet, claim again after its first launch.
2. A web app whose entry has a website: the answer can be `"method": "domain"` with a one-time code. Add
   the file it names (`.well-known/quranlab-verify.txt` with `file_content`) to the site's public folder,
   deploy or ask the developer to, then `POST /v1/setup/claims/verify {"tool", "claim": <claim_id>, "code"}`.
   Never put the code anywhere else.
3. `pending` with `"method": "admin"`: Quran Lab reviews it. Say so in the Summary.
4. An entry flagged `needs_review` had a machine-written name and text: replace them, never keep them.

## A phone app that will not be on its store

Only when the developer says they want it listed although it will not be on its store (sideloaded,
enterprise, TestFlight only). `GET /v1/setup/listing/standard` answers the standard and, item by item,
what is still `missing`. Gather every item from the project and from the developer; never set
`listing.no_store` on your own idea. Send them with `POST /v1/setup` (`listing`: `no_store`, `name`,
`summary`, `description`, `web_links`, `categories`, `languages`; the `declaration` with `contact_email`) and
`POST /v1/setup/icon` (the icon) and `POST /v1/setup/media` (3 screenshots of the real app). Ask again until `met` is true and say
exactly what is still missing. Then the developer submits it at https://sdk.quranlab.ai/directory; Quran
Lab reviews it and it is labelled as not on a store.

A desktop app listed through its download needs the same items before the developer can submit it (its
name, description and icon may come from the page), and sends no `no_store`.
