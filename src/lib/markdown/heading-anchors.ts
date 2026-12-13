/*
 * The heading's own text is the link (as on MDN) rather than a separate "link to section" icon,
 * so screen readers' heading lists keep the plain heading text, and the target is large.
 */
import type { NodeView, ParsePlugin } from 'mdsvex';

// Tailwind scans this file, so these classes are generated. `not-prose` stops typography from
// coloring the link like body links.
const LINK_CLASSES = [
	'heading-anchor',
	'group',
	'not-prose',
	'text-inherit',
	'no-underline',
	'hover:underline',
	'decoration-2',
	'underline-offset-4'
];
// Touch screens can't hover, so the # cue would never appear there without the media query.
const ICON_CLASSES = [
	'ms-1.5',
	'text-brand-light',
	'dark:text-brand-dark',
	'opacity-0',
	'group-hover:opacity-100',
	'group-focus-visible:opacity-100',
	'in-target:opacity-100',
	'[@media(hover:none)]:opacity-100'
];

export function slugify(text: string): string {
	return text
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9\s-]/g, '')
		.trim()
		.replace(/[\s-]+/g, '-');
}

// The `heading_ids` slug: mdsvex makes repeats unique (-1, -2…) and fails the build when an id
// the author wrote was already given to an earlier heading.
export const headingSlug = (text: string) => slugify(text) || 'section';

export type TocHeading = { depth: number; id: string; text: string };

export const HEADING_ANCHORS = 'heading-anchors';

/** the headings this plugin leaves in a document's `plugin_data` */
export function tocHeadings(pluginData: Record<string, unknown> | undefined): TocHeading[] {
	const data = pluginData?.[HEADING_ANCHORS] as { headings?: TocHeading[] } | undefined;
	return data?.headings ?? [];
}

// h4+ would make the contents list too long to scan.
const TOC_DEPTHS = new Set([2, 3]);

const containsLink = (node: NodeView): boolean => {
	for (let child = node.first_child; child; child = child.next) {
		if (child.type === 'link' || child.attrs.tag === 'a' || containsLink(child)) return true;
	}
	return false;
};

export const headingAnchors: ParsePlugin = {
	name: HEADING_ANCHORS,
	// after the fused pass, so the heading is complete and has its id before it's wrapped
	sequential: true,
	heading: {
		parse(node, ctx) {
			const depth = node.depth as number;
			// h1 is the post title
			if (depth < 2) return;
			const id = node.attrs.id as string;
			if (TOC_DEPTHS.has(depth)) ctx.add('headings', { depth, id, text: ctx.text(node) });

			if (containsLink(node)) return;
			const link = node.wrap_inner('html', {
				tag: 'a',
				attributes: { href: `#${id}`, class: LINK_CLASSES.join(' ') }
			});
			link
				.append('html', {
					tag: 'span',
					attributes: { 'aria-hidden': 'true', class: ICON_CLASSES.join(' ') }
				})
				.append('text', '#');
		}
	}
};
