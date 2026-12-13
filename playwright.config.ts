import { defineConfig, devices } from '@playwright/test';
import { FAKE_ISSO_SALT, FAKE_OWNER_EMAIL, fakeIssoPort } from './e2e/fake-isso.ts';
import { e2ePort } from './src/lib/e2e-port.ts';

// The config's directory, not the cwd, so the port doesn't depend on where Playwright starts.
const port = e2ePort(import.meta.dirname);
const issoPort = fakeIssoPort(port);

// Runs against the built site: csr is off, so behavior lives in inline scripts, and only the
// built site runs them on the prerendered HTML a visitor gets.
export default defineConfig({
	testDir: 'e2e',
	// Screenshots only match inside the Playwright Docker image (see playwright.visual.config.ts).
	testIgnore: '**/visual.spec.ts',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	// The retry only tells a flaky test from a consistent failure in the report. Both fail the run.
	retries: process.env.CI ? 1 : 0,
	failOnFlakyTests: !!process.env.CI,
	// Locally, suites from parallel worktrees share the CPU, and Playwright's default (half the
	// cores each) makes them starve each other into timeouts. Two keeps a timeout a real failure.
	workers: process.env.CI ? undefined : 2,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL: `http://localhost:${port}`,
		trace: 'retain-on-failure'
	},
	// A server already on a port may be stale or another checkout's, so fail instead of testing it.
	webServer: [
		{
			command: `pnpm exec node e2e/fake-isso.ts ${port}`,
			url: `http://127.0.0.1:${issoPort}/__fake/comments`,
			reuseExistingServer: false
		},
		{
			command: 'pnpm run build && pnpm exec node build',
			url: `http://localhost:${port}`,
			reuseExistingServer: false,
			timeout: 120_000,
			env: {
				HOST: '127.0.0.1',
				PORT: String(port),
				// pages carry the production origin, so form posts from localhost need trusting
				CSRF_TRUSTED_ORIGINS: `http://localhost:${port}`,
				// WebKit drops Secure cookies from http://localhost
				INSECURE_COOKIES: '1',
				ISSO_URL: `http://127.0.0.1:${issoPort}`,
				ISSO_HASH_SALT: FAKE_ISSO_SALT,
				OWNER_EMAIL: FAKE_OWNER_EMAIL
			}
		}
	],
	projects: [
		{ name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] }, grepInvert: /@no-js/ },
		{ name: 'desktop-firefox', use: { ...devices['Desktop Firefox'] }, grepInvert: /@no-js/ },
		{ name: 'desktop-webkit', use: { ...devices['Desktop Safari'] }, grepInvert: /@no-js/ },
		// Playwright can't emulate mobile Firefox, so phones are covered by Chromium and WebKit.
		{ name: 'mobile-chromium', use: { ...devices['Pixel 7'] }, grepInvert: /@no-js/ },
		{ name: 'mobile-webkit', use: { ...devices['iPhone 15'] }, grepInvert: /@no-js/ },
		{
			name: 'no-js',
			use: { ...devices['Pixel 7'], javaScriptEnabled: false },
			grep: /@no-js/
		}
	]
});
