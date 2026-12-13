import { routeFileToPathname } from './sitemap';

export type PostMetadata = {
	title: string;
	/** YYYY-MM-DD as written in the frontmatter, a full ISO string once read by getPosts */
	date: string;
	/** like date, for a meaningful edit after publishing */
	updated?: string;
	description: string;
	/** a path under static/, for link previews */
	image?: string;
	imageAlt?: string;
};

export type Post = PostMetadata & { path: string };

const REQUIRED_FIELDS = ['title', 'date', 'description'] as const;

// mdsvex keeps YAML dates as the strings they're written as. Anything but a real calendar date
// ("Nov 20 2026", "2026-02-30") would reach the feed, sitemap and post order as-is.
const isDate = (value: unknown) =>
	typeof value === 'string' &&
	/^\d{4}-\d{2}-\d{2}$/.test(value) &&
	!isNaN(Date.parse(value)) &&
	new Date(value).toISOString().startsWith(value);

// Atom needs a full date-time, and the feed, sitemap and sort all read this form.
const toIso = (date: string) => new Date(date).toISOString();

// Thrown at build time, so a post missing what search results and link previews need can't ship.
function validate(file: string, metadata: PostMetadata) {
	for (const field of REQUIRED_FIELDS) {
		if (!metadata[field]) throw new Error(`${file}: frontmatter needs a "${field}"`);
	}
	for (const field of ['date', 'updated'] as const) {
		if (metadata[field] != null && !isDate(metadata[field])) {
			throw new Error(`${file}: frontmatter "${field}" must be a date, like 2026-11-20`);
		}
	}
	if (metadata.image && !metadata.imageAlt) {
		throw new Error(`${file}: frontmatter needs an "imageAlt" to describe its "image"`);
	}
}

export function toPosts(modules: Record<string, PostMetadata>): Post[] {
	return Object.entries(modules)
		.map(([file, metadata]) => {
			validate(file, metadata);
			const { date, updated } = metadata;
			return {
				...metadata,
				date: toIso(date),
				...(updated && { updated: toIso(updated) }),
				path: routeFileToPathname(file)
			};
		})
		.filter((post): post is Post => post.path !== null)
		.sort((a, b) => b.date.localeCompare(a.date));
}

export function getPosts(): Post[] {
	return toPosts(
		import.meta.glob<PostMetadata>('/src/routes/blog/*/+page.md', {
			eager: true,
			import: 'metadata'
		})
	);
}
