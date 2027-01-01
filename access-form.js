// Shared by the home page and the Mk I page.
export function connectAccess(form, status, source) {
  const say = (kind, ...parts) => { status.className = kind; status.replaceChildren(...parts); };
  // Count one form open per page view: the first time someone enters a field. No cookie, and a failure changes nothing.
  form.addEventListener('focusin', () => {
    if (navigator.webdriver) return; // automated tests
    fetch('/api/access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'open', source }),
      keepalive: true,
    }).catch(() => {});
  }, { once: true });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = form.elements.email;
    if (!email.value.trim() || !email.checkValidity()) {
      say('bad', 'Enter an email address, like name@company.com.');
      email.setAttribute('aria-invalid', 'true');
      email.focus();
      return;
    }
    email.removeAttribute('aria-invalid');
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    say('', 'Sending');
    const goal = form.elements.goal?.value || '';
    try {
      const res = await fetch('/api/access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.value, goal, website: form.elements.website?.value || '', source }),
      });
      if (res.ok) {
        form.reset();
        say('good', source === 'mk1' ? "You're on the list. We'll write if Mk I gets made." : "You're on the list. We'll write when there's a place.");
      } else if (res.status === 400) {
        say('bad', "That email address didn't work. Check it and try again.");
      } else if (res.status === 429) {
        say('bad', 'Too many tries from this network. Wait an hour, then try again.');
      } else throw new Error(res.status);
    } catch {
      say('bad', "You're not on the list yet: we couldn't save your details. Try again in a few minutes.");
    } finally {
      button.disabled = false;
    }
  });
}
