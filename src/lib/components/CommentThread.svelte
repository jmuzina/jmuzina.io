<!-- Isso is only the storage: src/hooks.server.ts renders this into each post on every request,
     and plain forms post to the post's /comments route, so none of it needs JavaScript. -->
<script lang="ts">
	import type { IssoComment, OwnComment } from '#lib/comments.ts';
	import { formatPostDate } from '#lib/format.ts';
	import { AUTHOR } from '#lib/seo.ts';

	let {
		uri,
		comments,
		own,
		owner,
		ownerHash
	}: {
		uri: string;
		comments: IssoComment[] | null;
		own: OwnComment[];
		// the request came through the site author's WireGuard tunnel
		owner: boolean;
		ownerHash: string | undefined;
	} = $props();

	const action = $derived(`${uri}/comments`);
	const button =
		'btn bg-surface-950-50 text-surface-50-950 motion-reduce:transition-none cursor-pointer';
	const authorOf = (comment: IssoComment) =>
		comment.mode === 4 ? 'Deleted comment' : comment.author || 'Anonymous';
	const dateOf = (comment: IssoComment) => new Date(comment.created * 1000).toISOString();
</script>

{#snippet byline(comment: IssoComment)}
	<p class="flex flex-wrap items-center gap-x-2 text-sm">
		<span class="font-semibold">{authorOf(comment)}</span>
		{#if ownerHash && comment.mode !== 4 && comment.hash === ownerHash}
			<span class="rounded-base bg-surface-200-800 px-1.5 text-xs font-semibold">Author</span>
		{/if}
		<span aria-hidden="true">·</span>
		<time datetime={dateOf(comment)}>{formatPostDate(dateOf(comment))}</time>
	</p>
{/snippet}

{#snippet commentForm(parent?: IssoComment)}
	<form {action} class="flex flex-col gap-3" method="post">
		{#if parent}
			<input name="parent" type="hidden" value={parent.id} />
		{/if}
		<label class="label">
			<span class="label-text">Comment</span>
			<textarea class="input" maxlength="5000" minlength="3" name="text" required rows="5"
			></textarea>
		</label>
		{#if owner}
			<p class="text-sm">Posting as {AUTHOR}, marked as the author.</p>
		{:else}
			<label class="label">
				<span class="label-text">Name (optional, shown)</span>
				<input autocomplete="name" class="input" maxlength="100" name="author" />
			</label>
			<label class="label">
				<span class="label-text">Email (optional, never shown)</span>
				<input autocomplete="email" class="input" maxlength="254" name="email" type="email" />
			</label>
		{/if}
		<button class="{button} self-start" type="submit">
			{parent ? 'Post reply' : 'Post comment'}
		</button>
	</form>
{/snippet}

{#snippet thread(items: IssoComment[])}
	<ol class="flex flex-col gap-6">
		{#each items as comment (comment.id)}
			<li class="flex flex-col gap-2" id="comment-{comment.id}">
				{@render byline(comment)}
				{#if comment.mode !== 4}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized by Isso (bleach) -->
					<div class="prose dark:prose-invert">{@html comment.text}</div>
				{/if}
				<!-- Isso nests one level: a reply to a reply joins the top-level comment's replies -->
				{#if comment.parent === null}
					<details>
						<summary class="w-fit cursor-pointer py-1 text-sm underline underline-offset-2">
							Reply<span class="sr-only"> to {authorOf(comment)}</span>
						</summary>
						<div class="mt-3">{@render commentForm(comment)}</div>
					</details>
				{/if}
				{#if comment.replies?.length}
					<div class="border-s-2 border-surface-200-800 ps-4">
						{@render thread(comment.replies)}
					</div>
				{/if}
			</li>
		{/each}
	</ol>
{/snippet}

<section
	aria-labelledby="comments-heading"
	class="mt-12 flex max-w-prose flex-col gap-6"
	id="comments"
>
	<h2 class="text-2xl font-semibold" id="comments-heading">Comments</h2>

	<!-- shown after the form's redirect jumps here; a fresh page load, so no live region -->
	<p
		class="hidden rounded-container border border-success-700-300 p-3 target:block"
		id="comment-sent"
		tabindex="-1"
	>
		Thanks. Your comment will appear here once it's approved.
	</p>
	<p
		class="hidden rounded-container border border-success-700-300 p-3 target:block"
		id="comment-deleted"
		tabindex="-1"
	>
		Your comment was deleted.
	</p>
	<p
		class="hidden rounded-container border border-error-700-300 p-3 target:block"
		id="comment-failed"
		tabindex="-1"
	>
		Your comment couldn't be saved. Try again in a minute.
	</p>

	{#if own.length}
		<h3 class="text-xl font-semibold">Your comments</h3>
		<p class="text-sm">You can edit or delete these for a few minutes after posting.</p>
		<ul class="flex flex-col gap-6">
			{#each own as comment (comment.id)}
				<li class="flex flex-col gap-2" id="own-comment-{comment.id}">
					{@render byline(comment)}
					<p class="text-sm font-semibold">
						{comment.mode === 2 ? 'Waiting for approval' : 'Published'}
					</p>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized by Isso (bleach) -->
					<div class="prose dark:prose-invert">{@html comment.text}</div>
					<details>
						<summary class="w-fit cursor-pointer py-1 text-sm underline underline-offset-2">
							Edit or delete<span class="sr-only"> your comment</span>
						</summary>
						<form {action} class="mt-3 flex flex-col gap-3" method="post">
							<input name="id" type="hidden" value={comment.id} />
							<label class="label">
								<span class="label-text">Comment</span>
								<textarea class="input" maxlength="5000" minlength="3" name="text" required rows="5"
									>{comment.source}</textarea
								>
							</label>
							<p class="text-sm">An edited comment waits for approval again.</p>
							<div class="flex flex-wrap gap-3">
								<button class={button} name="intent" type="submit" value="edit">Save edit</button>
								<button class={button} formnovalidate name="intent" type="submit" value="delete">
									Delete
								</button>
							</div>
						</form>
					</details>
				</li>
			{/each}
		</ul>
	{/if}

	{#if comments === null}
		<p>Comments couldn't be loaded. <a href={uri}>Reload the page</a> to try again.</p>
	{:else if comments.length}
		{@render thread(comments)}
	{:else}
		<p>No comments yet.</p>
	{/if}

	<h3 class="text-xl font-semibold">Leave a comment</h3>
	{@render commentForm()}
</section>
