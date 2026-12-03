// Chat assistant widget: asks /chat for an answer and shows it with quick links and suggestion buttons.
(() => {
  const root = document.querySelector('[data-chat]');
  const toggle = document.querySelector('[data-chat-toggle]');
  if (!root || !toggle) return;
  const log = root.querySelector('[data-chat-log]');
  const chipsBox = root.querySelector('[data-chat-chips]');
  const form = root.querySelector('[data-chat-form]');
  const input = root.querySelector('[data-chat-input]');
  const nudge = document.querySelector('[data-chat-nudge]');
  let started = false;

  // Remembers (for this visit only) that the visitor dismissed the invitation. Storage may be blocked.
  const seen = () => { try { return sessionStorage.getItem('bb-chat-nudge') === '1'; } catch { return false; } };
  const markSeen = () => { try { sessionStorage.setItem('bb-chat-nudge', '1'); } catch { /* ignore */ } };
  function hideNudge() {
    if (!nudge) return;
    nudge.hidden = true;
    toggle.classList.remove('is-calling');
    markSeen();
  }

  const safeHref = (href) => typeof href === 'string' && (href.startsWith('/') || href.startsWith('https://') || href.startsWith('tel:'));

  function bubble(kind, text) {
    const el = document.createElement('div');
    el.className = `chat-msg chat-${kind}`;
    el.textContent = text;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }

  function showAnswer(data) {
    if (data.text) bubble('bot', data.text);
    if (data.links && data.links.length) {
      const row = document.createElement('div');
      row.className = 'chat-links';
      for (const l of data.links) {
        if (!safeHref(l.href)) continue;
        const a = document.createElement('a');
        a.href = l.href;
        a.textContent = l.label;
        if (l.href.startsWith('https://')) { a.target = '_blank'; a.rel = 'noopener'; }
        row.appendChild(a);
      }
      log.appendChild(row);
    }
    chipsBox.replaceChildren();
    for (const c of data.chips || []) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c;
      b.addEventListener('click', () => ask(c));
      chipsBox.appendChild(b);
    }
    log.scrollTop = log.scrollHeight;
  }

  async function ask(question) {
    bubble('me', question);
    const wait = bubble('bot', 'Typing…');
    try {
      const res = await fetch(`/chat?q=${encodeURIComponent(question)}`, { headers: { accept: 'application/json' } });
      const data = await res.json();
      wait.remove();
      showAnswer(data);
    } catch {
      wait.remove();
      showAnswer({ text: 'Sorry, I could not answer that. Please use our contact page and the team will help.', links: [{ label: 'Contact us', href: '/contact' }], chips: [] });
    }
  }

  async function start() {
    if (started) return;
    started = true;
    bubble('bot', 'Hi! I am the BrandBay assistant. How can I help you today?');
    try {
      const res = await fetch('/chat', { headers: { accept: 'application/json' } });
      const data = await res.json();
      showAnswer({ text: '', links: [], chips: data.chips });
    } catch { /* suggestions are optional */ }
  }

  function setOpen(open) {
    if (open) hideNudge();
    root.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) { start(); input.focus(); }
  }

  toggle.addEventListener('click', () => setOpen(root.hidden));
  if (nudge) {
    nudge.querySelector('[data-chat-nudge-open]').addEventListener('click', () => setOpen(true));
    nudge.querySelector('[data-chat-nudge-close]').addEventListener('click', hideNudge);
    if (!seen()) {
      // Invite the visitor a few seconds after the page loads, then stop pulsing after a while.
      setTimeout(() => {
        if (!root.hidden || seen()) return;
        nudge.hidden = false;
        toggle.classList.add('is-calling');
        setTimeout(() => toggle.classList.remove('is-calling'), 20000);
      }, 6000);
    }
  }
  root.querySelector('[data-chat-close]').addEventListener('click', () => { setOpen(false); toggle.focus(); });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setOpen(false); toggle.focus(); } });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    input.value = '';
    ask(q);
  });
})();
