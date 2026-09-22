# Remove the Halaqa ayah-switch flicker

Keep the Halaqa card continuously painted while changing ayahs, instead of remounting its contents from full transparency.

## Changes

- Remove the keyed `animate-fade-in` wrapper that briefly exposes the empty card on every ayah change.
- Keep one stable content container and use a very short, opacity-only transition that never reaches fully transparent.
- Update the displayed ayah and its text together so the number, Arabic, transliteration, and translation cannot show mismatched frames.
- Respect reduced-motion settings by switching instantly.

## Verification

- Check rapid previous/next switching for no blank flash or stale ayah frame.
- Confirm the card keeps a stable footprint and audio controls continue working unchanged.
