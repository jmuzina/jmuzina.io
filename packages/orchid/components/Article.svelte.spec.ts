import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Article from './Article.svelte';

const snippet = (html: string) => createRawSnippet(() => ({ render: () => html }));
const header = snippet('<h1>Title</h1>');
const children = snippet(
	'<div><h2 id="one">One</h2><h3 id="detail">Detail</h3><h2 id="two">Two</h2></div>'
);
const headings = [
	{ depth: 2, id: 'one', text: 'One' },
	{ depth: 3, id: 'detail', text: 'Detail' },
	{ depth: 2, id: 'two', text: 'Two' }
];

describe('Article.svelte', () => {
	it('lists every heading in both contents lists', async () => {
		const { container } = await render(Article, { header, children, headings });
		const lists = [...container.querySelectorAll('[data-toc]')];
		expect(lists).toHaveLength(2);
		for (const list of lists) {
			const links = [...list.querySelectorAll('a')].map((a) => a.getAttribute('href'));
			expect(links).toEqual(['#one', '#detail', '#two']);
		}
	});

	it('has no contents list for a single heading, or when none are passed', async () => {
		const one = await render(Article, { header, children, headings: headings.slice(0, 1) });
		expect(one.container.querySelector('[data-toc]')).toBeNull();
		const none = await render(Article, { header, children });
		expect(none.container.querySelector('[data-toc]')).toBeNull();
	});

	it('shows a footer only when given one', async () => {
		const without = await render(Article, { header, children });
		expect(without.container.querySelector('footer')).toBeNull();
		const footer = snippet('<p>After</p>');
		const withFooter = await render(Article, { header, children, footer });
		expect(withFooter.container.querySelector('footer')?.textContent?.trim()).toBe('After');
	});
});
