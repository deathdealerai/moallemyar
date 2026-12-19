# Moallemyar UI guidelines

- Treat this as an Expo React Native app targeting Android, iOS, and web. Keep UI changes compatible with all supported platforms.
- Preserve Persian-first content and correct right-to-left layout. Check mixed Persian/Latin text, numbers, and icons for directionality.
- Reuse the existing components, spacing, colors, typography, and interaction patterns before introducing new ones. Avoid adding UI dependencies unless the task needs them.
- Design for small screens and accessible touch targets; retain readable contrast, clear focus/pressed states, and meaningful labels.
- Keep student and family information private in screenshots, previews, and shared UI.
- For visual changes, run the relevant typecheck and tests. For web UI changes, run `npm run build:web`, `npm run test:web:smoke`, and `npm run test:e2e` when available.
- Do not claim a visual or native-device check unless it was actually performed.
