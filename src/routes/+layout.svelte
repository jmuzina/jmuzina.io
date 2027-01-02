<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { Breadcrumbs, buildBreadcrumbs, Navigation, PageShell } from '@jmuzina/renewed-orchid';
	import { Footer, JmMark } from '#lib/components/index.ts';
	import { FEED_PATH, FEED_TITLE } from '#lib/feed.ts';
	import { markdownPath } from '#lib/page-markdown.ts';
	import { getPosts } from '#lib/posts.ts';
	import { getRouteLabel, navRoutes } from '#lib/routes.ts';
	import { getSocialImage } from '#lib/seo.ts';

	let { children } = $props();

	// page.url.origin is paths.origin at build time (see vite.config.ts)
	const canonicalUrl = $derived(new URL(page.url.pathname, page.url.origin).href);
	// Here, not in the post layout: a page can't override a tag its layout already rendered.
	const post = $derived(getPosts().find(({ path }) => path === page.url.pathname));
	const image = $derived(getSocialImage(post));

	const matomoEnabled = $derived(
		page.url.origin === 'https://jmuzina.io' || page.url.origin === 'https://dev.jmuzina.io'
	);
</script>

<svelte:head>
	<link href="/favicon.ico" rel="icon" sizes="16x16" />
	<link href="/favicon.svg" rel="icon" type="image/svg+xml" />
	<link href="/apple-touch-icon.png" rel="apple-touch-icon" />
	<link href={canonicalUrl} rel="canonical" />
	<link href={FEED_PATH} rel="alternate" title={FEED_TITLE} type="application/atom+xml" />
	<link href={markdownPath(page.url.pathname)} rel="alternate" type="text/markdown" />
	<meta content={canonicalUrl} property="og:url" />
	<meta content={post ? 'article' : 'website'} property="og:type" />
	<meta content={new URL(image.src, page.url.origin).href} property="og:image" />
	<meta content={image.alt} property="og:image:alt" />
	{#if image.type}
		<meta content={image.type} property="og:image:type" />
	{/if}
	{#if image.width && image.height}
		<meta content={String(image.width)} property="og:image:width" />
		<meta content={String(image.height)} property="og:image:height" />
	{/if}
	<meta content={image.large ? 'summary_large_image' : 'summary'} name="twitter:card" />
	{#if matomoEnabled}
		<script>
			var _paq = (window._paq = window._paq || []);
			_paq.push(['disableCookies']);
			_paq.push(['setDoNotTrack', true]);
			_paq.push(['trackPageView']);
			_paq.push(['enableLinkTracking']);
			(function () {
				var host = location.hostname;
				if (host !== 'jmuzina.io' && host !== 'dev.jmuzina.io') return;
				try {
					if (localStorage.getItem('matomo-opt-out') === '1') return;
				} catch (e) {}
				var u = '//jmuzina.io/matomo/';
				_paq.push(['setTrackerUrl', u + 'matomo.php']);
				// 1 = jmuzina.io, 2 = dev.jmuzina.io
				_paq.push(['setSiteId', host === 'jmuzina.io' ? '1' : '2']);
				var d = document,
					g = d.createElement('script'),
					s = d.getElementsByTagName('script')[0];
				g.async = true;
				g.src = u + 'matomo.js';
				s.parentNode.insertBefore(g, s);
			})();
		</script>
		<!-- End Matomo Code -->
	{/if}
</svelte:head>

<PageShell>
	{#snippet header()}
		<Navigation brand="Julie Mužina" items={navRoutes} pathname={page.url.pathname}>
			{#snippet logo()}
				<!-- decorative: the name link beside it carries the accessible label -->
				<JmMark class="size-10 shrink-0" />
			{/snippet}
		</Navigation>
	{/snippet}
	<Breadcrumbs crumbs={buildBreadcrumbs(page.url.pathname, getRouteLabel)} />
	{@render children()}
	{#snippet footer()}
		<Footer />
	{/snippet}
</PageShell>
