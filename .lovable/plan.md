# Fix Lesson Plan Tajweed First Paint

## Goal
Show lesson-plan ayah text in the saved Tajweed light or dark palette from its first visible frame, without a delayed color switch.

## Changes
- Prepare the correct QCF font palette before marking lesson text as loaded.
- In dark mode, load the dark font variant before mounting the ayah card.
- In light mode, load the light font variant before mounting the ayah card.
- Keep the existing loading placeholder visible until the selected palette is ready.
- Remove stale unused Tajweed rendering code from the lesson screen.

## Verification
- Check a cold lesson-plan open in dark mode and light mode.
- Confirm the ayah card appears once with the correct colors and does not repaint into another palette.
- Run the project’s existing type check.
