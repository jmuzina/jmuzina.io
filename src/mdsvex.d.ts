// Not in app.d.ts: wildcard module declarations aren't allowed in a file that is a module.
declare module '*.md' {
	import type { Component } from 'svelte';

	export const metadata: Record<string, unknown>;
	/** what parse plugins left, by plugin name; absent when they left nothing */
	export const plugin_data: import('mdsvex').PluginData | undefined;
	const component: Component;
	export default component;
}
