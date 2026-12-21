# Editing the site

The site is plain HTML, CSS and JavaScript. There is no build step and no CMS. Edit the files directly, preview them in a browser, then upload the changed files to GitHub.

## Preview locally

From this folder:

```powershell
node serve.js 5180
```

Open <http://localhost:5180/>. Keep the terminal open while you work.

## Where things live

| File | What it controls |
| --- | --- |
| `index.html` | Home page: hero, six selected works, practice, about summary, contact call-to-action, footer |
| `Work.html` | Archive page: Fresh Bite case study and the full 42-piece lightbox archive |
| `About.html` | The eight-chapter record |
| `Contact.html` | Direct contact links and the project brief form |
| `css/wall.css` | Every visual style, colour, type size, spacing and breakpoint |
| `css/fonts.css` | Self-hosted Panchang, Satoshi and Syncopate |
| `js/script.js` | Menu, page transitions, work counts, lightbox, index view, clocks and form validation |
| `js/motion.js` | Scroll motion and the reduced-motion switch |
| `Images/` | All artwork and brand images |

## Common edits

### Change text

Open the page and search for the visible phrase. Headings are `h1`/`h2`/`h3`, paragraphs are `p`, and labels are usually `span` or `p class="eyebrow"`.

Keep the existing tags and classes. They carry the layout and the print styling.

### Add, remove or replace a work

The archive on `Work.html` is the source of truth. Each piece is one `.work-item` block:

```html
<div class="work-item">
  <button class="work-trigger" type="button" data-title="Title" data-tag="Category" aria-label="Open Title — category">
    <span class="work-media">
      <img src="Images/file.jpg" alt="Describe the work" width="1200" height="1600" loading="lazy" decoding="async">
      <span class="view" aria-hidden="true">&#8599;</span>
    </span>
    <span class="work-text"><span class="work-title">Title</span></span>
    <span class="work-open" aria-hidden="true">&#8599;</span>
  </button>
</div>
```

- Copy an existing block and change `data-title`, `data-tag`, `aria-label`, `src`, `alt`, `width` and `height`.
- Use the image's real pixel dimensions in `width` and `height`.
- The visible gallery numbers, lightbox count and the `42` on the home/about pages update automatically from the number of `.work-trigger` buttons.
- If you remove a work, also update any CV or application text that states the total.

For a looping video, keep the poster image in `.work-media`, add `data-video="Images/3d/file.mp4"` to the button, and add the `work-trigger--video` and `work-media--video` classes. The poster is what shows without JavaScript or with reduced motion; the viewer fades the loop over it and offers a Play/Pause button.

```html
<button class="work-trigger work-trigger--video" type="button" data-title="Title" data-tag="3D motion" data-video="Images/3d/file.mp4" aria-label="Open Title — 3D motion">
  <span class="work-media work-media--video">
    <img src="Images/3d/poster.jpg" alt="Describe the work" width="1920" height="1080" loading="lazy" decoding="async">
    <span class="view" aria-hidden="true">&#9654;&#xFE0E;</span>
  </span>
  <span class="work-text"><span class="work-title">Title</span></span>
  <span class="work-open" aria-hidden="true">&#8599;</span>
</button>
```

Home cards are a different, shorter block in `index.html`:

```html
<article class="work-card">
  <a href="Work.html" aria-label="Title — category. Open the work archive.">
    <span class="plate">
      <img src="Images/tex/file.jpg" alt="Describe the work" width="990" height="1400" loading="lazy" decoding="async">
    </span>
    <span class="work-meta">
      <span class="work-num">01</span>
      <h3 class="work-name">Title</h3>
    </span>
  </a>
</article>
```

Home thumbnails are cropped to a 5:7 plate, so use a portrait image where possible.

### Change contact details

The email address and phone number appear in more than one place:

- `index.html`: contact section and footer
- `Work.html`, `About.html`, `Contact.html`: menu and footer
- `Contact.html`: direct lines, form fallback and form JavaScript in `js/script.js`

Search the whole folder for `jin005444@gmail.com` and `+254 112 107 923` after changing either one. Keep the `mailto:` and `tel:` links in sync.

### Change colours or type

The palette and type stacks are at the top of `css/wall.css` in `:root`. The current palette is paper, ink, vermilion and cobalt.

Avoid adding gradients, glass effects, rounded corners, extra accent colours or decorative animation. The site is built as a print proof: hard rules, square plates and offset shadows.

### Change the About chapters

`About.html` has one `.record-trunk` introduction and eight `.record-entry` chapters. Copy a chapter block to add one, or delete a whole `.record-entry` to remove one. The centre spine is drawn by CSS and does not need markup.

## After changing CSS or JavaScript

Bump the cache version so browsers load the new file:

```powershell
node tools/bump-versions.js 20261214a
```

Use any new value; a date plus a letter is enough. The script updates `index.html`, `Work.html`, `About.html` and `Contact.html` together.

## Publishing through GitHub

The site is published from the `main` branch of `jin005444-glitch/ugly-portfolio` with GitHub Pages. There is no build step: upload the files exactly as they are.

1. Preview every page locally.
2. Bump the cache version if CSS or JavaScript changed.
3. In GitHub, open the repository and use **Add file → Upload files**.
4. Navigate into the folder you are updating before uploading, so the file path stays correct:
   - root: `index.html`, `Work.html`, `About.html`, `Contact.html`, `.nojekyll`, `EDITING.md`
   - `css/`: `wall.css`, `fonts.css`
   - `js/`: `script.js`, `motion.js`
   - `fonts/`: the font files
   - `vendor/gsap/`: `gsap.min.js`, `ScrollTrigger.min.js`
   - `Images/`: images, plus `Images/tex/` for the home thumbnails and `Images/3d/` for the 3D stills and loops
5. Use a short commit summary, for example `Update work captions`.
6. Commit directly to `main`, wait for the Pages build, then hard-refresh the live site.

Do **not** upload local QA files, screenshots, `shots/`, `art/`, `models/` or the alternate `index-classic.html` / `index-3d.html` pages.

## Keep these facts consistent

- Three years of design experience.
- 42 pieces in the archive (11 Fresh Bite tiles plus 31 gallery pieces, including two 3D motion loops).
- Game development is currently being studied, alongside the design practice.
- The CV and portfolio should state the same totals and disciplines.
