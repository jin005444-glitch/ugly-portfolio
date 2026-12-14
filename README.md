# UGLY — Thomas Kadima

Portfolio site for UGLY, the solo freelance graphic design practice of Thomas Kadima.

Static site: plain HTML, CSS and JavaScript. No build step. GSAP and ScrollTrigger are
vendored locally. Publish by serving the repository root.

## Pages

- `index.html` — home
- `Work.html` — gallery and the Fresh Bite brand case study
- `About.html` — practice and biography
- `Contact.html` — contact details

## Structure

- `css/wall.css` — all styles
- `css/fonts.css` — self-hosted Panchang, Satoshi and Syncopate
- `js/script.js` — navigation, gallery lightbox, page transitions, counters
- `js/motion.js` — GSAP scroll effects and the print-proof progress rule
- `vendor/gsap/` — pinned GSAP and ScrollTrigger
- `fonts/` — type files
- `Images/` — artwork and brand assets

## Local preview

Serve the folder:

```powershell
node serve.js 5180
```

Then open <http://localhost:5180/>.

## Editing and publishing

See `EDITING.md` for where to change copy, works, images, contact details and
colours, and for the GitHub upload checklist.

## Notes

Asset versions are pinned with `?v=` query strings in the HTML. Bump the version
when changing `css/wall.css`, `js/script.js` or `js/motion.js` so browsers fetch
the new file:

```powershell
node tools/bump-versions.js 20261214a
```
