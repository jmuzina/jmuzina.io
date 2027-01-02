<!-- Nothing imports this: mdsvex wraps every post in it (the `markdown` templates in vite.config.ts). -->
<script lang="ts">
	import { page } from '$app/state';
	import { Article } from '@jmuzina/renewed-orchid';
	import { tocHeadings } from '@jmuzina/renewed-orchid/heading-anchors';
	import { Rss } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import { FEED_PATH } from '#lib/feed.ts';
	import { formatPostDate } from '#lib/format.ts';
	import type { PostMetadata } from '#lib/posts.ts';
	import { blogPostingJsonLd } from '#lib/seo.ts';

	// mdsvex spreads the frontmatter as props, beside what its plugins left
	let {
		children,
		plugin_data,
		...metadata
	}: PostMetadata & { children: Snippet; plugin_data?: Record<string, unknown> } = $props();
	const { title, date, updated, description } = $derived(metadata);

	const pageTitle = $derived(`${title} | Julie Mužina`);
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta content={pageTitle} property="og:title" />
	<meta content={description} name="description" />
	<meta content={description} property="og:description" />
	<meta content={date} property="article:published_time" />
	{#if updated}
		<meta content={updated} property="article:modified_time" />
	{/if}
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- escaped in blogPostingJsonLd -->
	{@html blogPostingJsonLd({ ...metadata, path: page.url.pathname }, page.url.origin)}
</svelte:head>

<Article headings={tocHeadings(plugin_data)} {children}>
	{#snippet header()}
		<h1 class="text-3xl text-primary-600 sm:text-4xl dark:text-primary-100">{title}</h1>
		<div class="text-sm text-surface-600-400">
			<time datetime={date}>{formatPostDate(date)}</time>
			{#if updated}
				<span aria-hidden="true">·</span>
				Updated <time datetime={updated}>{formatPostDate(updated)}</time>
			{/if}
		</div>
		<p class="text-lg text-surface-700-300">{description}</p>
	{/snippet}
	{#snippet footer()}
		<a class="inline-flex items-center gap-1" href={FEED_PATH} type="application/atom+xml">
			<Rss aria-hidden="true" size={16} />
			Subscribe
		</a>
	{/snippet}
</Article>
