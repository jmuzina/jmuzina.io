import { page } from 'vitest/browser';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Page from './+page.svelte';

it('should credit the logo designer and the design system', async () => {
	await render(Page);

	// .element() throws when nothing matches; a bare locator is always "defined"
	const href = (name: string) =>
		page.getByRole('link', { name, exact: true }).element().getAttribute('href');
	expect(href('Diana Mužina')).toBe('https://dianamuzina.com');
	expect(href('Reorchid')).toBe('https://reorchid.jmuzina.io');
});
