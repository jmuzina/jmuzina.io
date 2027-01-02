<script lang="ts">
	import { Envelope, Github, Linkedin } from '@boxicons/svelte';
	import { commitDate, commitSha, shortSha, githubRepoUrl } from '#lib/build-info.ts';
	import { GITHUB_URL, LINKEDIN_URL } from '#lib/profiles.ts';

	const formattedDate = commitDate
		? new Date(commitDate).toLocaleDateString('en-US', {
				month: 'short',
				day: 'numeric',
				year: 'numeric'
			})
		: '';
	const formattedMonth = commitDate
		? new Date(commitDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
		: '';
</script>

<footer
	class="flex flex-wrap items-center justify-between gap-x-2 sm:gap-x-4 gap-y-2 text-sm text-gray-600 dark:text-gray-400"
>
	<div class="flex flex-wrap items-center gap-x-2 sm:gap-x-4 gap-y-2">
		<ul class="flex flex-wrap items-center gap-x-1 sm:gap-x-2 gap-y-2 text-sm *:flex">
			<li>
				<a
					class="inline-flex text-inherit hover:text-brand-light dark:hover:text-brand-dark"
					aria-label="GitHub"
					href={GITHUB_URL}
					rel="noopener"
					target="_blank"
				>
					<Github />
				</a>
			</li>
			<li>
				<a
					class="inline-flex text-inherit hover:text-brand-light dark:hover:text-brand-dark"
					aria-label="LinkedIn"
					href={LINKEDIN_URL}
					rel="noopener"
					target="_blank"
				>
					<Linkedin />
				</a>
			</li>
			<li>
				<a
					class="inline-flex text-inherit hover:text-brand-light dark:hover:text-brand-dark"
					aria-label="Email"
					href="mailto:jmuzina@jmuzina.io"
					rel="noopener"
					target="_blank"
				>
					<Envelope />
				</a>
			</li>
		</ul>

		<a class="text-inherit hover:text-brand-light dark:hover:text-brand-dark" href="/privacy">
			Privacy
		</a>
		<a class="text-inherit hover:text-brand-light dark:hover:text-brand-dark" href="/about">
			About
		</a>
	</div>

	{#if commitDate || commitSha}
		<!-- phones: just the month, linked to the commit, so the footer fits on one line. The narrowest
		     ones also hide "Updated", because some system fonts are wide. -->
		<div class="sm:hidden text-sm text-gray-600 dark:text-gray-400 text-right">
			{#if commitSha}
				<a
					class="text-inherit hover:text-brand-light dark:hover:text-brand-dark underline decoration-dotted underline-offset-2"
					href="{githubRepoUrl}/commit/{commitSha}"
					rel="noopener"
					target="_blank"
				>
					<span class="max-[24rem]:sr-only">Updated</span>
					{#if formattedMonth}
						<time datetime={commitDate}>{formattedMonth}</time>
					{:else}
						<span class="font-mono">{shortSha}</span>
					{/if}
				</a>
			{:else}
				<span class="max-[24rem]:sr-only">Updated</span>
				<time datetime={commitDate}>{formattedMonth}</time>
			{/if}
		</div>

		<div class="max-sm:hidden text-sm text-gray-600 dark:text-gray-400 text-right">
			<span>Updated</span>
			{#if formattedDate}
				<time datetime={commitDate}>{formattedDate}</time>
			{/if}
			{#if commitSha}
				(<a
					aria-label="Commit {shortSha} on GitHub"
					class="inline-flex font-mono text-inherit hover:text-brand-light dark:hover:text-brand-dark underline decoration-dotted underline-offset-2"
					href="{githubRepoUrl}/commit/{commitSha}"
					rel="noopener"
					target="_blank"
				>
					{shortSha}
				</a>)
			{/if}
		</div>
	{/if}
</footer>
