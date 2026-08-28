# Noorani Qa’idah reader completion

## Goal
Make the Noorani course use the scanned Markaz al-Furqan Qa’idah as its primary and complete lesson material, with page/cell interactions that never play mismatched Qur’an recordings.

## Work
1. Remove legacy lesson-reader dependencies from the visible course flow while keeping the existing lesson progression, notes, drills, and quiz sections available where they remain useful.
2. Keep the 39 scanned Qa’idah pages as the source of truth, with page navigation, zoom, offline caching, and admin cell correction support.
3. Make audio mapping explicit: exact verified Qa’idah recordings may play; otherwise the cell is highlight/read-along only. Do not substitute Qur’an word or ayah audio for a Qa’idah exercise.
4. Fix reader state and cache behavior so page changes, overrides, offline downloads, and playback stop cleanly without stale highlights or unavailable-audio claims.
5. Verify the app route and admin annotator entry point, then run the project build and inspect the Noorani route for runtime errors.

## Technical details
- Update the Noorani audio resolver/cache to expose only exact Qa’idah references and to report unavailable audio accurately.
- Keep generated page manifests and CDN asset pointers unchanged.
- Use existing design-system components and the app’s frosted dark theme; no new backend schema is required.
- The available Markaz al-Furqan archive item currently exposes the 39-page PDF but no accompanying audio files, so unmatched cells must remain silent until a rights-cleared, exact recording set is supplied or discovered.