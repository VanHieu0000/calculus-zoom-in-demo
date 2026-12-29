# Zoom In: calculus practice concept demo

Zoom in far enough on any smooth curve and it becomes a straight line. This demo treats student mistakes the same way: zoom in on a wrong answer until one simple misconception is left.

Live: https://vanhieu0000.github.io/calculus-zoom-in-demo/

## What works
- **Diagnostic practice:** 20 calculus questions. Each distractor is tied to a misconception. Eight are chosen per session by expected information gain.
- **Engine** (`js/engine.js`): one probability per misconception, updated with Bayes' rule after each answer. A misconception is named at 75%.
- **Class view:** 3D landscape and heatmap of 36 invented students, plus your own live result.

## Limits
- Runs in the browser only. No accounts, server or database.
- Engine parameters are set by hand, not fitted from student data.
- Class data is generated sample data.

## Run
```
npm install
npm test        # engine tests and a numerical check of the answer options
npm run build
python -m http.server 8000
```

## Credits
Video and stills: Mixkit (Mixkit License). Libraries: three.js, KaTeX, Lenis. Fonts: Instrument Sans, STIX Two Text (OFL).
