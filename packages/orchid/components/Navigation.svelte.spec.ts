import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Navigation from './Navigation.svelte';

const items = [
	{ href: '/experience', label: 'Experience' },
	{ href: '/blog', label: 'Blog' }
];
const renderAt = (pathname = '/') => render(Navigation, { brand: 'Site name', items, pathname });

// csr is disabled, so the toggle is an inline script. Svelte runs it on mount, but the test page
// has no `js` class and the script's document listeners outlive each test, so replay the rendered
// markup in a same-origin iframe with the class PageShell sets.
async function mountInFrame() {
	const { container } = await renderAt();
	const frame = document.createElement('iframe');
	const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
	frame.srcdoc = `<html class="js"><body>${container.innerHTML}<button id="outside">elsewhere</button></body></html>`;
	document.body.append(frame);
	await loaded;

	const doc = frame.contentDocument!;
	const frameWindow = frame.contentWindow as typeof window;
	const toggle = doc.getElementById('nav-toggle') as HTMLButtonElement;
	const pressEscape = (target: HTMLElement) => {
		target.focus();
		target.dispatchEvent(
			new frameWindow.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
		);
	};
	return { doc, toggle, pressEscape };
}

describe('Navigation.svelte', () => {
	afterEach(() => {
		document.querySelectorAll('iframe').forEach((frame) => frame.remove());
	});

	describe('site name', () => {
		it('says it goes home, except on the home page', async () => {
			const brandLink = async (pathname: string) =>
				(await renderAt(pathname)).container.querySelector('a[href="/"]')!;

			const elsewhere = await brandLink('/blog');
			expect(elsewhere.textContent?.trim()).toBe('Site name');
			expect(elsewhere.getAttribute('aria-label')).toBe('Site name | home');
			expect(elsewhere.getAttribute('aria-current')).toBeNull();

			const home = await brandLink('/');
			expect(home.getAttribute('aria-label')).toBeNull();
			expect(home.getAttribute('aria-current')).toBe('page');
		});
	});

	it('leaves out the menu and its toggle when there are no items', async () => {
		const { container } = await render(Navigation, {
			brand: 'Site name',
			items: [],
			pathname: '/'
		});
		expect(container.querySelector('nav')).toBeNull();
		expect(container.querySelector('button')).toBeNull();
	});

	describe('aria-current', () => {
		it('marks the current page', async () => {
			const { container } = await renderAt('/experience');
			const link = container.querySelector('nav a[href="/experience"]');
			expect(link?.getAttribute('aria-current')).toBe('page');
		});

		it('marks the section when on a page inside it', async () => {
			const { container } = await renderAt('/experience/some-role');
			const link = container.querySelector('nav a[href="/experience"]');
			expect(link?.getAttribute('aria-current')).toBe('true');
		});

		it('leaves other links unmarked', async () => {
			const { container } = await renderAt('/privacy');
			expect(container.querySelectorAll('nav a[aria-current]')).toHaveLength(0);
		});
	});

	describe('mobile toggle', () => {
		it('is a labeled disclosure button for the main nav', async () => {
			const { container } = await renderAt();
			const toggle = container.querySelector('#nav-toggle')!;
			expect(toggle.getAttribute('aria-controls')).toBe('main-nav');
			expect(toggle.getAttribute('aria-expanded')).toBe('false');
			expect(toggle.textContent?.trim()).toBe('Menu');
			expect(container.querySelector('nav#main-nav')).not.toBeNull();
		});

		it('opens and closes on click', async () => {
			const { toggle } = await mountInFrame();
			toggle.click();
			expect(toggle.getAttribute('aria-expanded')).toBe('true');
			toggle.click();
			expect(toggle.getAttribute('aria-expanded')).toBe('false');
		});

		it('closes on Escape from inside the menu and returns focus to the toggle', async () => {
			const { doc, toggle, pressEscape } = await mountInFrame();
			toggle.click();
			pressEscape(doc.querySelector<HTMLElement>('#main-nav a')!);
			expect(toggle.getAttribute('aria-expanded')).toBe('false');
			expect(doc.activeElement).toBe(toggle);
		});

		it('ignores Escape while focus is elsewhere on the page', async () => {
			const { doc, toggle, pressEscape } = await mountInFrame();
			toggle.click();
			const outside = doc.getElementById('outside')!;
			pressEscape(outside);
			expect(toggle.getAttribute('aria-expanded')).toBe('true');
			expect(doc.activeElement).toBe(outside);
		});
	});
});
