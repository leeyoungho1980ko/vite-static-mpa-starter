# Vite HTML Static Project

This is a Vite-based static HTML multi-page (MPA) development template.  
It uses `nunjucks` layout/component templates and custom routing so you can access HTML files under `src/pages` directly from URLs.

## Tech Stack

- Node.js + npm
- Vite 8
- Nunjucks (layout/include templates)
- TailwindCSS 4 (Vite plugin + generated via CLI during build)
- Static assets: `public/css`, `public/js`, `public/images`

## Directory Structure

```text
.
├─ index.html
├─ src/
│  ├─ components/
│  │  ├─ layout.html
│  │  ├─ header.html
│  │  └─ footer.html
│  ├─ pages/
│  │  └─ swiper.html
│  └─ styles/
│     └─ tailwind.css
├─ public/
│  ├─ css/
│  ├─ js/
│  └─ images/
├─ scripts/
│  └─ build-static.mjs
├─ vite.config.js
└─ dist/                         # Build output (auto-generated)
```

## Getting Started

### 1) Install

```bash
npm install
```

### 2) Run the dev server

```bash
npm run dev
```

This starts the Vite development server.

## Routing Rules (Dev Server)

The `custom-mpa-routes` middleware in `vite.config.js` maps `src/pages` to URL paths.

- `/` -> `index.html`
- `/swiper` -> `src/pages/swiper.html`
- `/swiper/` -> `src/pages/swiper.html`
- `/swiper.html` -> `src/pages/swiper.html`

In other words, both extensionless URLs and trailing-slash URLs are supported.

## Static Resource Path Rules

Use **root-absolute paths** for CSS/JS links inside pages.

- Recommended: `/css/...`, `/js/...`, `/images/...`
- Not recommended: `./css/...`, `./js/...`

Reason: On trailing-slash routes like `/swiper/`, relative paths can resolve to `/swiper/css/...` and cause 404 errors.

## Build

```bash
npm run build
```

`build` runs `scripts/build-static.mjs` (not `vite build`).

Build steps:

1. Initialize `dist`
2. Copy root `*.html` files
3. Render `src/pages/**/*.html` with Nunjucks and output to `dist`
4. Copy `public/*` into `dist`
5. Generate Tailwind CSS to `dist/css/tailwind.css`
6. Rewrite deploy paths inside HTML files

## Preview

```bash
npm run preview
```

Use this to verify the generated `dist` output locally.

## Development Notes

- Extend page templates from `src/components/layout.html`.
- Updating components triggers a full reload in the dev server.
- Since `dist` is generated output, excluding it from version control is recommended.
