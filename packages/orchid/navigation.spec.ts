import { describe, expect, it } from 'vitest';
import { getAriaCurrent } from './navigation';

describe('getAriaCurrent', () => {
	it('marks the exact page', () => {
		expect(getAriaCurrent('/experience', '/experience')).toBe('page');
	});

	it('marks the section for nested pages', () => {
		expect(getAriaCurrent('/blog', '/blog/some-post')).toBe('true');
	});

	it('ignores unrelated and prefix-only matches', () => {
		expect(getAriaCurrent('/blog', '/experience')).toBeUndefined();
		expect(getAriaCurrent('/blog', '/blogroll')).toBeUndefined();
	});

	it('never marks home as the section of every page', () => {
		expect(getAriaCurrent('/', '/experience')).toBeUndefined();
		expect(getAriaCurrent('/', '/')).toBe('page');
	});
});
