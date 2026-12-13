// A stand-in for Isso in e2e runs, so CI needs no Python. It answers the calls src/lib/server/isso.ts
// makes, shaped as Isso 0.14 answers them, with moderation on. /__fake/* lets tests approve
// comments and read what's stored.
// Run: node e2e/fake-isso.ts <site port>
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

type Stored = {
	id: number;
	uri: string;
	parent: number | null;
	created: number;
	mode: number;
	text: string;
	author: string | null;
	website: string | null;
	email: string | null;
	remoteAddr: string;
};

export const FAKE_ISSO_SALT = 'fake-isso-salt';
// The site author's address in e2e runs (OWNER_EMAIL)
export const FAKE_OWNER_EMAIL = 'owner@example.test';
// Beside the e2e site's port, clear of the e2e range and of `pnpm dev`
export const fakeIssoPort = (sitePort: number) => sitePort + 2000;
const MAX_AGE = 900;

const comments = new Map<number, Stored>();
const tokens = new Map<number, string>();
let nextId = 1;

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const publicView = (c: Stored, plain = false) => ({
	id: c.id,
	parent: c.parent,
	created: c.created,
	modified: null,
	mode: c.mode,
	text: plain ? c.text : `<p>${escape(c.text)}</p>`,
	author: c.author,
	website: c.website,
	likes: 0,
	dislikes: 0,
	hash: pbkdf2Sync(c.email || c.remoteAddr, FAKE_ISSO_SALT, 1000, 6, 'sha1').toString('hex')
});

const json = (res: ServerResponse, status: number, body: unknown, headers = {}) => {
	res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
	res.end(JSON.stringify(body));
};

const body = async (req: IncomingMessage) => {
	let data = '';
	for await (const chunk of req) data += chunk;
	return data ? JSON.parse(data) : {};
};

const hasCookie = (req: IncomingMessage, id: number) =>
	tokens.has(id) && (req.headers.cookie ?? '').split('; ').includes(`${id}=${tokens.get(id)}`);

const server = createServer(async (req, res) => {
	const url = new URL(req.url!, 'http://fake');
	const id = Number(/^\/(?:id|__fake\/approve)\/(\d+)$/.exec(url.pathname)?.[1]);

	if (req.method === 'GET' && url.pathname === '/') {
		const uri = url.searchParams.get('uri');
		const thread = [...comments.values()].filter((c) => c.uri === uri);
		if (!thread.length) return json(res, 404, null);
		const shown = thread.filter((c) => c.mode === 1 || c.mode === 4);
		const replies = shown
			.filter((c) => c.parent === null)
			.map((c) => ({
				...publicView(c),
				replies: shown.filter((r) => r.parent === c.id).map((r) => publicView(r))
			}));
		return json(res, 200, { id: null, total_replies: replies.length, replies });
	}

	if (req.method === 'POST' && url.pathname === '/new') {
		const data = await body(req);
		if (typeof data.text !== 'string' || data.text.trim().length < 3) {
			return json(res, 400, 'text is too short (minimum length: 3)');
		}
		const parent = comments.get(data.parent);
		const comment: Stored = {
			id: nextId++,
			uri: url.searchParams.get('uri')!,
			// Isso nests one level: a reply to a reply goes to the top-level comment
			parent: parent ? (parent.parent ?? parent.id) : null,
			created: Date.now() / 1000,
			mode: 2,
			text: data.text,
			author: data.author ?? null,
			website: data.website ?? null,
			email: data.email ?? null,
			remoteAddr: String(req.headers['x-forwarded-for'] ?? '127.0.0.1')
		};
		comments.set(comment.id, comment);
		tokens.set(comment.id, randomBytes(12).toString('hex'));
		const cookie = (name: string) =>
			`${name}=${tokens.get(comment.id)}; Max-Age=${MAX_AGE}; Path=/; SameSite=Lax`;
		return json(res, 202, publicView(comment), {
			'Set-Cookie': cookie(String(comment.id)),
			'X-Set-Cookie': cookie(`isso-${comment.id}`)
		});
	}

	if (url.pathname.startsWith('/id/') && comments.has(id)) {
		if (!hasCookie(req, id)) return json(res, 403, null);
		const comment = comments.get(id)!;
		if (req.method === 'GET') {
			return json(res, 200, publicView(comment, url.searchParams.get('plain') === '1'));
		}
		if (req.method === 'DELETE') {
			tokens.delete(id);
			if ([...comments.values()].some((c) => c.parent === id)) {
				Object.assign(comment, { mode: 4, text: '', author: null, website: null });
				return json(res, 200, publicView(comment));
			}
			comments.delete(id);
			return json(res, 200, null);
		}
	}

	if (req.method === 'POST' && url.pathname.startsWith('/__fake/approve/') && comments.has(id)) {
		comments.get(id)!.mode = 1;
		return json(res, 200, null);
	}
	if (req.method === 'GET' && url.pathname === '/__fake/comments') {
		return json(res, 200, [...comments.values()]);
	}

	json(res, 404, null);
});

if (import.meta.main) server.listen(fakeIssoPort(Number(process.argv[2])), '127.0.0.1');
