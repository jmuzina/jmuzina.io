<script lang="ts">
	import type { Snippet } from 'svelte';

	let { header, children, footer }: { header: Snippet; children: Snippet; footer: Snippet } =
		$props();
</script>

<svelte:head>
	<!-- Before first paint, so JS-only UI (the collapsed mobile nav) never flashes open. -->
	<script>
		document.documentElement.classList.add('js');
	</script>
</svelte:head>

<a
	class="sr-only focus:not-sr-only focus:absolute inset-s-4 inset-bs-4 z-10 focus:px-4 focus:py-2 bg-surface-50-950 border border-surface-200-800 shadow-lg visited:text-brand-light dark:visited:text-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2"
	href="#main-content"
>
	Skip to main content
</a>

<div class="flex min-h-svh flex-col">
	<header class="px-6 py-3 lg:px-16 bg-surface-100-900 border-surface-200-800 border-be">
		<div class="container mx-auto">
			{@render header()}
		</div>
	</header>
	<main class="outline-none flex grow flex-col w-full px-6 py-8 lg:px-16" id="main-content">
		<div class="container mx-auto flex grow flex-col">
			{@render children()}
		</div>
		<!-- A focusable <main> takes focus from a click on any text in it, and Chromium then
		     starts Tab over at its top. So it's focusable only while the skip link sends focus
		     there. Without JavaScript the jump still moves where Tab starts. -->
		<script>
			(function () {
				var main = document.currentScript.parentNode;
				document.querySelector('a[href="#main-content"]').addEventListener('click', function () {
					main.setAttribute('tabindex', '-1');
				});
				main.addEventListener('blur', function () {
					main.removeAttribute('tabindex');
				});
			})();
		</script>
	</main>
	<div class="px-6 py-6 lg:px-16 bg-surface-100-900 border-surface-200-800 border-bs">
		<div class="container mx-auto">
			{@render footer()}
		</div>
	</div>

	<!-- Chrome and Firefox restore the previous scroll position instead of jumping to the
	     #fragment when a section link is reopened in the same tab (reload, Enter in the
	     address bar), so the shared link would land wherever the reader last was. -->
	<script>
		(function () {
			var id = location.hash.slice(1);
			// a mistyped or cut-off link (#100%, #caf%C3) throws, and would stop the page's scripts
			try {
				id = decodeURIComponent(id);
			} catch (e) {}
			var target = id && document.getElementById(id);
			if (!target) return;
			// Back or Forward should return to where the reader was, not to the section.
			var navigation = performance.getEntriesByType('navigation')[0];
			if (navigation && navigation.type === 'back_forward') return;
			history.scrollRestoration = 'manual';
			target.scrollIntoView();
			// again once late layout settles, unless the reader has already scrolled away
			var y = scrollY;
			addEventListener('load', function () {
				if (Math.abs(scrollY - y) < 2) target.scrollIntoView();
			});
			// The mode is saved with the history entry and honored on Back, so leaving it 'manual'
			// would lose the reader's place. Not sooner: on reload, Chrome and Safari restore the old
			// position as late as after load.
			addEventListener('pagehide', function () {
				history.scrollRestoration = 'auto';
			});
			// A section link within the page adds a history entry that copies the mode, so Back
			// between sections wouldn't scroll either. Capture runs before the link adds it, and
			// by the reader's first click the late restore on reload is over.
			addEventListener(
				'click',
				function () {
					history.scrollRestoration = 'auto';
				},
				{ capture: true, once: true }
			);
		})();
	</script>
</div>
