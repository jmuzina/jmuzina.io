// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			// the request came through the site owner's WireGuard tunnel (src/hooks.server.ts)
			owner: boolean;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}

	const __COMMIT_SHA__: string | undefined;
	const __COMMIT_DATE__: string | undefined;
}

export {};
