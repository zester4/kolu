// A web artifact is one self-contained page that the panel runs in a sandboxed frame.
// The design system below is the starting point for every page, so pages look like one
// product: the same colours, type scale, spacing and dark mode.
export const WEB_DESIGN_SYSTEM = `:root{--bg:#ffffff;--surface:#f8fafc;--fg:#0f172a;--muted:#64748b;--border:#e2e8f0;--accent:#2563eb;--accent-fg:#ffffff;--radius:12px;--shadow:0 1px 2px rgba(15,23,42,.06),0 4px 16px rgba(15,23,42,.06);--gutter:16px}
@media (min-width:768px){:root{--gutter:40px}}
@media (prefers-color-scheme:dark){:root{--bg:#0b0f17;--surface:#111827;--fg:#e5e7eb;--muted:#94a3b8;--border:#1f2937;--accent:#60a5fa;--accent-fg:#0b0f17;--shadow:none}}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--fg);font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;font-size:16px;line-height:1.6;-webkit-font-smoothing:antialiased}
body{padding:var(--gutter)}
h1{font-size:clamp(2rem,5vw,3rem);line-height:1.1;font-weight:700;letter-spacing:-.02em;margin:0 0 .5em}
h2{font-size:1.5rem;line-height:1.25;font-weight:650;letter-spacing:-.01em;margin:2.5rem 0 .75rem}
h3{font-size:1.125rem;line-height:1.35;font-weight:600;margin:1.5rem 0 .5rem}
p{margin:0 0 1em;color:var(--muted)}
.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:20px;box-shadow:var(--shadow)}
button,.btn{font:inherit;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:10px 16px;border-radius:8px;border:1px solid var(--accent);background:var(--accent);color:var(--accent-fg);cursor:pointer}
button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible,a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
input,textarea,select{font:inherit;width:100%;min-height:40px;padding:8px 12px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--fg)}
img,svg,video{max-width:100%;height:auto}
a{color:var(--accent)}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}`;

export const WEB_INSTRUCTIONS = [
  "Write one complete, self-contained web page for the request. Output only the page, with no Markdown code fence and no explanation before or after it.",
  "Start with <!DOCTYPE html>. Put styles in one <style> block and scripts in one <script> block. Do not load anything from a site other than cdnjs.cloudflare.com, do not load fonts, and do not call external APIs. Keep the data the page needs in JavaScript arrays and objects.",
  "Begin the <style> block with this design system, exactly as written, and build on its classes and variables instead of inventing new colours or sizes: " +
    WEB_DESIGN_SYSTEM.replace(/\n/g, " "),
  "Use the variables for every colour, radius and shadow. Use the type scale for headings and 16px body text. Keep spacing on a 4px grid (8, 12, 16, 24, 32, 48, 64). Use the .card class for panels, .grid for responsive card layouts and the button class for actions.",
  "Make the page look like a finished product: a clear hero or header, one accent colour, generous whitespace, aligned text, no decorative clutter, no emoji as icons. Check that it reads well at 390px wide and at 1280px wide, with no horizontal scrolling.",
  "Do not use localStorage, sessionStorage or cookies: the page runs in an isolated frame where they are unavailable.",
  'For React, load these exact scripts in the <head>, then write JSX inside <script type="text/babel">: https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js, https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js and https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.25.6/babel.min.js.',
  "For graphics, use inline SVG or a canvas. For animation, use CSS transitions or requestAnimationFrame, and respect prefers-reduced-motion. For charts, draw them with SVG. For business tools such as kanban boards, dashboards, forms, calculators and pricing pages, make them fully working with the interaction the request implies.",
].join("\n");
