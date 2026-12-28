import { defineConfig } from 'vitest/config';
import { defineBrowserCommand, playwright } from '@vitest/browser-playwright';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineGitInfo, markdown } from './vite.config.ts';

/**
 * Testing helper that lets tests change color scheme
 * Mimics users changing their preferred color scheme
 */
const emulateColorScheme = defineBrowserCommand<['light' | 'dark']>(
	async ({ page }, colorScheme) => {
		await page.emulateMedia({ colorScheme });
	}
);

// Without this file, a bare `vitest` (e.g. `pnpm exec vitest run <file>`) falls back to
// vite.config.ts, which has no test settings: it runs browser specs in Node and finds the copies of
// every spec in .claude/worktrees/.
export default defineConfig({
	test: {
		projects: [
			{
				define: defineGitInfo,
				plugins: [markdown(), sveltekit()],
				test: {
					name: 'server',
					environment: 'node',
					include: ['{src,packages}/**/*.{test,spec}.{js,ts}'],
					exclude: ['**/node_modules/**', '{src,packages}/**/*.svelte.{test,spec}.{js,ts}']
				}
			},
			{
				define: defineGitInfo,
				plugins: [tailwindcss(), markdown(), sveltekit()],
				test: {
					name: 'client',
					// Per browser. Locally, suites from parallel worktrees share the CPU, and the default
					// makes Firefox, axe and userEvent tests time out. Two keeps a timeout a real failure.
					maxWorkers: process.env.CI ? undefined : 2,
					browser: {
						enabled: true,
						provider: playwright(),
						commands: { emulateColorScheme },
						instances: [
							{ browser: 'chromium', headless: true },
							{ browser: 'firefox', headless: true },
							{ browser: 'webkit', headless: true }
						]
					},
					include: ['{src,packages}/**/*.svelte.{test,spec}.{js,ts}'],
					exclude: ['**/node_modules/**', 'src/lib/server/**']
				}
			}
		]
	}
});
