import type { CDPSession, Page } from '@playwright/test';

export function findStateContrastFailures(page: Page, cdp: CDPSession): Promise<string[]>;
