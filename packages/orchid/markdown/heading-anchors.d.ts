import type { ParsePlugin } from 'mdsvex';

export type TocHeading = { depth: number; id: string; text: string };

export const HEADING_ANCHORS: string;
export const headingAnchors: ParsePlugin;
export function slugify(text: string): string;
export function headingSlug(text: string): string;
export function tocHeadings(pluginData: Record<string, unknown> | undefined): TocHeading[];
