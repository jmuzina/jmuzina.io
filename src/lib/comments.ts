// Where src/hooks.server.ts streams the comments into a post. An HTML comment, so a render
// without the hook (component tests) shows nothing.
export const COMMENTS_SLOT = '<!--comments-slot-->';

export type IssoComment = {
	id: number;
	parent: number | null;
	created: number;
	mode: number; // 1 approved, 2 pending, 4 deleted but replied to
	text: string; // HTML, rendered and sanitized by Isso
	author: string | null;
	website: string | null;
	hash: string;
	replies?: IssoComment[];
};

// A comment the visitor posted, while Isso still lets them change it. `source` is what they typed.
export type OwnComment = IssoComment & { source: string };
