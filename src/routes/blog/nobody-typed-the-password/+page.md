---
title: Nobody typed the password
date: 2026-12-27
description: Why some login buttons stay disabled after a password manager fills in the form, and how to fix it if it's your site.
---

<script>
	import LoginDemo from './LoginDemo.svelte';
</script>

I was logging in to my electric company's website in Firefox on my phone. Proton Pass filled in my
login, but the login button stayed disabled until I typed an extra character and deleted it:

<figure>
<video class="aspect-480/534 w-80" controls loop muted preload="metadata" width="480" height="534" poster="/assets/coned-login-autofill-redacted-still.png" aria-label="Screen recording of the electric company's login page on my phone">
<source src="/assets/coned-login-autofill-redacted.mp4" type="video/mp4" />
</video>
<figcaption>Proton Pass fills in both fields, but tapping Log In does nothing. After I type a letter and delete it, the button is enabled and the login works. (I covered up my email address and sped up the loading.)</figcaption>
</figure>

I wanted to know what the button was waiting for, and it turns out to be a key press. Pressing an arrow
key in one of the fields enables it, even when both fields are empty. Filling in both fields without a
key press doesn't. (The company's app doesn't have this problem.)

Here's the same thing in Firefox on my computer, with a small demo that's further down this page:

<figure>
<video class="aspect-645/345" controls muted preload="metadata" width="645" height="345" poster="/assets/firefox-password-autofill-disabled-until-kb-still.png" aria-label="Screen recording of the login demo in Firefox">
<source src="/assets/firefox-password-autofill-disabled-until-kb.mp4" type="video/mp4" />
</video>
<figcaption>Firefox fills in both fields from a saved login. Clicking Log in does nothing until a key is pressed, and then the login works.</figcaption>
</figure>

If you're stuck on a page like this, typing a character and deleting it again should enable the button.

I looked at what five password managers do on desktop when they fill in a form. Four of them, including
Proton Pass's browser extension, simulate typing in some way, so the button gets enabled. Firefox
doesn't, so its button stayed disabled.

I think that's what happened on my phone too. Proton Pass supplies the login there, but Firefox is what
[puts it in the page](https://github.com/mozilla-firefox/firefox/blob/16abb4ad3aec02cf37f2e55b41d734c6ea426ee5/mobile/shared/actors/GeckoViewAutoFillChild.sys.mjs),
the same way it does on desktop.

## Why the button stays disabled

A page like this is trying to stop you from submitting an empty form, so it keeps the button disabled
until it thinks you've filled in both fields. The code might look something like this:

```js
const form = document.querySelector('form');
const button = form.querySelector('button');

form.addEventListener('keyup', () => {
	button.disabled = !(form.email.value && form.password.value);
});
```

The problem is that it only checks when a key is released. If the text got there some other way, the
page doesn't notice, even though it could read both fields if it looked. Firefox filling in a login is
one way that happens, and pasting from the right-click menu is another.

If you use the keyboard you might never see this, because pressing Tab in the email field or Enter in
either field is enough to run the check. If you only use the mouse, you're stuck.

## What each password manager does

I tested this with the demo below on December 13, 2026, using Firefox 160, Chrome 159 and Safari 27.2 on
desktop, and the Proton Pass 1.45 and Bitwarden 2026.11 extensions in Chrome. Apart from that one
login, I haven't tested phones. I also haven't tried 1Password, or extensions in Firefox.

| Password manager       | How it fills in the password             | Login button                   |
| ---------------------- | ---------------------------------------- | ------------------------------ |
| Firefox                | Sets the value, with no key events       | Stays disabled                 |
| Chrome                 | Sets the value and simulates a key press | Enabled after your first click |
| Safari                 | Types it one character at a time         | Enabled                        |
| Proton Pass, Bitwarden | Sets the value and simulates a key press | Enabled                        |

Chrome simulates the key press on purpose. There's a comment about it in
[its source code](https://chromium.googlesource.com/chromium/src/+/762cf1b452a70101e77583247f76f6531ccb293d/third_party/blink/renderer/core/exported/web_form_control_element.cc#161):

> Simulate key events in case the website checks via JS that a keyboard interaction took place.

Chrome needed that first click because, in my test, it filled in the login as the page loaded. When it
does that, it shows you the login but
[doesn't let the page read it](https://chromium.googlesource.com/chromium/src/+/23a7ddfceb46b3e4c1d8e46b0e65c67f9632f695/components/autofill/content/renderer/password_autofill_agent.cc)
until you click or press a key, to make sure you're really using the page.

Firefox
[sets the value](https://github.com/mozilla-firefox/firefox/blob/16abb4ad3aec02cf37f2e55b41d734c6ea426ee5/toolkit/components/passwordmgr/LoginManagerChild.sys.mjs#L3098)
and sends `input` and `change` events, but no key events. I think that's fair, since nobody pressed a
key.

Here's the demo. It uses the code above and logs the events the page gets. If you want to try it
with your own password manager, save a made-up login for `jmuzina.io` first.

<LoginDemo id="demo" />

## How to fix it

I'd rather see this fixed on the site than have Firefox start simulating key presses too. A password
manager can't know which events a site is waiting for, but the site can be written so it doesn't need
any of them.

The simplest way I know is to leave the button enabled, mark the fields as `required`, and let the
browser check them when the form is submitted:

```html
<form method="post" action="/login">
	<label for="email">Email</label>
	<input id="email" name="email" type="email" autocomplete="username" required />

	<label for="password">Password</label>
	<input id="password" name="password" type="password" autocomplete="current-password" required />

	<button type="submit">Log in</button>
</form>
```

People still can't submit an empty form, and the browser tells them which field they missed. You can
try it in the demo's [always-enabled mode](/blog/nobody-typed-the-password?mode=submit#demo).

GOV.UK's design system also
[recommends avoiding disabled buttons](https://design-system.service.gov.uk/components/button/#disabled-buttons),
because they have poor contrast and can confuse people. It doesn't use `required` like I did, though.
It [recommends showing your own error messages](https://design-system.service.gov.uk/patterns/validation/)
instead of the browser's. To do that, leave out `required`, add `novalidate` to the form, and use a
`submit` handler to read the values from the form and check them.

You could also keep the disabled button and listen for `input` instead of `keyup`. Browsers send
`input` when the text changes, whether or not a key was pressed, so that would work in Firefox. In
Chrome, though, the button would still look disabled under two full fields until that first click.
React's `onChange`
[works like that too](https://react.dev/reference/react-dom/components/input#props), so a React form
that checks there would also look disabled in Chrome until you click.

## Checking your own login page

Save a login for your site in Firefox, open the login page in a new tab, and let Firefox fill it in (or
pick the login from its list with the mouse). Then click the login button without touching the
keyboard. If nothing happens, this might be why.

Then do the same in Chrome, but look at the button before you click anything. If it looks disabled under
two full fields, it's waiting for that first click.
