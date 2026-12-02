# Browser support policy (AUD-051)

Matrix approved by the owner on 1 December 2026.

| Platform | Supported |
|---|---|
| Chrome, Edge, Firefox, Safari (desktop) | last 2 versions |
| Safari on iPhone and iPad | 16 and later |
| Chrome on Android | last 2 versions |

Supported means: a defect there is fixed. Other browsers are not tested and get no fixes.

## Known limits

- Tailwind CSS 4 states a floor of Safari 16.4, Chrome 111 and Firefox 128. iOS 16.0 to 16.3 is inside the approved matrix but below that
  floor; it has not been tested on a device. Either test it, or raise the matrix to iOS 16.4.
- Every browser in the matrix supports `oklch()`.

## Older browsers: colour fallback

Browsers without `oklch()` get the sRGB copy of the light theme in `src/styles/tokens-fallback.css`, applied through
`@supports not (color: oklch(0 0 0))`. The aim is legible, not identical:

- the workspace brand colour and the dark theme are not applied (default blue, light);
- status chips lose their tinted fill and the brand hue picker shows no swatches;
- browsers too old for CSS cascade layers (before Chrome 99, Safari 15.4, Firefox 97) show largely unstyled HTML.

The fallback is generated from `tokens.css`. After changing a colour there, update the copy; `src/styles/__tests__/oklch-fallback.test.ts`
fails and shows the expected values until it matches.
