<script lang="ts">
	import { routes } from '#lib/routes.ts';

	const title = 'Privacy | Julie Mužina';
	const { description } = routes['/privacy'];
</script>

<svelte:head>
	<title>{title}</title>
	<meta content={description} name="description" />
	<meta content={title} property="og:title" />
	<meta content={description} property="og:description" />
</svelte:head>

<article class="flex flex-col gap-4 max-w-prose">
	<h1 class="text-2xl text-primary-600 dark:text-primary-100">Privacy</h1>

	<section class="flex flex-col gap-2">
		<h2 class="text-xl">Analytics</h2>
		<p>
			I use <a href="https://matomo.org" rel="noopener" target="_blank">Matomo</a> to understand how people
			use the site, like which pages they read and where they come from. I host it myself, and I've set
			it up so that:
		</p>
		<ul class="list-disc ps-6">
			<li>no cookies or identifiers are stored on your device</li>
			<li>your IP address is anonymized before it's stored, by removing its last two bytes</li>
			<li>your visit isn't recorded if your browser sends a "Do Not Track" signal</li>
		</ul>
		This is what Matomo collects:
		<ul class="list-disc ps-6">
			<li>the pages you visit</li>
			<li>the links to other sites that you click</li>
			<li>the files you download</li>
			<li>the time of your visit</li>
			<li>the site you came from (only its host name, like example.com)</li>
			<li>your browser</li>
			<li>your operating system</li>
			<li>your screen resolution</li>
			<li>your language</li>
			<li>your country, estimated from your anonymized IP address</li>
		</ul>
		<p>
			I never share this data with third parties or sell it to them, and I don't use it for
			advertising. The legal basis for collecting it is my legitimate interest in understanding and
			improving the site.
		</p>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-xl">Server logs</h2>
		<p>
			When you visit, the server that hosts this site logs your IP address, the URLs you request,
			the time and your browser. The logs are there to keep the site secure and working, and they're
			deleted automatically after 14 days.
		</p>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-xl">Retention</h2>
		<p>
			The raw analytics data is deleted automatically after 6 months. After that I only keep
			anonymous reports that add everyone's visits together, like how many visits a page had in
			March.
		</p>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-xl">Where data is stored</h2>
		<p>The site and its analytics both run on a server in Virginia, USA, provided by OVHcloud.</p>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-xl">Your rights</h2>
		<p>
			Depending on where you live, you may have the right to access, correct or delete the data I
			have about you, to restrict or object to how it's processed, and to complain to your local
			data protection authority. The analytics data is anonymized and doesn't rely on cookies, so I
			usually can't link it back to you. The server logs aren't part of that, and they do include
			your IP address until they're deleted. You're welcome to email me and ask about either one.
		</p>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-xl">Who is responsible</h2>
		<p>
			I'm Julie Mužina, and I run this site. If you have a privacy question or request, email me at
			<a href="mailto:jmuzina@jmuzina.io">jmuzina@jmuzina.io</a>.
		</p>
	</section>

	<section class="flex flex-col gap-2" id="opt-out">
		<h2 class="text-xl">Opt out</h2>
		<div class="flex flex-col gap-2" hidden id="opt-out-controls">
			<label class="flex items-center gap-2">
				<input id="opt-out-checkbox" type="checkbox" />
				Do not record my visits
			</label>
			<p class="text-sm text-gray-500 dark:text-gray-300">
				Your choice is saved in your browser's local storage, not in a cookie. If you clear this
				site's data, you'll need to opt out again.
			</p>
		</div>
		<p hidden id="opt-out-unavailable">
			Your browser is blocking local storage, so this page can't save your choice. You can turn on
			"Do Not Track" in your browser instead.
		</p>
		<script>
			(function () {
				// read tracker loader defined in +layout.svelte
				var key = 'matomo-opt-out';
				try {
					var checkbox = document.getElementById('opt-out-checkbox');
					checkbox.checked = localStorage.getItem(key) === '1';
					checkbox.addEventListener('change', function () {
						if (checkbox.checked) {
							localStorage.setItem(key, '1');
							// reload so the already-loaded tracker is dropped
							location.reload();
						} else localStorage.removeItem(key);
					});
					document.getElementById('opt-out-controls').hidden = false;
				} catch (e) {
					document.getElementById('opt-out-unavailable').hidden = false;
				}
			})();
		</script>
		<noscript>
			<p>
				JavaScript is disabled, so no analytics are collected from your visit. You can also turn on
				"Do Not Track" in your browser.
			</p>
		</noscript>
	</section>
</article>
