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
			I use a self-hosted instance of <a href="https://matomo.org" rel="noopener" target="_blank">
				Matomo
			</a> to understand how the site is used (which pages are read, where people come from). It is configured
			to be as minimal as possible:
		</p>
		<ul class="list-disc ps-6">
			<li>No cookies or identifiers are stored on your device.</li>
			<li>IP addresses are anonymized by removing the last two bytes before storage.</li>
			<li>If your browser sends a "Do Not Track" signal, you are not tracked.</li>
			<li>
				Data is never shared with, or sold to, third parties, and is not used for advertising.
			</li>
		</ul>
		What is collected:
		<ul class="list-disc ps-6">
			<li>pages visited</li>
			<li>time of visit</li>
			<li>referring site (host name only)</li>
			<li>browser</li>
			<li>operating system</li>
			<li>screen resolution</li>
			<li>language</li>
			<li>an approximate location (country) derived from your anonymized IP address</li>
		</ul>
		<p>Legal basis: legitimate interest in understanding and improving this site.</p>
	</section>

	<section class="flex flex-col gap-2" id="comments">
		<h2 class="text-xl">Comments</h2>
		<p>Reading comments collects nothing. When you post a comment or a reply, the site stores:</p>
		<ul class="list-disc ps-6">
			<li>your comment and the post it belongs to</li>
			<li>the name you give, if any, which is shown with the comment</li>
			<li>the email address you give, if any, which is never shown</li>
			<li>
				your IP address, anonymized before storage (the last byte of an IPv4 address, the last 80
				bits of an IPv6 address)
			</li>
			<li>the time you posted</li>
		</ul>
		<p>
			Only the comment is required. Without a name, it is shown as "Anonymous". I use this data to
			publish your comment, to moderate comments, and to limit how often one address can post, which
			keeps spam out.
		</p>
		<p>
			Every comment waits for my approval. To moderate it, the server emails me the comment, your
			name, email address and anonymized IP address, through my email provider. Moderation emails
			stay in my mailbox until I delete them.
		</p>
		<p>
			Posting sets one cookie, named <code>comment-</code> followed by a number. It holds a signed token
			that lets you edit or delete your comment, is only sent with requests for that post, and expires
			after 15 minutes. It is strictly necessary for a feature you asked for, so the site doesn't ask
			for consent to it. Reading the site sets no cookies.
		</p>
		<p>
			Legal basis: your consent, given by posting. You can withdraw it by deleting your comment in
			the first 15 minutes, or at any time by emailing me (see below) to delete it.
		</p>
		<p>
			Retention: published comments are kept until you ask me to delete them or I remove them.
			Comments I don't approve are deleted within 60 days. If you delete a comment that has replies,
			a "Deleted comment" placeholder stays so the replies make sense; its stored email and
			anonymized IP address are removed on request.
		</p>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-xl">Server logs</h2>
		<p>
			The server hosting this site keeps short-lived access logs (IP address, requested URL, time,
			browser) to keep the site secure and working. These logs are deleted automatically after 14
			days.
		</p>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-xl">Retention</h2>
		<p>
			Raw analytics data is deleted automatically after 6 months. Only aggregated, anonymous reports
			(e.g. "N visits to this page in March") are kept beyond that.
		</p>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-xl">Where data is stored</h2>
		<p>
			The site, its analytics and its comments run on one server, provided by OVHcloud and located
			in Virginia, USA. Everything this site collects (analytics, server logs and comments) is sent
			to and stored on that server. If you are outside the US, visiting or commenting sends your
			data to the US. US law applies to it there, and it may not protect your data as well as the
			law where you live, such as the GDPR in the EU and the UK.
		</p>
		<p>Moderation emails are also stored by my email provider.</p>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-xl">Your rights</h2>
		<p>
			Depending on where you live, you may have the right to access, correct, or delete data about
			you, to restrict or object to its processing, and to lodge a complaint with your local data
			protection authority. Because the stored data is anonymized and cookieless, I usually cannot
			link it back to you, but feel free to get in touch.
		</p>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-xl">Who is responsible</h2>
		<p>
			This site is run by Julie Mužina. For any privacy questions or requests, email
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
				This choice is saved in your browser's local storage, not in a cookie. Clearing site data
				resets it.
			</p>
		</div>
		<p hidden id="opt-out-unavailable">
			Your browser is blocking local storage, so the opt-out cannot be saved. You can enable "Do Not
			Track" in your browser instead.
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
				JavaScript is disabled, so no analytics are collected from your visit. You can also enable
				"Do Not Track" in your browser.
			</p>
		</noscript>
	</section>
</article>
