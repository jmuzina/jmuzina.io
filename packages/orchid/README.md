# Orchid

The design system behind [jmuzina.io](https://jmuzina.io): its theme, base styles and page
components, for my own projects. It is private and not published to npm.

Orchid knows nothing about the site. Names, routes and logos are passed in, and ESLint fails
an import from the site's code.

## Requirements

- SvelteKit with `csr = false`. See [Behavior](#behavior) for why.
- Tailwind CSS 4 through `@tailwindcss/vite`.
- The packages under `peerDependencies` in [`package.json`](package.json).

## Setup

List `@jmuzina/orchid` in the project's `package.json`. The Svelte Vite plugin finds packages
with components there.

Set the theme on `<html>` in `app.html`:

```html
<html data-theme="renewed-orchid" lang="en"></html>
```

Import the styles in the project's stylesheet. They include Tailwind and Skeleton.

```css
@import '@jmuzina/orchid/styles.css';
/* Line lengths and paragraph spacing for pages people read. Leave it out of an app. */
@import '@jmuzina/orchid/reading.css';
```

## Components

```svelte
<PageShell>
	{#snippet header()}
		<Navigation brand="My site" {items} pathname={page.url.pathname} />
	{/snippet}
	<Breadcrumbs crumbs={buildBreadcrumbs(page.url.pathname, getLabel)} />
	{@render children()}
	{#snippet footer()}...{/snippet}
</PageShell>
```

| Component     | What it is                                                                       |
| ------------- | -------------------------------------------------------------------------------- |
| `PageShell`   | skip link, header, main and footer; also opens a shared `#section` link in place |
| `Navigation`  | site name, optional `logo`, and links that fold into a menu on small screens     |
| `Breadcrumbs` | the trail to a nested page, or nothing when `crumbs` is empty                    |
| `Article`     | a post with a `header`, an optional `footer` and an "On this page" list          |

`Article` shows its list when it gets two or more `headings`. They come from the
`headingAnchors` mdsvex plugin, which also turns each heading into a link to itself:

```ts
import { headingAnchors, headingSlug } from '@jmuzina/orchid/heading-anchors';

mdsvex({ heading_ids: { slug: headingSlug }, parse_plugins: [headingAnchors] });
```

Pass `tocHeadings(plugin_data)`, from the same module, as `headings`.

## Behavior

- **Pages work without JavaScript.** `PageShell` adds a `js` class to `<html>` before first
  paint. Use the `js:` variant to hide what only makes sense with scripts.
- **Scripts expect a full page load.** They are inline, and their listeners last as long as the
  document. With client-side routing they would pile up from page to page.
- **Use each component once per page.** The scripts find their elements by fixed ids, such as
  `nav-toggle` and `main-content`.
- **Escape closes a menu only while focus is inside it**, then returns focus to its toggle.
- **Sticky and fixed UI is gated with `tall:`**, so it never fills a short or zoomed screen.
- **Every control shows the same focus ring.** Links get it by default; elsewhere use the
  `focus-ring` utility.

## Testing

`@jmuzina/orchid/testing/contrast` exports `findStateContrastFailures(page, cdp)` for
Playwright. It measures the contrast of links and controls when hovered, visited and focused,
which axe doesn't check. It needs Chromium.

## Plain JavaScript files

`heading-anchors.js` and `contrast.js` are JavaScript with JSDoc types because Node loads them
directly, and Node won't strip types from files in `node_modules`. When you change what they
export, update the `.d.ts` file beside them.
