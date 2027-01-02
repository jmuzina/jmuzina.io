import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import Example, { metadata, plugin_data } from './test-fixtures/example.md';
import { tocHeadings } from '@jmuzina/renewed-orchid/heading-anchors';

// Guards the mdsvex wiring in vite.config.ts (`markdown`), which dependency updates have broken.
describe('mdsvex', () => {
	it('exposes frontmatter as metadata', () => {
		expect(metadata.title).toBe('Example post');
		// as written: posts.ts turns it into a full ISO date for the feed
		expect(metadata.date).toBe('2026-01-01');
	});

	it('adds the heading list for the table of contents', () => {
		expect(tocHeadings(plugin_data)).toEqual([
			{ depth: 2, id: 'getting-started', text: 'Getting started' }
		]);
	});

	it('renders markdown, script expressions and highlighted code', () => {
		const { body } = render(Example);
		// mdsvex syntax: *bold* and _italic_
		expect(body).toContain('<p>Some <strong>bold</strong> and <em>italic</em> text');
		expect(body).toContain('the answer is 42');
		expect(body).toMatch(/<pre class="twinkleplop language-ts"/);
		// Orchid's code.css colors these classes
		expect(body).toContain('<span class="tok keyword">const</span>');
	});

	it('links headings to their own fragment', () => {
		const { body } = render(Example);
		expect(body).toMatch(
			/<h2 id="getting-started"><a href="#getting-started" class="heading-anchor [^"]*">Getting started<span aria-hidden="true" class="[^"]*">#<\/span><\/a><\/h2>/
		);
	});
});
