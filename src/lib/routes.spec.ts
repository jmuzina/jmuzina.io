import { describe, expect, it } from 'vitest';
import { getPosts } from './posts';
import { getRouteLabel, navRoutes, routes } from './routes';
import { getPagePathnames } from './sitemap';

describe('routes', () => {
	it('has an entry for every page route except blog posts', () => {
		const postPaths = new Set(getPosts().map((post) => post.path));
		const missing = getPagePathnames().filter(
			(pathname) => !(pathname in routes) && !postPaths.has(pathname)
		);
		expect(missing, 'add these pages to src/lib/routes.ts').toEqual([]);
	});

	it('labels every page and post', () => {
		for (const pathname of getPagePathnames()) expect(getRouteLabel(pathname)).toBeTruthy();
	});

	it('derives nav routes with their hrefs', () => {
		expect(navRoutes.map((route) => route.href)).toContain('/experience');
		expect(navRoutes.every((route) => route.nav)).toBe(true);
	});
});
