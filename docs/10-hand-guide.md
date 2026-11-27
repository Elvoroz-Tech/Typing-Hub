# 10 · Hand guide (finger guidance)

File: `src/components/typing/HandGuide.tsx` · layout data: `src/data/keyboard.ts` · styles: `src/styles/hands.css`.

## What it shows
| Feature | Behaviour |
|---|---|
| Finger zones | Each key is tinted with its finger's colour (toggle "Finger colours") |
| Home row | Home keys outlined in their finger colour; tactile bumps on F and J |
| Target key | Marigold, pulsing |
| Reach animation | Translucent hands rest on the home row; the correct finger **lights up in its zone colour and physically stretches to the target key** (rAF-animated fingertip), with a dashed reach line from home to target |
| Shift | Shift key highlighted and the **opposite hand's little finger** moves to it |
| Look-ahead | The key after next has a dashed "ghost" outline |
| Mistake feedback | A wrong keystroke flashes the expected key red with a small shake |
| Key presses | Physical presses depress the matching key cap |
| Hint text | e.g. "Left ring finger — reach up and stretch left, hold right Shift with the other little finger" |
| Hindi | Inscript layout with Devanagari legends (normal + shift) and small English legends; every Devanagari code point maps to its key (including Devanagari digits and nukta letters) |
| Heatmap mode | Used on results/analytics: keys tinted by how often you missed them |
| Mobile | Hands hidden below 600 px (too small to read); the keyboard stays |
| Accessibility | `figcaption` hint is `aria-live`; reduced-motion users get instant moves and no pulsing |

## How it works
Keyboard geometry is defined in key units (`KEYS` with x, y, width, finger). The SVG uses 10 units per key, so positions are exact at any size. Knuckle anchors are derived from home-key positions; fingertips animate toward goals with a lerp each frame (CSS can't transition SVG line endpoints). `keyForChar(char, layout)` maps a character to `{code, shift}`; `describeReach()` turns the vertical/horizontal delta from the home key into words.

## Extending
* Add a layout (e.g. Remington GAIL) by adding a map like `INSCRIPT` and a `GuideLayout` value.
* Finger colours: `FINGER_COLORS` in `keyboard.ts`.
