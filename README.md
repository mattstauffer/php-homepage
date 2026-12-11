# PHP.net homepage concept

Design by Jack McDade of Statamic.

Notes from Jack:
This concept gives the homepage a new story while keeping it visibly connected to the [approved PHP 8.5 release page](https://www.php.net/releases/8.5/en.php). These are the clearest points of continuity to show the committee.

## What carries over

- **PHP identity:** The familiar PHP wordmark, violet accents, and prominent version number remain central to the design.
- **Header conventions:** Downloads, Documentation, language selection, search, and a light/dark toggle retain the release page’s familiar navigation pattern.
- **The footer:** The PHP 8.5 footer is preserved as a whole, apart from its design-contest credit.
- **Card language:** Rounded cards, fine borders, generous padding, and little to no visible shadow follow the release page’s restrained approach. The small floating logo badges are a deliberate accent, not a new treatment for every card.
- **Texture and geometry:** Faint repeating patterns and understated technical details continue the release page’s background language. The new circuit texture uses [Hero Patterns](https://heropatterns.com/); it is not the same pattern used on the release page.
- **Icons and SVGs:** The PHP 8.5 feature icons follow the approved page directly. Other small interface icons use [Heroicons](https://heroicons.com/) and keep the same simple outline feel.
- **Type hierarchy:** Both pages use strong sans-serif headings, readable body copy, and monospace for code. This concept uses Inter Variable and IBM Plex Mono, while the release page uses a system sans stack. The visual difference is small; the homepage could use the same system sans with minimal layout changes if preferred.
- **Color and controls:** Violet primary actions, quiet secondary links, rounded controls, and light and dark themes keep the interface in the same visual family.
- **Release content:** URI Extension, Pipe Operator, and Clone With retain the approved names, descriptions, and icon ideas, with a link to the complete PHP 8.5 page.
- **Paths into PHP.net:** The homepage continues to send readers to the existing downloads, documentation, release, community, and Foundation destinations.

## What the homepage adds

The new content explains PHP’s role across the web, shows its package ecosystem, and gives visitors clear next steps. A larger hero illustration, interactive code editor, Foundation callout, and small release timeline extend the approved visual language for the broader job of a homepage.

## Source

`snapshot.html` and everything under `styles/`, `js/`, `fonts/`, and `images/` are a snapshot of the homepage in [web-php](https://github.com/php/web-php), rendered from `public/index.php`. The CSS, JS, fonts, and images are byte-for-byte copies. The HTML matches the rendered output exactly, except for URLs: the `<base>` tag is removed, `/cached.php?...&f=X` asset URLs point straight at `/X`, and page links point at `https://www.php.net/`.
The other pages using the redesign (`downloads.php`, `get-involved.php`, and `support.php`) are snapshotted the same way into `pages/`, and served by the matching `.php` files in the repo root. Links between the snapshotted pages (and the homepage) stay local; every other link points at php.net. They're static, so the Downloads page always shows the instructions web-php rendered at sync time (Linux / Debian / default version), whatever you pick in its form.

To refresh the snapshot from a local web-php checkout (defaults to `../web-php`):

```sh
bin/sync-from-web-php [path/to/web-php]
```

## Variants

`?variant=NAME` serves `variants/NAME/snapshot.html` instead of the main snapshot, so a second web-php branch can be previewed before it's merged. Each variant has its own copy of every asset, and the asset URLs in its HTML and CSS point at `/variants/NAME/`. It works alongside `?theme=dark` and `?brand=old`. On the other pages, a variant without its own copy of that page falls back to the main one. Links between the local pages keep `?variant`, `?brand`, and `?theme`, so you can click around a variant.

- `?variant=blue`: the `mes/front-page-blue` branch, which leans bluer, like the current php.net (blue header bar, navy dark mode, purple hero wash). Its Downloads, Get Involved, and Help pages come from `mes/front-page-other-page` with the blue commit applied on top, plus `content.css` ported to that branch's renamed color tokens (`--accent`/`--accent-hover` for buttons, `--accent-fg` for purple text and strokes, `--tint` for soft fills).
- `?variant=stickynav`: the `mes/front-page-sticky-nav` branch, which makes the header sticky on wide screens, hiding it as you scroll down and bringing it back as you scroll up. Only the homepage: that branch isn't built on `mes/front-page-other-page`, so its other pages still have the old design, and they were removed after syncing (along with the assets only they used) to fall back to the main ones.
- `?variant=stickynav2`: the same branch with uncommitted changes from 2026-12-11, where the header moves with the scroll like a phone's address bar (scrolling down pushes it up out of view a pixel at a time, scrolling up pulls it back) instead of sliding away all at once. Homepage only, for the same reason.

To refresh a variant, check out its branch in web-php and run:

```sh
bin/sync-from-web-php --variant blue [path/to/web-php]
```

## Viewing

The CSS and JS use root-relative paths, so serve the repo from a web root rather than opening `snapshot.html` directly:

```sh
php -S localhost:8000
```

Search doesn't work in the snapshot, because it loads its index from a PHP endpoint on php.net.

## Dark mode without JavaScript

`index.php` serves `snapshot.html` unchanged, except that `?theme=dark` adds `class="dark"` to the `<html>` tag. That lets tools that don't run JavaScript, like WebAIM's WAVE, check the dark theme. In a normal browser, `js/site-header.js` then reapplies your saved or system theme, so use the theme toggle there instead.

## php.net purple

`?brand=old` swaps our purple (`#6b4cda`) for the blue-purple on the current php.net homepage (`#4F5B93`, or `rgb(79, 91, 147)`). `index.php` adds a small `<style>` block that overrides the `--brand` and `--brand-strong` tokens. It uses the same color in dark mode. It works alongside `?theme=dark`, e.g. `/?brand=old&theme=dark`.