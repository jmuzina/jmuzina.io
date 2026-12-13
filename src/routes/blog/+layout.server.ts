// Posts render on each request, so readers without JavaScript see the comments approved up to
// that moment (streamed in by src/hooks.server.ts). The blog index stays prerendered (its +page.ts).
export const prerender = false;
