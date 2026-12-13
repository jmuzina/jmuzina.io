// A plain HTML form can't post to Isso, which only takes JSON, so the comment forms post here.
// It sits under the post's path so that the cookie letting a commenter change their comment
// (Path set to the post) reaches this route and the post, and nothing else.
import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Post } from '#lib/posts.ts';
import { getPosts } from '#lib/posts.ts';
import { AUTHOR } from '#lib/seo.ts';
import type { NewComment } from '#lib/server/isso.ts';
import { deleteComment, fetchOwnComment, postComment, postsAsAuthor } from '#lib/server/isso.ts';
import type { RequestHandler } from './$types';

const field = (form: FormData, name: string) => {
	const value = form.get(name);
	return typeof value === 'string' && value.trim() ? value.trim() : undefined;
};

const cookieName = (id: number) => `comment-${id}`;

export const POST: RequestHandler = async (event) => {
	const post = getPosts().find((p) => p.path === `/blog/${event.params.slug}`);
	if (!post) error(404, 'Not found');
	const outcome = await act(event, post, await event.request.formData());
	redirect(303, `${post.path}#comment-${outcome}`);
};

async function act(
	{ locals, cookies, getClientAddress }: RequestEvent,
	post: Post,
	form: FormData
): Promise<'sent' | 'deleted' | 'failed'> {
	const uri = post.path;
	const intent = field(form, 'intent');
	const id = Number(field(form, 'id'));
	const previous = intent && id > 0 ? cookies.get(cookieName(id)) : undefined;

	if (intent === 'delete') {
		if (!previous || !(await deleteComment(id, previous))) return 'failed';
		cookies.delete(cookieName(id), { path: uri });
		return 'deleted';
	}

	const comment: NewComment = { text: field(form, 'text') ?? '', title: post.title };
	if (intent === 'edit') {
		// An edit is posted as a new comment and the old one deleted, so it goes through
		// moderation again: Isso sends no email for an edit, and the old email's approve link
		// would publish the edited text.
		const old = previous ? await fetchOwnComment(id, previous) : null;
		if (!old) return 'failed';
		Object.assign(comment, { parent: old.parent, author: old.author, website: old.website });
	} else {
		const parent = Number(field(form, 'parent'));
		const email = field(form, 'email');
		Object.assign(comment, {
			parent: parent > 0 ? parent : null,
			author: field(form, 'author'),
			// only the site owner may post as the author
			email: email === process.env.OWNER_EMAIL ? undefined : email
		});
	}
	if (postsAsAuthor(locals.owner))
		Object.assign(comment, { author: AUTHOR, email: process.env.OWNER_EMAIL });

	const posted = await postComment(uri, comment, getClientAddress());
	if (!posted) return 'failed';
	if (posted.cookie) {
		const { value, maxAge } = posted.cookie;
		cookies.set(cookieName(posted.id), value, {
			path: uri,
			maxAge,
			httpOnly: true,
			sameSite: 'lax',
			// Secure, as the site origin is https, unless the e2e run's plain-http server says not
			secure: process.env.INSECURE_COOKIES !== '1'
		});
	}
	if (previous) {
		await deleteComment(id, previous);
		cookies.delete(cookieName(id), { path: uri });
	}
	return 'sent';
}
