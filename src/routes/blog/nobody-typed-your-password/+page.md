---
title: Nobody typed your password
date: 2026-12-01
description: Why some login buttons stay disabled after a password manager fills the form, and which layer of the web should fix it.
---

<script>
	import LoginDemo from './LoginDemo.svelte';
</script>

*Draft notes*
DRAFT. Not for publishing as is.

- Reader: people who build forms and design systems. Cut whatever doesn't help them build a
  login form that works with every password manager. Most of them ship framework forms that
  gate on state, not on `keyup`. If a section only speaks to `keyup`, they leave.
- Bracketed [Draft: ...] notes are instructions to self. Delete them as you write.
- Evidence labels: "Source" means read in current browser or extension source on 2026-12-13,
  not tested. "Verify" means unconfirmed. Neither goes in the post as a finding until tested.
- The date is a placeholder. Set it once the findings are written, and move it rather than
  publish with thin findings: they're the only part of the post nobody else has. Add
  `updated` if the results change after publishing.
- Title: "Nobody typed your password". It names the mechanism, not the symptom. Open
  decision: "your" speaks to the person logging in, not the builder, and can read as a breach
  story. "Nobody typed the password" keeps the mechanism. Also consider making the
  description promise the fix.
- Headings: the site builds "On this page" from `##` and `###`. Make each heading a claim, so
  the list reads as the argument. Notes below flag the ones that are still topics.
- One demo, under "What the site is doing". Its mode comes from a query string
  (`?mode=keystroke`, the default, and `?mode=submit`), because a hash
  change doesn't reload the page and fill on load needs a reload. Its own links switch modes;
  later sections link to it as `?mode=submit#demo`, so the reload lands on the demo with the
  same saved login.

What the research changed (2026-12-13, from source, not yet tested):

1. Chrome fakes keystrokes. When its built-in manager fills a field, Blink's
   `SetAutofillValue` (in `WebFormControlElement`) fires `focus`, `keydown`, `input`, `change`,
   `keyup`, `blur`. Its comment: "Simulate key events in case the website checks via JS that a
   keyboard interaction took place." The key events are plain `Event`s, not `KeyboardEvent`s
   (no `.key`), and `isTrusted: true`, since `Node::DispatchScopedEvent` marks them trusted.
   So a `keyup` gate works when you pick an account in Chrome.
2. Chrome's fill on page load shows the value but doesn't set it. `FillFieldAutomatically`
   sets a suggested value and the autofilled state (so `:autofill` matches), for the username
   and the password, and registers both with `PasswordValueGatekeeper`. On the first user
   gesture, the gatekeeper sets the real value through `SetAutofillValue`, with the same faked
   events. So a `keyup` gate wakes up on the first interaction. Whether that first click is
   lost is test 1.
3. Chrome fills on load by default on desktop (`kFillOnAccountSelect` is off by default). It
   waits for you to pick an account instead in incognito, with biometric check before filling
   on, for affiliated, PSL or grouped matches, in cross-origin iframes, on insecure origins,
   on forms that accept passkeys (`webauthn` in `autocomplete`), on single-username
   forms, and a few more (`password_form_filling.cc`).
4. Firefox fakes nothing. `LoginManagerChild` fills with `setUserInput`, which fires `input`,
   plus `change` when the field isn't focused. No key events. The value is readable at once:
   bug 653132, a request to hide it from page script, is WONTFIX. Firefox is the clean repro
   for the hook: a `keyup` gate stays disabled until you type.
5. Bitwarden fakes keystrokes too. Its `InsertAutofillContentService` clicks and focuses the
   field, fires `keydown` and `keyup`, sets `.value`, fires `keydown` and `keyup` again, then
   `input` and `change`. All untrusted. A `keyup` gate works with Bitwarden.
6. So the demo's "Simulate autofill... as an extension would" is wrong for Bitwarden. Its
   events (`input`, `change`, no keys) match Firefox's built-in fill, except for `isTrusted`.
7. React's value tracker probably doesn't bite extensions. It swallows an `input` that follows
   a `.value` write made through React's own setter on the node, which only main-world scripts
   see. Content scripts run in an isolated world and hit the native setter, so React should see
   the change. Reasoned, not tested. The old note ("managers have to call the native setter,
   and some don't") is likely wrong.
8. Where the bug lives, then: a `keyup` gate fails with Firefox's built-in fill, Safari
   (Verify), any manager that doesn't fake keys (1Password: Verify), and Chrome's fill on load
   until the first interaction. A state gate fails while Chrome hides the value, and when a
   fill lands before the page's listeners exist (Firefox bug 1679564, late hydration).
9. The angle this opens: Chrome and Bitwarden fake keystrokes to keep this pattern working.
   Users hit the bug wherever nobody fakes it. The post can say so without picking a villain.

Test plan, in order. Stop and rethink the post if test 1 or 2 surprises you.

1. Chrome, `keystroke` mode, fill on load. Click Log in once and touch nothing else. Does
   that click submit, do nothing, or enable the button for a second click? Decides whether
   Chrome is in the hook at all, and whether clicking a disabled button counts as the gesture.
2. Chrome, `submit` mode, fill on load. Click Log in once. Does `required` validation pass,
   or does an `invalid` entry with 0 chars show the check ran before the value was released?
   Decides the fix.
3. Firefox, `keystroke` mode, fill on load and pick an account. Expect the button to stay
   disabled until you type (source). Also: does `change` fire on the username (bug 1679564)?
4. Safari built-in: does it fill on load at all? Which events fire, and does it use WebKit's
   `setValueForUser` (`input` and `change`)?
5. 1Password, Chrome and Firefox, `keystroke` mode: which events, trusted or not? Forum posts
   say it fires some key events; nothing official.
6. A state-gated form (a framework copy of the value, submit sends the copy). Chrome fill on
   load: after the click releases the value, does the copy update, and does submit send the
   password? The demo has no state mode, so use a throwaway page outside the post.
7. Do managers offer to save a login when submit is canceled and the page doesn't navigate?
   The reader instructions under the demo depend on it.
8. Does the empty-keyframes `animationstart` trick still work in each browser? The demo logs
   `animationstart` in both modes.

Record browser and extension versions and the test date. Present findings as "as of
December 2026". The demo logs `keydown`, `keyup`, `input`, `change`, `animationstart` and
`invalid` per field, with `isTrusted`, `.value.length` and `:autofill`.

[Draft: Hook, two or three sentences. The moment: the manager fills both fields, you click
Log in, nothing happens. You type a space, delete it, and the button wakes up. End on the
question the post answers: whose bug is this?]

[Draft: GIF or short screen recording of it happening. Needs alt text that describes the
sequence, and a still fallback for `prefers-reduced-motion`. Record it in Firefox with the
built-in manager: per source, it's the clean repro. Use Chrome's fill on load only if test 1
shows the first click is lost.]

[Draft: Stakes, one or two sentences. Source: Mayer, Munyendo, Mazurek and Aviv, "Why Users
(Don't) Use Password Managers at a Large Educational Institution". Survey of 277 faculty,
staff and students at one private US university, February 2021: 77% used a password manager,
mostly the browser's built-in one (60%). Check in the paper whether 60% is of everyone or of
manager users before quoting it. Say what it measures: exposure, not failures. The sharper
stake: the form fails the people following security advice. True hand-typers aren't
affected.]

[Draft: Thesis in one or two sentences. Gating the button on the page's copy of the value,
kept current by events, always looked reasonable and was always fragile. A `keyup` gate is
the extreme case. Each layer (site, browser, password manager) acts sensibly for its own
reasons, and some fake keystrokes to keep the pattern alive. Today only the site can fix it:
stop gating, and read the values from the form when it's submitted. Tease the strangest fact
here: Chrome shows the password and tells the page the field is empty.]

## What the site is doing

[Draft: Heading is a topic; make it a claim. Show the pattern, then argue it's reasonable
from the site's side before taking it apart. The designer wants "you can't submit yet." The
developer turns "has the user entered something?" into "has a key been pressed?"]

```html
<form id="login">
	<label for="email">Email</label>
	<input id="email" type="email" autocomplete="username" />

	<label for="password">Password</label>
	<input id="password" type="password" autocomplete="current-password" />

	<button type="submit" disabled>Log in</button>
</form>

<script>
	const form = document.getElementById('login');
	const button = form.querySelector('button');

	form.addEventListener('keyup', () => {
		button.disabled = !(form.email.value && form.password.value);
	});
</script>
```

[Draft: Then the version most readers ship, one level up: a framework keeps its own copy of
each field, gates on the copy, and submits the copy. Framework-neutral, so nobody reads it as
a React post. This is what the fix has to cover.]

```js
const values = { email: '', password: '' };

form.addEventListener('input', (event) => {
	values[event.target.id] = event.target.value;
	button.disabled = !(values.email && values.password);
});

form.addEventListener('submit', (event) => {
	event.preventDefault();
	logIn(values.email, values.password);
});
```

[Draft: Lead-in. The demo says how to try it (own manager or the simulate button) and how
the two differ. Here, add what readers who use their own manager need: most won't have a
login saved for this site, so type anything, let the manager save it, then reload (test 7).
Say the demo has three modes, this is the first, and switching reloads the page so the
manager fills it again. Things to point out: the simulate button leaves Log in disabled;
Cmd+V or Ctrl+V enables it (the `keyup` after the paste), but right-click paste doesn't.
Say which managers the reader can expect to see it with: Firefox's built-in, yes; Chrome's
and Bitwarden's fake keys and get through (research 1 and 5).]

[Draft: The demo's "as an extension would" is wrong for Bitwarden (research 6). Decide what
Simulate autofill stands for before writing this lead-in.]

<LoginDemo id="demo" />

[Draft: Point out the proxy. A keystroke, or an event, stands in for "the user entered
something." That link held when everyone typed. Autofill breaks it.]

[Draft: Enter doesn't save you. Implicit submission goes through the form's default button,
and a disabled default button blocks it. Link the HTML spec's implicit submission section.]

## A keystroke isn't input

[Draft: The conceptual core. List every way text gets into a field, and note which ones
fire key events. Rows marked "Source" come from reading the code (research notes above);
replace them with test results.]

| How the text arrived                    | Key events?          | `input` event?         | Page can read it?      |
| --------------------------------------- | -------------------- | ---------------------- | ---------------------- |
| Typing on a keyboard                    | yes                  | yes                    | yes                    |
| Paste (shortcut)                        | the shortcut         | yes                    | yes                    |
| Paste (right-click or long-press)       | no                   | yes                    | yes                    |
| Voice dictation, switch access          | [Verify]             | [Verify]               | yes                    |
| Chrome's manager, you picked an account | faked (Source)       | yes (Source)           | yes                    |
| Chrome's manager, filled on page load   | faked, after you act | after you act (Source) | not until you interact |
| Firefox's manager                       | no (Source)          | yes (Source)           | yes                    |
| Safari's manager                        | [Verify]             | [Verify]               | [Verify]               |
| Bitwarden                               | faked, untrusted     | faked, untrusted       | yes                    |
| 1Password                               | [Verify]             | [Verify]               | yes                    |

[Draft: The post's one accessibility paragraph. Everywhere else, refer back here. Two points.
Keystroke gating fails anyone who doesn't enter text with a keyboard, not only password
manager users: the dictation, switch access and right-click paste rows. And the disabled
button was fragile before password managers enter the story. GOV.UK Design System, checked
2026-12-13: "Disabled buttons have poor contrast and can confuse some users, so avoid them if
possible." A disabled button doesn't say why it's disabled, and often can't be focused, so
keyboard and screen reader users may never find it. This is the "always fragile" half of the
thesis.]

## Two kinds of password manager

[Draft: Heading is a topic; make it a claim. This section now carries the findings: open it
with the test date, versions and OS, and put each result where it's the evidence. The full
table moves to the end. Frame it as inside the browser vs. outside it.]

### Inside the browser

[Draft: Lead with the security story, the most interesting part of the post. Chromium doesn't
expose values filled on page load to page script until the user interacts with the page. The
current source does this for the username as well as the password. Its comment: "Wait to fill
until a user gesture occurs. This is to make sure that we do not fill in the DOM with a
password until we believe the user is intentionally interacting with the page." Threat: a page
silently harvesting credentials from a hidden form or iframe. Contrast: Firefox exposes the
value at once and closed a request to hide it (bug 653132) as WONTFIX.]

```js
// Chrome, page just loaded, built-in manager has filled the form, nothing clicked yet.
// You can see dots in the field.
document.getElementById('password').value; // ''
document.getElementById('password').matches(':autofill'); // true
```

[Draft: Replace the comments above with real output from the test page, with the Chrome
version. The source says this is what you'll see (research 2).]

[Draft: Then why it can do that. The built-in manager is the browser. It fills from inside
the engine, so it can do things page code can't: show a value while hiding it from the page,
mark the field as autofilled (`:autofill`), and fire key events the page trusts.]

[Draft: Then the finding that sets this post apart: Chrome fakes the keystroke, on purpose,
for forms like the one above (research 1). Quote the Blink comment. Firefox doesn't (research
4), and that difference decides who sees the bug. Safari from test 4.]

[Draft: Fill on load vs. fill on select. Chrome and Firefox fill on load by default (Firefox:
`signon.autofillForms`), with Chrome's exceptions in research 3. Forms that offer passkeys
skip Chrome's fill on load, a hook for the passkeys line later. Safari: test 4. Extensions
mostly fill on select.]

### Outside the browser

[Draft: An extension fills from a content script. To the page, it's more JavaScript that sets
`.value` and dispatches events, and it has to guess which events this site listens for.
Bitwarden guesses broadly: key events, then `input` and `change` (research 5). 1Password from
test 5. Say which managers get through the keystroke form and which don't.]

```js
password.value = 'correct horse battery staple';
password.dispatchEvent(new Event('input', { bubbles: true }));
password.dispatchEvent(new Event('change', { bubbles: true }));
// The keystroke-gated button stays disabled: no keyup.

password.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
// Now it enables, although all three events have isTrusted: false.
```

[Draft: Verify the comments above in the first demo's console. The fake `keyup` working is
what Bitwarden relies on (research 5), so this block is evidence now, not a curiosity.]

[Draft: `isTrusted` in one or two sentences, as the limit rather than the cause. Script-made
events are always `isTrusted: false`. Chrome's own fakes are trusted (research 1). So a site
that checks `isTrusted` accepts Chrome's fake keystroke and rejects Bitwarden's. Point: an
extension can never fully pass as a person.]

[Draft: Frameworks, one or two sentences, only if test 6 or a React test supports it. The
old claim about React's value tracker likely doesn't apply to extensions (research 7). What
does apply to frameworks is the state gate from "What the site is doing".]

## The fix

[Draft: Keep this short. Two parts. Don't gate the button: delete `disabled`, mark `required`
on the fields and let the browser's own validation stop an empty submit. And read the values
from the form when it's submitted, not from a copy: an enabled button that submits an empty
copy is the same bug.]

```html
<form id="login" method="post" action="/login">
	<label for="email">Email</label>
	<input id="email" name="email" type="email" autocomplete="username" required />

	<label for="password">Password</label>
	<input id="password" name="password" type="password" autocomplete="current-password" required />

	<button type="submit">Log in</button>
</form>
```

[Draft: The payoff for test 2. Clicking the button is the user interaction that releases
Chrome's hidden value, so validating on submit just works. Give the result with the Chrome
version. Rewrite this section if it fails.]

[Draft: Link to the demo in this mode: `?mode=submit#demo`. Same saved login, so readers can
compare its log with the keystroke mode's.]

### Your own error messages

[Draft: Heading is a placeholder. This is the version most design-system readers will use,
since designs that wanted a disabled button rarely accept the browser's own bubbles. One
sentence: keep the button enabled, validate in the submit handler, and read the values from
the form.]

```html
<form id="login" method="post" action="/login" novalidate>
	<label for="email">Email</label>
	<input id="email" name="email" type="email" autocomplete="username" required />
	<p id="email-error" hidden>Enter your email address.</p>

	<label for="password">Password</label>
	<input id="password" name="password" type="password" autocomplete="current-password" required />
	<p id="password-error" hidden>Enter your password.</p>

	<button type="submit">Log in</button>
</form>

<script>
	const form = document.getElementById('login');

	form.addEventListener('submit', (event) => {
		event.preventDefault();
		let firstInvalid = null;

		for (const field of [form.email, form.password]) {
			const error = document.getElementById(`${field.id}-error`);
			const valid = field.checkValidity();
			error.hidden = valid;
			field.setAttribute('aria-invalid', String(!valid));
			// A description pointing at a hidden element is still read out
			if (valid) field.removeAttribute('aria-describedby');
			else field.setAttribute('aria-describedby', error.id);
			firstInvalid ??= valid ? null : field;
		}

		if (firstInvalid) {
			firstInvalid.focus();
			return;
		}

		// From the form, not a copy kept up to date by events
		const { email, password } = Object.fromEntries(new FormData(form));
		logIn(email, password);
	});
</script>
```

[Draft: Design systems and component libraries have the most leverage: one fix reaches every
form built with them. Say it here, as the call to action for the reader.]

[Draft: Give the reader the argument for their designer. The design's goal ("you can't
submit yet") is better met by an enabled button and a clear error on submit. Cite GOV.UK,
back in the accessibility paragraph.]

[Draft: A test readers can run on their own login page in 30 seconds: save a login, reload,
let the browser fill it, click Log in without touching anything else. Run it in Firefox and
Chrome.]

[Draft: One sentence on reach, only if verified: the same gate breaks other autofill, like
one-time codes (`autocomplete="one-time-code"`) and addresses at checkout. Evidence so far is
one Vuetify issue saying iOS fills a code with `input` events and no key events.]

<details class="my-4">
<summary class="cursor-pointer rounded-md focus-ring">[Draft: summary text] If the button has to stay disabled</summary>

[Draft: Fallback, labeled as one, so it doesn't undercut the punchline. Collapsed and last,
because readers copy the last code they see. If a stakeholder insists on gating, the least
broken version. It still needs the submit handler above to read from the form.]

```js
function hasValue(field) {
	return field.value !== '' || field.matches(':autofill');
}

function updateSubmit() {
	button.disabled = ![form.email, form.password].every(hasValue);
}

form.addEventListener('input', updateSubmit);
form.addEventListener('change', updateSubmit);
// Built-in fills on page load may fire neither event. See the CSS below.
form.addEventListener('animationstart', updateSubmit);
updateSubmit();
```

```css
input:autofill {
	animation-name: autofill-detected;
}

@keyframes autofill-detected {
	from {
	}
	to {
	}
}
```

[Draft: Stress that `hasValue` trusts `:autofill` without reading the value. That's fine,
because the button only gates the click. Validation still runs on submit.]

[Draft: Say whether a built-in fill on page load fired `animationstart` in each browser
(test 8). No demo link: the demo doesn't run this code.]

</details>

## Whose job is it?

[Draft: Heading is a question; make it a claim. Short: the thesis already answered it. One
short paragraph per layer, least to most able to fix it. Resolve the tension with the thesis
here: no layer is wrong on its own, only one can fix it, and that layer already had a reason
to drop the pattern.]

[Draft: Users. The space-and-delete trick works, but it's folklore. Nobody should need to
know it, and it leaves out everyone in the accessibility paragraph. Refer back; don't repeat
it.]

[Draft: Password managers. Already faking keystrokes to get through (Chrome, Bitwarden), and
still guessing per site. An extension's events can't be trusted.]

[Draft: Browsers can't stop sites relying on proxies, but they can give sites a real
signal.]

- `:autofill`: tells the page "the browser filled this" even when `.value` reads `''`. Only
  covers built-in fills. Not Baseline: web-features moved it from Baseline low to not
  Baseline on 2026-01-29 (PR 3731), because Firefox matches it only for autofilled username
  and password fields (bug 1923525). That's all a login form needs.

[Draft: One sentence on the long term: passkeys leave no typed secret and no event to fake,
but passwords still carry most logins.]

## Back to the button

[Draft: Close on the hook. The space you typed and deleted was a real keystroke for a form
that wanted proof of a person. Chrome and Bitwarden send a fake one for you; Firefox doesn't.
The fix is to stop asking for it.]

## Full test results

[Draft: Every `?` is a result to fill in from the test page. Add a 1Password Firefox row only
if it differs.]

<details class="my-4">
<summary class="cursor-pointer rounded-md focus-ring">Full test results</summary>

<div class="mt-2 overflow-x-auto **:whitespace-nowrap rounded-md focus-ring" role="region" aria-label="Test results" tabindex="0">

| Browser | Manager and mode     | Key events | `input` | `change` | Readable before interaction | Readable after a click | `:autofill` |
| ------- | -------------------- | ---------- | ------- | -------- | --------------------------- | ---------------------- | ----------- |
| Chrome  | Built-in, on load    | ?          | ?       | ?        | ?                           | ?                      | ?           |
| Chrome  | Built-in, picked one | ?          | ?       | ?        | ?                           | ?                      | ?           |
| Chrome  | 1Password            | ?          | ?       | ?        | ?                           | ?                      | ?           |
| Chrome  | Bitwarden            | ?          | ?       | ?        | ?                           | ?                      | ?           |
| Firefox | Built-in, on load    | ?          | ?       | ?        | ?                           | ?                      | ?           |
| Firefox | Built-in, picked one | ?          | ?       | ?        | ?                           | ?                      | ?           |
| Firefox | 1Password            | ?          | ?       | ?        | ?                           | ?                      | ?           |
| Firefox | Bitwarden            | ?          | ?       | ?        | ?                           | ?                      | ?           |
| Safari  | Built-in             | ?          | ?       | ?        | ?                           | ?                      | ?           |
| Safari  | 1Password            | ?          | ?       | ?        | ?                           | ?                      | ?           |

</div>
</details>

*Draft notes*
Sources (checked 2026-12-13 unless marked; find and check the rest before publishing):

- [GOV.UK Design System, Button component](https://design-system.service.gov.uk/components/button/):
  "Disabled buttons have poor contrast and can confuse some users, so avoid them if
  possible." Wording confirmed on the live page.
- [Blink `SetAutofillValue`](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/core/exported/web_form_control_element.cc):
  the faked `keydown` and `keyup`. Link a fixed revision, not `main`, when publishing.
- [Chromium `PasswordAutofillAgent`](https://chromium.googlesource.com/chromium/src/+/main/components/autofill/content/renderer/password_autofill_agent.cc):
  `FillFieldAutomatically` and `PasswordValueGatekeeper`. Same: link a fixed revision.
- [Chromium `password_form_filling.cc`](https://chromium.googlesource.com/chromium/src/+/main/components/password_manager/core/browser/password_form_filling.cc):
  when Chrome waits for an account to be picked instead of filling on load.
- [Chromium code review 163843002](https://codereview.chromium.org/163843002/): the original
  gatekeeper (2014). A 2018 change to gate the username was reverted; the current source
  gates it anyway, so cite the source, not the revert.
- [Firefox `LoginManagerChild.sys.mjs`](https://searchfox.org/mozilla-central/source/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs)
  and `HTMLInputElement::SetUserInput`: `input`, plus `change` when unfocused.
- [Firefox bug 653132](https://bugzil.la/653132): hide autofilled passwords from page script.
  RESOLVED WONTFIX.
- [Firefox bug 1679564](https://bugzil.la/1679564): dispatch `change` after page script has
  run. NEW, last changed 2022.
- [Firefox bug 1247245](https://bugzil.la/1247245): don't autofill invisible forms.
  ASSIGNED, active November 2026. The harvesting rationale, from Firefox's side.
- [Firefox bug 1923525](https://bugzil.la/1923525): `:autofill` doesn't match form-history
  fills. NEW.
- Firefox bug: make `signon.autofillForms = false` the default (parity-safari). Not found
  yet.
- [WebKit `setValueForUser`](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/html/HTMLInputElement.cpp):
  fires `input` and `change`. Whether Safari's closed-source fill uses it: test 4.
- [Bitwarden's autofill content script](https://github.com/bitwarden/clients/blob/main/apps/browser/src/autofill/services/insert-autofill-content.service.ts):
  the faked events. Last changed 2026-10-16; link that commit.
- [1Password community: key events on every input](https://1password.community/discussion/comment/320216):
  a community reply says it fires "some key events". Weak; test 5 replaces it.
- [React issue 10135](https://github.com/facebook/react/issues/10135): value tracker and
  dispatched events. Only if the frameworks sentence survives.
- [MDN: `:autofill`](https://developer.mozilla.org/en-US/docs/Web/CSS/:autofill)
- [MDN: `Event.isTrusted`](https://developer.mozilla.org/en-US/docs/Web/API/Event/isTrusted)
- [web-features: `:autofill`](https://github.com/web-platform-dx/web-features/blob/main/features/autofill.yml)
  and PR 3731 (Baseline low to not Baseline, 2026-01-29)
- [Stakes study](https://par.nsf.gov/servlets/purl/10343095): Mayer, Munyendo, Mazurek,
  Aviv. Find its venue and year for the citation.
- [Vuetify issue 14801](https://github.com/vuetifyjs/vuetify/issues/14801): iOS one-time code
  fill fires `input`, no key events. Only for the reach sentence.
- HTML spec, implicit submission: a disabled default button blocks Enter.
