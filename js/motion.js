/* ============================================================
   UGLY — MOTION / PRINT PROOF
   GSAP + ScrollTrigger enhancement only. Content is visible
   without JavaScript, and reduced-motion users get the static
   page with no scroll-linked effects.
   ============================================================ */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduceMotion || !window.gsap || !window.ScrollTrigger) return;

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;

  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: 'power3.out', duration: 0.36 });
  ScrollTrigger.config({ ignoreMobileResize: true });

  try {
    /* The page is now safe to enhance. CSS uses this class for
       initial states, so a failure below restores the static page. */
    root.classList.add('has-motion');

    /* 01 — Registration rule
       The header's measuring edge fills with vermilion as the page
       is read. Transform only; no layout work. */
    const ruleFill = document.querySelector('.head-progress i');
    if (ruleFill) {
      gsap.set(ruleFill, { scaleX: 0, transformOrigin: 'left center' });
      gsap.to(ruleFill, {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: {
          start: 0,
          end: 'max',
          scrub: 0.15,
          invalidateOnRefresh: true
        }
      });
    }

    /* 02 — Selected work: plate fill
       Each image is revealed by a hard vertical wipe, like ink
       filling a plate. One pass only; the frame and shadow stay put. */
    gsap.utils.toArray('.work .work-card .plate img').forEach(img => {
      gsap.to(img, {
        clipPath: 'inset(0% 0 0 0)',
        duration: 0.46,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: img.closest('.work-card'),
          start: 'top 88%',
          once: true
        },
        onComplete: () => {
          /* Override the CSS start state, then remove the clip
             entirely so the plate keeps its normal shadow and paint. */
          img.style.clipPath = 'none';
        }
      });
    });

    /* 03 — About: live chapter
       The entry crossing the reading line becomes the current
       chapter, filling its registration node in vermilion. */
    gsap.utils.toArray('.record-entry').forEach(entry => {
      ScrollTrigger.create({
        trigger: entry,
        start: 'top 60%',
        end: 'bottom 60%',
        onToggle: self => entry.classList.toggle('is-current', self.isActive)
      });
    });

    /* 04 — About: proof spine
       The ruler ticks fill downward with the record's progress.
       A proxy object keeps the CSS custom property reliable. */
    const recordLine = document.querySelector('.record-line');
    if (recordLine) {
      const spine = { clip: 100 };
      gsap.to(spine, {
        clip: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: recordLine,
          start: 'top 72%',
          end: 'bottom 78%',
          scrub: 0.3,
          invalidateOnRefresh: true
        },
        onUpdate: () => {
          recordLine.style.setProperty('--spine-clip', spine.clip.toFixed(2) + '%');
        }
      });
    }

    root.classList.add('motion-ready');

    window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => ScrollTrigger.refresh());
    }
  } catch (error) {
    root.classList.remove('has-motion', 'motion-ready');
    console.warn('Motion setup skipped:', error);
  }
})();
