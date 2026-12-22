// Shared by the home page and the Mk I page.
export function connectAccess(form, status, source) {
  const say = (kind, ...parts) => { status.className = kind; status.replaceChildren(...parts); };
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
        say('good', "You're on the list. We'll write to you from hello@ogi.space.");
      } else if (res.status === 400) {
        say('bad', "That email address didn't work. Check it and try again.");
      } else if (res.status === 429) {
        say('bad', 'Too many tries from this network. Wait an hour, or email hello@ogi.space.');
      } else throw new Error(res.status);
    } catch {
      const link = document.createElement('a');
      const subject = source === 'mk1' ? 'Mk I glasses' : 'OGI early access';
      link.href = `mailto:hello@ogi.space?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${goal}\n\nReply to: ${email.value}`)}`;
      link.textContent = 'Send it by email instead';
      say('bad', "You're not on the list yet: we couldn't save your details. ", link);
    } finally {
      button.disabled = false;
    }
  });
}
