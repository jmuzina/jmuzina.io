import { pbkdf2Sync } from 'node:crypto';
import type { IssoComment, OwnComment } from '#lib/comments.ts';

// A hung Isso must not hold a post open for long: past this, the comments section says they
// couldn't be loaded.
const TIMEOUT_MS = 3000;

const isso = (path: string, init: RequestInit = {}) =>
	fetch(`${process.env.ISSO_URL || 'http://127.0.0.1:8080'}${path}`, {
		...init,
		signal: AbortSignal.timeout(TIMEOUT_MS)
	});

// Isso lets only the holder of its cookie read, change or delete a comment, and only for its
// edit window (max-age in its config).
const withCookie = (id: number, cookie: string) => ({ Cookie: `${id}=${cookie}` });

export async function fetchComments(uri: string): Promise<IssoComment[] | null> {
	try {
		// without nested_limit, Isso returns every reply
		const res = await isso(`/?uri=${encodeURIComponent(uri)}&sort=oldest`);
		// no comment yet, so no thread
		if (res.status === 404) return [];
		if (!res.ok) return null;
		return (await res.json()).replies;
	} catch {
		return null;
	}
}

export async function fetchOwnComment(id: number, cookie: string): Promise<OwnComment | null> {
	try {
		const headers = withCookie(id, cookie);
		const [html, plain] = await Promise.all([
			isso(`/id/${id}`, { headers }),
			isso(`/id/${id}?plain=1`, { headers })
		]);
		if (!html.ok || !plain.ok) return null;
		return { ...(await html.json()), source: (await plain.json()).text };
	} catch {
		return null;
	}
}

export type NewComment = {
	text: string;
	title: string;
	author?: string | null;
	email?: string;
	website?: string | null;
	parent?: number | null;
};

export async function postComment(
	uri: string,
	comment: NewComment,
	clientAddress: string
): Promise<{ id: number; cookie?: { value: string; maxAge: number } } | null> {
	try {
		const res = await isso(`/new?uri=${encodeURIComponent(uri)}`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				// Isso rate-limits and stores the (anonymized) address it sees
				'X-Forwarded-For': clientAddress
			},
			body: JSON.stringify(comment)
		});
		if (!res.ok) return null;
		const { id } = await res.json();
		const cookie = res.headers.getSetCookie().find((c) => c.startsWith(`${id}=`));
		const value = cookie?.split(';')[0].slice(`${id}=`.length);
		const maxAge = Number(/max-age=(\d+)/i.exec(cookie ?? '')?.[1]);
		return { id, cookie: value && maxAge ? { value, maxAge } : undefined };
	} catch {
		return null;
	}
}

export async function deleteComment(id: number, cookie: string): Promise<boolean> {
	try {
		return (await isso(`/id/${id}`, { method: 'DELETE', headers: withCookie(id, cookie) })).ok;
	} catch {
		return false;
	}
}

// The hash Isso gives the site author's comments: PBKDF2 of the email, with Isso's default
// algorithm and the salt from its [hash] config. Hashes never reach the browser, and only an
// owner request posts with OWNER_EMAIL, so no one else's comment can carry it.
export function ownerHash(): string | undefined {
	if (!process.env.OWNER_EMAIL) return undefined;
	const salt = process.env.ISSO_HASH_SALT || 'Eech7co8Ohloopo9Ol6baimi';
	return pbkdf2Sync(process.env.OWNER_EMAIL, salt, 1000, 6, 'sha1').toString('hex');
}

// Without OWNER_EMAIL, the site owner comments like anyone else.
export const postsAsAuthor = (owner: boolean) => owner && !!process.env.OWNER_EMAIL;
