import type { Component } from 'svelte';

export type NavItem = { href: string; label: string; icon?: Component };

// `true` (not `page`) inside a section, so the Blog link stays marked while reading a post.
export function getAriaCurrent(href: string, pathname: string): 'page' | 'true' | undefined {
	if (pathname === href) return 'page';
	if (pathname.startsWith(`${href}/`)) return 'true';
	return undefined;
}
