import type { RequestEvent } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { render } from 'svelte/server';
import CommentThread from '#lib/components/CommentThread.svelte';
import { COMMENTS_SLOT, type OwnComment } from '#lib/comments.ts';
import { getPosts } from '#lib/posts.ts';
import { fetchComments, fetchOwnComment, ownerHash, postsAsAuthor } from '#lib/server/isso.ts';

const postPaths = new Set(getPosts().map((post) => post.path));
const encoder = new TextEncoder();

async function renderComments({ cookies, locals }: RequestEvent, uri: string) {
	const own = cookies.getAll().flatMap(({ name, value }) => {
		const id = Number(/^comment-(\d+)$/.exec(name)?.[1]);
		return id ? [fetchOwnComment(id, value)] : [];
	});
	const [comments, mine] = await Promise.all([fetchComments(uri), Promise.all(own)]);
	return render(CommentThread, {
		props: {
			uri,
			comments,
			own: mine.filter((comment): comment is OwnComment => comment !== null && comment.mode !== 4),
			owner: postsAsAuthor(locals.owner),
			ownerHash: ownerHash()
		}
	}).body;
}

// SvelteKit streams only to its client-side app, and CSR is off, so a post is streamed here in
// document order instead: everything up to the comments at once, then the comments when Isso
// answers or times out, then the rest. The post never waits on Isso.
export const handle: Handle = async ({ event, resolve }) => {
	// nginx sets X-Site-Owner to 1 only on requests that arrive through the site owner's WireGuard
	// tunnel, and drops it from every other request (VPS.md). The site listens on localhost only,
	// so nothing else can set it.
	event.locals.owner = event.request.headers.get('x-site-owner') === '1';

	const uri = event.url.pathname;
	if (!postPaths.has(uri)) return resolve(event);

	const comments = renderComments(event, uri);
	const response = await resolve(event);
	// e.g. the prerender crawler's 204 for a page it doesn't prerender
	if (response.status !== 200) return response;

	const [before, after] = (await response.text()).split(COMMENTS_SLOT);
	if (after === undefined) return new Response(before, response);

	const body = new ReadableStream({
		async start(controller) {
			controller.enqueue(encoder.encode(before));
			controller.enqueue(encoder.encode((await comments) + after));
			controller.close();
		}
	});
	const headers = new Headers(response.headers);
	headers.delete('content-length');
	headers.delete('etag');
	// nginx would otherwise hold the start of the page until the comments arrive
	headers.set('x-accel-buffering', 'no');
	return new Response(body, { status: response.status, headers });
};
