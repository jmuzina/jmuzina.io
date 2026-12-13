import { spawn } from 'node:child_process';
import { createServer, type Socket } from 'node:net';
import { dirname } from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { e2ePort } from '../src/lib/e2e-port.ts';
import { AUTHOR } from '../src/lib/seo.ts';
import { FAKE_OWNER_EMAIL, fakeIssoPort } from './fake-isso.ts';
import { getPostPath } from './helpers';

const root = dirname(import.meta.dirname);
const isso = `http://127.0.0.1:${fakeIssoPort(e2ePort(root))}`;

// Tests in every browser share the fake Isso, so each comment's text is its own.
const unique = (label: string) =>
	`${label} ${test.info().project.name} ${Math.random().toString(36).slice(2, 10)}`;

async function stored(request: APIRequestContext, text: string) {
	const all: { id: number; text: string; mode: number }[] = await (
		await request.get(`${isso}/__fake/comments`)
	).json();
	return all.find((comment) => comment.text === text);
}

async function approve(request: APIRequestContext, text: string) {
	const comment = await stored(request, text);
	expect(comment, text).toBeDefined();
	await request.post(`${isso}/__fake/approve/${comment!.id}`);
	return comment!.id;
}

async function getPostPathOrSkip(request: APIRequestContext) {
	const path = await getPostPath(request);
	test.skip(!path, 'no posts yet');
	return path!;
}

// What a reader without the commenter's cookie gets
const publicHtml = async (request: APIRequestContext, path: string) =>
	(await request.get(path)).text();

async function postComment(page: Page, text: string, name?: string, email?: string) {
	const form = page.locator('#comments form').last();
	await form.getByLabel('Comment').fill(text);
	if (name) await form.getByLabel('Name (optional, shown)').fill(name);
	if (email) await form.getByLabel('Email (optional, never shown)').fill(email);
	await form.getByRole('button', { name: 'Post comment' }).click();
	await expect(page.locator('#comment-sent')).toBeVisible();
}

// The forms need no JavaScript, so the same flow runs with it off.
for (const tag of ['', ' @no-js']) {
	test(`a reader comments, edits and deletes, and others read it once approved${tag}`, async ({
		page,
		request
	}) => {
		const path = await getPostPathOrSkip(request);
		await page.goto(path);
		await expect(page.locator('article h1')).toBeVisible();

		const first = unique('Lorem ipsum dolor');
		await postComment(page, first, 'Lorem');
		const own = page.locator('[id^="own-comment-"]', { hasText: first });
		await expect(own).toContainText('Waiting for approval');
		expect(await publicHtml(request, path)).not.toContain(first);

		// an edit replaces the comment with a new one, waiting for approval again
		const edited = unique('Lorem ipsum edited');
		await own.locator('summary').click();
		await own.getByLabel('Comment').fill(edited);
		await own.getByRole('button', { name: 'Save edit' }).click();
		await expect(page.locator('#comment-sent')).toBeVisible();
		const ownEdited = page.locator('[id^="own-comment-"]', { hasText: edited });
		await expect(ownEdited).toContainText('Waiting for approval');
		await expect(ownEdited).toContainText('Lorem');
		expect(await stored(request, first)).toBeUndefined();

		const id = await approve(request, edited);
		const html = await publicHtml(request, path);
		expect(html).toContain(edited);
		expect(html).not.toContain(first);
		await page.reload();
		await expect(page.locator(`#comment-${id}`)).toContainText(edited);

		await ownEdited.locator('summary').click();
		await ownEdited.getByRole('button', { name: 'Delete' }).click();
		await expect(page.locator('#comment-deleted')).toBeVisible();
		await expect(page.locator('[id^="own-comment-"]', { hasText: edited })).toHaveCount(0);
		expect(await publicHtml(request, path)).not.toContain(edited);
	});
}

test('only a request through the tunnel posts as the author', async ({ page, request }) => {
	const path = await getPostPathOrSkip(request);
	await page.goto(path);

	// a reader who knows the author's name and email still isn't marked as the author
	const impostor = unique('Lorem ipsum impostor');
	await postComment(page, impostor, AUTHOR, FAKE_OWNER_EMAIL);
	const impostorId = await approve(request, impostor);

	// nginx sets this header on requests from the WireGuard tunnel (VPS.md)
	await page.context().setExtraHTTPHeaders({ 'x-site-owner': '1' });
	await page.goto(path);
	const thread = page.locator(`#comment-${impostorId}`);
	await thread.locator('summary').first().click();
	const reply = thread.locator('form');
	await expect(reply).toContainText(`Posting as ${AUTHOR}`);
	await expect(reply.getByLabel('Email (optional, never shown)')).toHaveCount(0);
	const answer = unique('Lorem ipsum answer');
	await reply.getByLabel('Comment').fill(answer);
	await reply.getByRole('button', { name: 'Post reply' }).click();
	await expect(page.locator('#comment-sent')).toBeVisible();
	const answerId = await approve(request, answer);

	await page.context().setExtraHTTPHeaders({});
	await page.goto(path);
	const byline = (id: number) => page.locator(`#comment-${id} > p`).first();
	await expect(byline(impostorId)).toContainText(AUTHOR);
	await expect(byline(impostorId).getByText('Author', { exact: true })).toHaveCount(0);
	await expect(thread.locator(`#comment-${answerId}`)).toContainText(answer);
	await expect(byline(answerId).getByText('Author', { exact: true })).toBeVisible();
});

test('a post reads in full while Isso hangs @no-js', async ({ page, request }) => {
	const path = await getPostPathOrSkip(request);
	const sockets: Socket[] = [];
	const hung = createServer((socket) => sockets.push(socket));
	const free = createServer();
	await Promise.all(
		[hung, free].map((s) => new Promise((done) => s.listen(0, '127.0.0.1', () => done(null))))
	);
	const port = (s: typeof hung) => (s.address() as { port: number }).port;
	const sitePort = port(free);
	await new Promise((done) => free.close(done));

	const site = spawn(process.execPath, ['build'], {
		cwd: root,
		env: {
			...process.env,
			HOST: '127.0.0.1',
			PORT: String(sitePort),
			ISSO_URL: `http://127.0.0.1:${port(hung)}`
		},
		stdio: 'ignore'
	});
	try {
		const origin = `http://127.0.0.1:${sitePort}`;
		await expect
			.poll(() =>
				fetch(origin).then(
					(r) => r.status,
					() => 0
				)
			)
			.toBe(200);

		await page.goto(origin + path, { waitUntil: 'commit' });
		await expect(page.locator('article footer')).toBeVisible();
		await expect(page.locator('#comments')).toHaveCount(0);

		await expect(page.getByText("Comments couldn't be loaded.")).toBeVisible();
		await expect(page.getByRole('link', { name: 'Reload the page' })).toHaveAttribute('href', path);
	} finally {
		site.kill();
		sockets.forEach((socket) => socket.destroy());
		hung.close();
	}
});
