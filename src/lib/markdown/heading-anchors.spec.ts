import { compile, HeadingIdError } from 'mdsvex/compile';
import { describe, expect, it } from 'vitest';
import { headingAnchors, headingSlug, slugify, tocHeadings } from './heading-anchors';

// the options vite.config.ts gives mdsvex for this plugin
const run = (markdown: string) =>
	compile(markdown, { heading_ids: { slug: headingSlug }, parse_plugins: [headingAnchors] });
// the markup, without the scripts that export what plugins left
const html = (markdown: string) => run(markdown).code.replace(/^[\s\S]*<\/script>/, '');
const ids = (markdown: string) =>
	[...html(markdown).matchAll(/<h\d id="([^"]*)"/g)].map((m) => m[1]);

describe('slugify', () => {
	it('lowercases, strips punctuation and accents, and hyphenates', () => {
		expect(slugify('Héllo, World!')).toBe('hello-world');
		expect(slugify('  Two   spaces -- and dashes ')).toBe('two-spaces-and-dashes');
		expect(slugify('`code` in a heading')).toBe('code-in-a-heading');
	});
});

describe('headingAnchors', () => {
	it('wraps heading text in a link to its own fragment, with a hidden # cue', () => {
		expect(html('## Getting started')).toMatch(
			/^<h2 id="getting-started"><a href="#getting-started" class="heading-anchor [^"]*not-prose[^"]*">Getting started<span aria-hidden="true" class="[^"]*">#<\/span><\/a><\/h2>$/
		);
	});

	it('keeps inline markup inside the link', () => {
		expect(html('## Héllo, `code`')).toMatch(
			/<h2 id="hello-code"><a [^>]*>Héllo, <code>code<\/code><span aria-hidden="true"/
		);
	});

	it('covers h2 to h6 but leaves h1 (the post title) unlinked', () => {
		const out = html('# Title\n\n###### Deep');
		expect(out).toContain('<h1 id="title">Title</h1>');
		expect(out).toContain('<h6 id="deep"><a href="#deep"');
	});

	it('finds nested headings', () => {
		expect(html('> ### Inside')).toContain('<h3 id="inside"><a href="#inside"');
	});

	it('gives repeated headings unique ids', () => {
		expect(ids('## Notes\n\n## Notes\n\n### !!')).toEqual(['notes', 'notes-1', 'section']);
	});

	it('never reuses an id, even when a suffixed one matches a later heading', () => {
		expect(ids('## Example\n\n## Example\n\n## Example 1')).toEqual([
			'example',
			'example-1',
			'example-1-1'
		]);
	});

	it('leaves a heading typed as HTML as written, and keeps clear of its id', () => {
		const out = html('<h2 id="setup">Custom</h2>\n\n## Setup');
		expect(out).toContain('<h2 id="setup">Custom</h2>');
		expect(ids('<h2 id="setup">Custom</h2>\n\n## Setup')).toEqual(['setup', 'setup-1']);
	});

	it('fails the build when a later HTML heading takes an id already given', () => {
		expect(() => html('## Setup\n\n<h2 id="setup">Other</h2>')).toThrow(HeadingIdError);
	});

	it('does not nest links: headings containing a link only get an id', () => {
		expect(html('## Why [Svelte](https://svelte.dev)')).toBe(
			'<h2 id="why-svelte">Why <a href="https://svelte.dev">Svelte</a></h2>'
		);
	});

	it('collects h2 and h3 headings (without the # cue) for the table of contents', () => {
		const { data } = run('## Intro\n\n### Detail\n\n#### Too deep\n\n## Why [it](/x)');
		expect(tocHeadings(data)).toEqual([
			{ depth: 2, id: 'intro', text: 'Intro' },
			{ depth: 3, id: 'detail', text: 'Detail' },
			{ depth: 2, id: 'why-it', text: 'Why it' }
		]);
	});

	it('gives no table of contents for a post without headings', () => {
		expect(tocHeadings(run('Just text.').data)).toEqual([]);
	});
});
