<script lang="ts">
	import { routes } from '#lib/routes.ts';

	const title = 'About this site | Julie Mužina';
	const { description } = routes['/about'];
</script>

<svelte:head>
	<title>{title}</title>
	<meta content={description} name="description" />
	<meta content={title} property="og:title" />
	<meta content={description} property="og:description" />
</svelte:head>

<article class="flex flex-col gap-4 max-w-prose">
	<h1 class="text-2xl text-primary-600 dark:text-primary-100">About this site</h1>

	<p>
		<a href="https://dianamuzina.com" rel="noopener" target="_blank">Diana Mužina</a> designed the logo.
	</p>
	<p>
		The colors, page layout and navigation come from
		<a href="https://reorchid.jmuzina.io" rel="noopener" target="_blank">Reorchid</a>, a small
		design system I built for my own projects. It started as part of this site.
	</p>
</article>
