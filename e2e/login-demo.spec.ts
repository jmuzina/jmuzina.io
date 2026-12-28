import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectSiteFocusRing, getSiteFocusRing, tabKey } from './helpers';

const POST = '/blog/nobody-typed-the-password';

const MODES = [
	{
		mode: 'keystroke',
		link: 'Waits for a keystroke',
		caption: 'Demo: the button waits for a keystroke'
	},
	{ mode: 'submit', link: 'Always enabled', caption: 'Demo: the button is always enabled' }
] as const;
type Mode = (typeof MODES)[number]['mode'];

const captionOf = (mode: Mode) => MODES.find((entry) => entry.mode === mode)!.caption;

async function openDemo(page: Page, mode: Mode) {
	await page.goto(`${POST}?mode=${mode}`);
	return page.getByRole('figure', { name: captionOf(mode) });
}

// The mode links are list items too
const logEntries = (demo: Locator) => demo.locator('[data-log] > li');

test.describe('the mode links', () => {
	for (const [index, { mode, link, caption }] of MODES.entries()) {
		test(`"${link}" reloads into that mode at the demo`, async ({ page }) => {
			// Start in another mode with the fields filled, so a missed reload shows.
			const from = MODES[(index + 1) % MODES.length].mode;
			const before = await openDemo(page, from);
			await before.getByRole('button', { name: 'Fill without key events' }).click();
			await before.getByRole('link', { name: link }).click();

			await expect(page).toHaveURL(new RegExp(`\\?mode=${mode}#demo$`));
			const demo = page.getByRole('figure', { name: caption });
			await expect(demo).toBeInViewport();
			await expect(demo.getByLabel('Email')).toHaveValue('');
			await expect(demo.getByRole('link', { name: link })).toHaveAttribute('aria-current', 'page');
			for (const other of MODES.filter((entry) => entry.mode !== mode)) {
				await expect(demo.getByRole('link', { name: other.link })).not.toHaveAttribute(
					'aria-current'
				);
			}
		});
	}

	for (const search of ['', '?mode=nonsense']) {
		test(`${search || 'no query string'} falls back to the keystroke mode`, async ({ page }) => {
			await page.goto(POST + search);
			const demo = page.getByRole('figure', { name: captionOf('keystroke') });

			await expect(demo.getByRole('link', { name: 'Waits for a keystroke' })).toHaveAttribute(
				'aria-current',
				'page'
			);
			await expect(demo.getByRole('button', { name: 'Log in' })).toBeDisabled();
		});
	}

	// Plain links, so they get the site's link ring, whatever the browser makes of it
	test('are reachable by keyboard with a visible ring', async ({ page, browserName }) => {
		const demo = await openDemo(page, 'submit');
		await demo.getByLabel('Email').click();
		for (const { link } of [...MODES].reverse()) {
			await page.keyboard.press(`Shift+${tabKey(browserName)}`);
			await expect(demo.getByRole('link', { name: link })).toBeFocused();
			await expect(demo.getByRole('link', { name: link })).not.toHaveCSS('outline-style', 'none');
		}
	});
});

test.describe('the keystroke mode', () => {
	test('stays disabled when a script fills it', async ({ page }) => {
		const demo = await openDemo(page, 'keystroke');
		await demo.getByRole('button', { name: 'Fill without key events' }).click();

		await expect(demo.getByLabel('Email')).toHaveValue('reader@example.com');
		await expect(demo.getByLabel('Password')).not.toHaveValue('');
		await expect(demo.getByRole('button', { name: 'Log in' })).toBeDisabled();
		await expect(demo.getByRole('status')).toHaveText('Filled by script, no key presses.');
		await expect(logEntries(demo).filter({ hasText: 'untrusted' }).first()).toBeVisible();
	});

	test('disables the button again on a second fill', async ({ page }) => {
		const demo = await openDemo(page, 'keystroke');
		const fill = demo.getByRole('button', { name: 'Fill without key events' });
		await fill.click();
		await demo.getByLabel('Password').press('ArrowRight');
		await expect(demo.getByRole('button', { name: 'Log in' })).toBeEnabled();
		await fill.click();

		await expect(demo.getByRole('button', { name: 'Log in' })).toBeDisabled();
	});

	// fill() sets the value and fires input, like paste from a menu: no key events
	test('stays disabled when text arrives without key presses', async ({ page }) => {
		const demo = await openDemo(page, 'keystroke');
		await demo.getByLabel('Email').fill('reader@example.com');
		await demo.getByLabel('Password').fill('hunter2');

		await expect(demo.getByRole('button', { name: 'Log in' })).toBeDisabled();
	});

	test('enables once both fields are typed into', async ({ page }) => {
		const demo = await openDemo(page, 'keystroke');
		await demo.getByLabel('Email').pressSequentially('a@b.c');
		await expect(demo.getByRole('button', { name: 'Log in' })).toBeDisabled();
		await demo.getByLabel('Password').pressSequentially('x');

		await expect(demo.getByRole('button', { name: 'Log in' })).toBeEnabled();
	});

	// A disabled button gets no click event, so the demo listens for pointerup
	test('logs a click on the disabled button', async ({ page }) => {
		const demo = await openDemo(page, 'keystroke');
		await demo.getByRole('button', { name: 'Fill without key events' }).click();
		await demo.getByRole('button', { name: 'Log in' }).click({ force: true });

		await expect(
			logEntries(demo).filter({ hasText: /^Log in clicked while disabled$/ })
		).toHaveCount(1);
	});

	// Enter presses a button on keydown, so its keyup lands after the fill, in the form
	test('logs the Enter that pressed Fill without key events', async ({ page }) => {
		const demo = await openDemo(page, 'keystroke');
		await demo.getByRole('button', { name: 'Fill without key events' }).press('Enter');

		await expect(demo.getByRole('button', { name: 'Log in' })).toBeEnabled();
		await expect(
			logEntries(demo).filter({ hasText: /^keyup Enter on Fill without key events$/ })
		).toHaveCount(1);
	});

	test('logs no failed click once the button is enabled', async ({ page }) => {
		const demo = await openDemo(page, 'keystroke');
		await demo.getByLabel('Email').pressSequentially('a@b.c');
		await demo.getByLabel('Password').pressSequentially('x');
		await demo.getByRole('button', { name: 'Log in' }).click();

		await expect(demo.getByRole('status')).toHaveText('Logged in. (Not really: nothing was sent.)');
		await expect(logEntries(demo).filter({ hasText: /^Log in clicked/ })).toHaveCount(0);
	});
});

test.describe('the log', () => {
	// Safari types a filled login one character at a time: keydown, input and keyup for each
	test('keeps every line of a login typed one key at a time', async ({ page }) => {
		const demo = await openDemo(page, 'submit');
		const email = 'reader@example.com';
		const password = 'correct horse battery staple';
		await demo.getByLabel('Email').pressSequentially(email);
		await demo.getByLabel('Password').pressSequentially(password);

		await expect(logEntries(demo).filter({ hasText: /^keyup password:/ })).toHaveCount(
			password.length
		);
		await expect(logEntries(demo).filter({ hasText: /^keydown email: 0 chars$/ })).toHaveCount(1);
	});

	test.describe('a second after load', () => {
		// Paused, so the look happens when the test says and not while it's still setting up
		test.beforeEach(async ({ page }) => {
			await page.clock.install({ time: 0 });
			await page.clock.pauseAt(1000);
		});

		test('shows fields that were filled without any event', async ({ page }) => {
			const demo = await openDemo(page, 'submit');
			await demo.getByLabel('Password').evaluate((field: HTMLInputElement) => {
				field.value = 'hunter2';
			});
			await page.clock.runFor(1000);

			await expect(logEntries(demo)).toHaveText(['1 s after load password: 7 chars']);
		});

		test('logs nothing about an empty form', async ({ page }) => {
			const demo = await openDemo(page, 'submit');
			await page.clock.runFor(1000);

			await expect(logEntries(demo)).toHaveCount(0);
		});
	});

	test('names the animation that started', async ({ page }) => {
		const demo = await openDemo(page, 'submit');
		await demo
			.getByLabel('Email')
			.evaluate((field) =>
				field.dispatchEvent(new AnimationEvent('animationstart', { animationName: 'fill-flash' }))
			);

		await expect(
			logEntries(demo).filter({
				hasText: /^animationstart \(fill-flash\) email: 0 chars, untrusted$/
			})
		).toHaveCount(1);
	});

	// A scoped keyframes name gets a build hash, which would show up in the log
	test('names its own :autofill animation without a build hash', async ({ page }) => {
		const demo = await openDemo(page, 'submit');
		// Playwright can't autofill, so play the animation the :autofill rule names
		await demo.getByLabel('Email').evaluate((field) => {
			const rule = [...document.styleSheets]
				.flatMap((sheet) => [...sheet.cssRules])
				.find(
					(rule): rule is CSSStyleRule =>
						rule instanceof CSSStyleRule &&
						rule.selectorText.includes(':autofill') &&
						rule.style.animationName !== ''
				);
			field.style.animationName = rule!.style.animationName;
		});

		await expect(
			logEntries(demo).filter({ hasText: /^animationstart \(autofill-detected\) email: 0 chars$/ })
		).toHaveCount(1);
	});
});

test.describe('the always-enabled mode', () => {
	test('the browser blocks an empty submit and focuses the first field', async ({ page }) => {
		const demo = await openDemo(page, 'submit');
		await demo.getByRole('button', { name: 'Log in' }).click();

		await expect(demo.getByLabel('Email')).toBeFocused();
		await expect(logEntries(demo).filter({ hasText: /^invalid email: 0 chars/ })).toHaveCount(1);
		await expect(logEntries(demo).filter({ hasText: /^submit / })).toHaveCount(0);
		await expect(demo.getByRole('status')).toHaveText('');
	});

	test('focuses the first invalid field and clears the status', async ({ page }) => {
		const demo = await openDemo(page, 'submit');
		await demo.getByRole('button', { name: 'Fill without key events' }).click();
		await demo.getByLabel('Password').fill('');
		await demo.getByRole('button', { name: 'Log in' }).click();

		await expect(demo.getByLabel('Password')).toBeFocused();
		await expect(demo.getByRole('status')).toHaveText('');
	});

	test('logs in after a script fills it', async ({ page }) => {
		const demo = await openDemo(page, 'submit');
		await demo.getByRole('button', { name: 'Log in' }).click();
		await demo.getByRole('button', { name: 'Fill without key events' }).click();
		await demo.getByRole('button', { name: 'Log in' }).click();

		await expect(demo.getByRole('status')).toHaveText('Logged in. (Not really: nothing was sent.)');
		await expect(logEntries(demo).first()).toHaveText(/^submit password: [1-9]/);
	});

	test('editing a field clears the last result', async ({ page }) => {
		const demo = await openDemo(page, 'submit');
		await demo.getByRole('button', { name: 'Fill without key events' }).click();
		await demo.getByRole('button', { name: 'Log in' }).click();
		await expect(demo.getByRole('status')).toHaveText('Logged in. (Not really: nothing was sent.)');
		await demo.getByLabel('Password').press('x');

		await expect(demo.getByRole('status')).toHaveText('');
	});

	test('every control shows the site focus ring', async ({ page, browserName }) => {
		const demo = await openDemo(page, 'submit');
		const ring = await getSiteFocusRing(page);
		const controls = [
			demo.getByLabel('Email'),
			demo.getByLabel('Password'),
			demo.getByRole('button', { name: 'Fill without key events' }),
			demo.getByRole('button', { name: 'Log in' }),
			demo.getByRole('region', { name: 'What the page saw' })
		];

		await controls[0].click();
		for (const control of controls) {
			await expect(control).toBeFocused();
			await expectSiteFocusRing(control, ring);
			await page.keyboard.press(tabKey(browserName));
		}
	});
});

for (const { mode } of MODES) {
	test(`a script calling form.submit() in the ${mode} mode sends nothing`, async ({ page }) => {
		const demo = await openDemo(page, mode);
		const leaked = page.waitForRequest(/[?&]password=/, { timeout: 2000 }).then(
			() => true,
			() => false
		);
		await demo.getByRole('button', { name: 'Fill without key events' }).click();
		await demo.locator('form').evaluate((form: HTMLFormElement) => {
			try {
				form.submit();
			} catch {
				// Firefox throws for a dialog form outside a <dialog>, which is also fine
			}
		});

		expect(await leaked).toBe(false);
	});
}

test('without JavaScript the demo says it needs it', { tag: '@no-js' }, async ({ page }) => {
	await page.goto(POST);
	const demo = page.getByRole('figure', { name: captionOf('keystroke') });

	await expect(demo.getByText('This demo needs JavaScript.')).toBeVisible();
	await expect(demo.getByRole('textbox')).toHaveCount(0);
	await expect(demo.getByRole('link')).toHaveCount(0);
});
