---
title: Nobody typed the password
date: 2026-12-01 # Placeholder: set the publish date once the findings are written.
description: Why some login buttons stay disabled after a password manager fills the form, and which layer of the web should fix it.
---

<script>
	import LoginDemo from './LoginDemo.svelte';
</script>

[Draft: Hook, two or three sentences, in your voice. Match the clip: you pick your login from
Firefox's dropdown, both fields fill, you click Log in and nothing happens. A key press wakes the
button up. End on the question the post answers.]

<figure>
<video class="aspect-645/345" controls muted preload="metadata" width="645" height="345" poster="/assets/firefox-password-autofill-disabled-until-kb-still.png" aria-label="Screen recording of the login demo in Firefox">
<source src="/assets/firefox-password-autofill-disabled-until-kb.mp4" type="video/mp4" />
</video>
<figcaption>Firefox, with fill on page load turned off. The login is picked from Firefox's dropdown, and both fields fill. Clicking Log in does nothing, and the demo logs "Log in clicked while disabled". A key press enables the button, and the login goes through.</figcaption>
</figure>

[Draft: Stakes, one or two sentences. Mayer, Munyendo, Mazurek and Aviv, "Why Users (Don't) Use
Password Managers at a Large Educational Institution", USENIX Security 2022
([paper](https://par.nsf.gov/servlets/purl/10343095)): 277 people at one private US university,
February 2021. 77% of them use a password manager, and 60% use a browser's built-in one. Counting
the manager each person uses most, Chrome's is first, for 114 of the 212 manager users (54%).
Firefox's built-in manager is the main one for 9 of them (about 4%). 49% of manager users named
autofill as what they like most. It measures exposure, not failures. Say plainly who this bug
reaches: people who use Firefox's built-in manager and click.]

[Draft: Thesis in one or two sentences. A keystroke stands in for "the user entered something".
Autofill breaks that link, and every manager tested except Firefox's types or fakes a keystroke,
which keeps it alive. Today only the site can fix it: stop gating, and read the values from the form
when it's submitted.]

## What the site is doing

[Draft: Heading is a topic; make it a claim. Show the pattern, then argue it's reasonable from the
site's side before taking it apart. The designer wants "you can't submit yet." The developer turns
"has the user entered something?" into "has a key been pressed?"]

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

## A keystroke isn't input

[Draft: The conceptual core, a sentence or two before the table: text reaches a field in more ways
than typing, and only some of them press a key.]

| How the text arrived                  | Key events?                                         | `input` event?                   | Page can read it? |
| ------------------------------------- | --------------------------------------------------- | -------------------------------- | ----------------- |
| Typing                                | yes                                                 | yes                              | yes               |
| Chrome's manager, filled on page load | faked and trusted, on your first click or key press | on your first click or key press | not until then    |
| Safari's manager                      | trusted: it types the password one key at a time    | yes, for each character          | yes               |
| Proton Pass, Bitwarden                | faked, untrusted                                    | faked, untrusted                 | yes               |
| Firefox's manager                     | none                                                | yes                              | yes               |

Tested on December 13, 2026, on desktop: Chrome 159 on Linux, Firefox 160 on Ubuntu, Safari 27.2 on
macOS 27.2.1, and the Proton Pass 1.45 and Bitwarden 2026.11 extensions in Chrome. Not tested:
1Password, extensions in Firefox, and phones.

## Who gets stuck

[Draft: The post's one accessibility paragraph, in your voice. In Firefox, keyboard users get past
the gate by accident: the `keyup` from Tab or Enter lands in the form. Enter alone doesn't submit
past a disabled button, because
[implicit submission](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#implicit-submission)
clicks the default button only if it isn't disabled, but the `keyup` from the first Enter enables it, and
the second submits. People who click get stuck, and likely voice-control and switch users too (not
tested). Link the case against disabled buttons instead of arguing it again: GOV.UK Design System,
"Disabled buttons have poor contrast and can confuse some users, so avoid them if possible"
([GOV.UK](https://design-system.service.gov.uk/components/button/#disabled-buttons)), and Adrian
Roselli, "Don't Disable Form Controls", February 10, 2024
([Roselli](https://adrianroselli.com/2024/02/dont-disable-form-controls.html)).]

## Everyone else pretends to type

[Draft: Heading is your thesis; keep or replace it. Frame the evidence below in a sentence: every
manager but Firefox's gets through by pressing, or pretending to press, a key.]

Chrome fills on page load, then holds the value back from the page until your first click or key
press. It releases it with trusted `keydown`, `input`, `change` and `keyup`, so the `keyup` enables
the button before the click lands, and one click logs in. It fakes the keys on purpose, as seen in
[Chrome](https://chromium.googlesource.com/chromium/src/+/762cf1b452a70101e77583247f76f6531ccb293d/third_party/blink/renderer/core/exported/web_form_control_element.cc#161):
"Simulate key events in case the website checks via JS that a keyboard interaction took place."
Safari types the password one character at a time, with trusted `keydown`, `input` and `keyup` for
each. Proton Pass fakes `keydown`, `keyup`, `input` and `change`, and
[Bitwarden](https://github.com/bitwarden/clients/blob/6f2ee59d7f2a034df10d674fae4b4bfe0cc72ebe/apps/browser/src/autofill/services/insert-autofill-content.service.ts)
fakes the key events twice, before and after it sets the value. Only
[Firefox](https://github.com/mozilla-firefox/firefox/blob/16abb4ad3aec02cf37f2e55b41d734c6ea426ee5/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L3098)
sets the value with `input` and `change` and no key events at all.

Events a script creates have `isTrusted: false`, and the browser's own have `true`. A site that
checks it would accept Chrome's and Safari's key events and reject Proton Pass's and Bitwarden's.

The demo below is the form from above, with a log of what the page sees. Fill it with your password
manager and click Log in.

<LoginDemo id="demo" />

<details class="my-4">
<summary class="cursor-pointer rounded-md focus-ring">Try it with your own password manager</summary>

Save a made-up login for `jmuzina.io`. The demo sends nothing, so your browser won't offer to save
one. In Chrome, add it in Google Password Manager, at `chrome://password-manager`. In Firefox, add it
in the password manager settings. In Safari, type it into the demo and reload the page.

Then open this post in a new tab and click Log in without touching the keyboard. Firefox fills on
page load only when it has one saved login for the site
([Firefox](https://github.com/mozilla-firefox/firefox/blob/16abb4ad3aec02cf37f2e55b41d734c6ea426ee5/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L3013)),
so with more, pick yours from its list with the mouse. Chrome doesn't fill on page load in an
incognito window
([Chrome](https://chromium.googlesource.com/chromium/src/+/dc01652df05dc0552a2479e456b4bff96b6a86a2/components/password_manager/core/browser/password_form_filling.cc)).

Without a password manager, press Fill without key events. Like Firefox's manager, it fires `input`
and `change` but no key events, though its events are untrusted and the fields don't match
`:autofill`.

</details>

## Why only the site can fix it

[Draft: In your words. The built-in manager is the browser: it fills from inside the engine, so it
can show a value while hiding it from the page, mark the field as autofilled (`:autofill`), and fire
key events the page trusts. An extension is more JavaScript on the page that sets `.value`, fires
events, and has to guess which ones this site listens for. Neither can know what a site counts as
proof of typing. The site can stop asking for it.]

Chrome holds a value back from the page for a reason, as seen in
[Chrome](https://chromium.googlesource.com/chromium/src/+/23a7ddfceb46b3e4c1d8e46b0e65c67f9632f695/components/autofill/content/renderer/password_autofill_agent.cc):
"Wait to fill until a user gesture occurs. This is to make sure that we do not fill in the DOM with a
password until we believe the user is intentionally interacting with the page." Firefox lets the
page read the value at once, and declined to hide it ([bug 653132](https://bugzil.la/653132)).

## The fix

[Draft: Keep this short. Two parts. Don't gate the button: delete `disabled`, mark `required` on the
fields and let the browser's own validation stop an empty submit. And read the values from the form
when it's submitted, not from a copy kept current by events, which a fill without the events it
expects would leave empty.]

```html
<form id="login" method="post" action="/login">
	<label for="email">Email</label>
	<input id="email" name="email" type="email" autocomplete="username" required />

	<label for="password">Password</label>
	<input id="password" name="password" type="password" autocomplete="current-password" required />

	<button type="submit">Log in</button>
</form>
```

[Draft: The payoff, in your words: clicking the button is the interaction that releases Chrome's
hidden value, so validating on submit just works.]

In Chrome 159, one click on the always-enabled button released the values, `required` passed, and
the submit read the saved login's 13 characters. Safari 27.2 submitted the full values too. Compare
it in the demo's [always-enabled mode](/blog/nobody-typed-the-password?mode=submit#demo).

### Your own error messages

[Draft: Heading is a placeholder. This is the version most design-system readers will use, since
designs that wanted a disabled button rarely accept the browser's own bubbles. One sentence: keep the
button enabled, validate in the submit handler, and read the values from the form.]

```html
<form id="login" method="post" action="/login" novalidate>
	<label for="email">Email</label>
	<input id="email" name="email" type="email" autocomplete="username" required />
	<p id="email-error" hidden>Enter an email address, like name@example.com.</p>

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

[Draft: Design systems and component libraries have the most leverage: one fix reaches every form
built with them. Say it here, as the call to action. Give the reader the argument for their
designer: the design's goal ("you can't submit yet") is better met by an enabled button and a clear
error on submit. Point back to the GOV.UK link in "Who gets stuck".]

To check your own login page, save a login for it in Firefox's built-in password manager. Open the
page in a new tab, let Firefox fill the form, or pick the login from its list with the mouse, and
click Log in without touching the keyboard. If the button stays disabled, it may be waiting for a
keystroke.

<details class="my-4">
<summary class="cursor-pointer rounded-md focus-ring">If the button has to stay disabled</summary>

[Draft: Fallback, labeled as one, so it doesn't undercut the punchline. Collapsed and last, because
readers copy the last code they see. If a stakeholder insists on gating, the least broken version.
It still needs the submit handler above to read from the form.]

```js
// Add to the script above, and put disabled back on the button
const button = form.querySelector('button');

function hasValue(field) {
	if (field.value !== '') return true;
	// Throws in browsers that don't know the selector
	try {
		return field.matches(':autofill');
	} catch {
		return false;
	}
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

`:autofill` tells the page "the browser filled this" even when `.value` reads `''`. It only covers
built-in fills: neither Proton Pass nor Bitwarden matched it. It isn't Baseline:
[web-features](https://github.com/web-platform-dx/web-features/blob/main/features/autofill.yml)
moved it from Baseline low to not Baseline on January 29, 2026, because Firefox matches it only for
autofilled username and password fields ([bug 1923525](https://bugzil.la/1923525)). That's all a
login form needs.

[Draft: Stress that `hasValue` trusts `:autofill` without reading the value. That's fine, because
the button only gates the click. Validation still runs on submit.]

In the tests above, Chrome fired `animationstart` for a fill on page load before the page could read
the value, and Safari fired it after the last typed character. [Draft: Firefox: did a fill fire
`animationstart`?]

</details>

## Back to the button

[Draft: Close on the hook, and fold in "whose job is it". No layer is wrong on its own, and only the
site can fix it for every manager. Users: nobody should need a trick to get past a button, and it
leaves out the people in "Who gets stuck". Password managers: every one tested except Firefox's
types or fakes a keystroke to get through, and extensions still guess per site; their events can't
be trusted. Browsers: `:autofill` gives sites a partial signal for built-in fills only, and it isn't
Baseline. Sites: the one layer that can stop asking for proof of a keystroke.]

## Full test results

<details class="my-4">
<summary class="cursor-pointer rounded-md focus-ring">Show the table</summary>

<!-- A table wider than the screen scrolls, and a box that scrolls needs focus to scroll by keyboard. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="mt-2 overflow-x-auto **:whitespace-nowrap rounded-md focus-ring" role="region" aria-label="Test results" tabindex="0">

| Browser     | Manager             | Filled       | Key events                            | `input`   | `change`      | Value readable           | `:autofill`        | Keystroke gate                  |
| ----------- | ------------------- | ------------ | ------------------------------------- | --------- | ------------- | ------------------------ | ------------------ | ------------------------------- |
| Chrome 159  | Built-in            | on load      | faked, trusted, on first click or key | with them | with them     | after first click or key | yes, at once       | one click logs in               |
| Firefox 160 | Built-in            | on load      | none                                  | yes       | yes           | at once                  | after the events   | stuck until a key               |
| Firefox 160 | Built-in            | picked       | none                                  | yes       | email on blur | at once                  | not recorded       | stuck, unless picked with Enter |
| Safari 27.2 | Built-in            | picked       | typed, trusted                        | per key   | on blur       | per key                  | after the last key | passes                          |
| Chrome 159  | Proton Pass 1.45.0  | picked       | faked, untrusted                      | faked     | faked         | at once                  | no                 | passes                          |
| Chrome 159  | Bitwarden 2026.11.1 | not recorded | faked, untrusted, twice               | faked     | faked         | at once                  | no                 | passes                          |

</div>

Firefox's picked row is with fill on load turned off: `signon.autofillForms` set to `false`. Safari
doesn't fill on load; it asks for Touch ID when you focus a field. Safari Technology Preview 256
matched Safari 27.2.

[Draft: Safari's email events were cut off by the old log limit. Confirm Safari types the email one
character at a time too.]

</details>
