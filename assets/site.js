(() => {
  'use strict';

  const icons = () => window.lucide?.createIcons();
  icons();
  document.querySelectorAll('#year').forEach(el => { el.textContent = new Date().getFullYear(); });
  const time = document.querySelector('#mumbai-time');
  if (time) {
    const updateTime = () => { time.textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()) + ' IST'; };
    updateTime();
    setInterval(updateTime, 60000);
  }

  const root = document.documentElement;
  const themeButton = document.querySelector('.theme-toggle');
  const themeMeta = document.querySelector('meta[name=theme-color]');
  const setTheme = dark => {
    root.dataset.theme = dark ? 'dark' : 'light';
    themeMeta?.setAttribute('content', dark ? '#101012' : '#faf8f8');
    if (!themeButton) return;
    const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
    themeButton.setAttribute('aria-pressed', String(dark));
    themeButton.setAttribute('aria-label', label);
    themeButton.title = label;
    themeButton.innerHTML = `<i data-lucide="${dark ? 'sun' : 'moon'}" aria-hidden="true"></i>`;
    icons();
  };
  setTheme(root.dataset.theme === 'dark');
  themeButton?.addEventListener('click', () => {
    const dark = root.dataset.theme !== 'dark';
    setTheme(dark);
    try { localStorage.setItem('rs-theme', dark ? 'dark' : 'light'); } catch (_) { /* private mode */ }
  });

  const menuButton = document.querySelector('.menu-toggle');
  const mobileNav = document.querySelector('#mobile-nav');
  const setMenu = open => {
    if (!menuButton || !mobileNav) return;
    mobileNav.hidden = !open;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    menuButton.title = open ? 'Close navigation' : 'Open navigation';
    menuButton.innerHTML = `<i data-lucide="${open ? 'x' : 'menu'}" aria-hidden="true"></i>`;
    icons();
  };
  menuButton?.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
  mobileNav?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuButton?.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menuButton.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!event.composedPath().includes(document.querySelector('.site-header')) && menuButton?.getAttribute('aria-expanded') === 'true') setMenu(false);
  });
  matchMedia('(min-width: 621px)').addEventListener('change', event => { if (event.matches) setMenu(false); });

  if ('IntersectionObserver' in window) {
    const navLinks = [...document.querySelectorAll('.desktop-nav a, .rail-inner nav a')];
    const sectionObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) navLinks.forEach(link => {
          if (link.hash === '#' + entry.target.id) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-15% 0px -65% 0px', threshold: 0 });
    document.querySelectorAll('main section[id]').forEach(section => sectionObserver.observe(section));
  }

  let toastTimer;
  const notify = message => {
    const toast = document.querySelector('.toast');
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add('visible');
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 3000);
  };
  const copyText = async value => {
    if (navigator.clipboard && window.isSecureContext) {
      try { await navigator.clipboard.writeText(value); return; } catch (_) { /* File previews may deny clipboard permission. */ }
    }
    const field = document.createElement('textarea');
    field.value = value;
    field.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.append(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    if (!copied) throw new Error('Clipboard unavailable');
  };
  document.querySelectorAll('.copy-email').forEach(button => button.addEventListener('click', async () => {
    try { await copyText('riyaansheth@gmail.com'); notify('Email address copied'); }
    catch (_) { notify('Email: riyaansheth@gmail.com'); }
  }));
  document.querySelector('.share-profile')?.addEventListener('click', async () => {
    const url = 'https://riyaansheth.tech/links.html';
    if (navigator.share) {
      try { await navigator.share({ title: 'Riyaan Sheth', text: 'Find me online.', url }); return; }
      catch (error) { if (error.name === 'AbortError') return; }
    }
    try { await copyText(url); notify('Profile link copied'); }
    catch (_) { notify('riyaansheth.tech/links.html'); }
  });

  const projects = {
    leadgen: {
      category: 'Full-stack platform / AI automation', title: 'AI Lead Generation Platform',
      description: 'A connected workflow for finding leads, understanding their fit, and reaching out with context.',
      sections: [
        ['The problem', 'Lead discovery, qualification, and outreach often live in separate tools. Moving data between them creates repetitive work and loses useful context.'],
        ['What I built', ['A full-stack platform with lead discovery and a built-in CRM.', 'LLM-powered qualification to evaluate leads with relevant context.', 'Automated email and WhatsApp outreach connected to the same workflow.']],
        ['My role', 'Backend automation, API integrations, database design, and deployment as part of my AI & Automation internship at DIZRUPT.']
      ],
      tags: ['Laravel', 'JavaScript', 'MySQL', 'Claude / LLM APIs', 'WhatsApp API', 'SMTP'],
      url: 'https://leadgen.outreachtool.xyz/', linkLabel: 'Visit live project'
    },
    payments: {
      category: 'Backend engineering / Financial operations', title: 'Payment Reconciliation System',
      description: 'A repeatable way to compare transaction data with bank settlements and surface the records that need attention.',
      sections: [
        ['The problem', 'Settlement files and transaction records need to agree, even when client-specific fees and inconsistent input files make that comparison difficult.'],
        ['What I built', ['CSV parsing and reconciliation between bank settlements and transaction data.', 'A configurable rules engine for per-client fees.', 'Automatic discrepancy flags so exceptions can be reviewed.']],
        ['My role', 'Built the Python backend, data workflows, rules engine, and MySQL integration, and deployed the system on Railway. The public demo is currently unavailable.']
      ], tags: ['Python', 'MySQL', 'CSV parsing', 'Rules engine', 'REST APIs', 'Railway']
    },
    reviews: {
      category: 'Autonomous agents / Customer experience', title: 'Google Review AI Bot',
      description: 'A review-management agent that brings new reviews and suggested replies into the place a team already works.',
      sections: [
        ['The problem', 'Keeping up with reviews takes time, especially when each reply should feel relevant and consistent with the business.'],
        ['What I built', ['Google Business Profile integration to retrieve new reviews.', 'Context-aware, on-brand response generation with Claude.', 'Telegram notifications and a one-click approval workflow for publishing replies.']],
        ['My role', 'Connected the APIs, built the agentic workflow, and implemented the Python backend and webhook integration.']
      ], tags: ['Python', 'Claude API', 'Google Business Profile API', 'Telegram Bot API', 'Webhooks']
    }
  };
  const dialog = document.querySelector('#project-dialog');
  if (dialog) {
    let trigger;
    document.querySelectorAll('[data-project]').forEach(button => button.addEventListener('click', () => {
      const project = projects[button.dataset.project];
      if (!project) return;
      trigger = button;
      document.querySelector('#dialog-category').textContent = project.category;
      document.querySelector('#dialog-title').textContent = project.title;
      document.querySelector('#dialog-description').textContent = project.description;
      const content = document.querySelector('#dialog-content');
      content.replaceChildren();
      project.sections.forEach(([heading, body]) => {
        const section = document.createElement('section');
        section.className = 'dialog-section';
        const title = document.createElement('h3');
        title.textContent = heading;
        section.append(title);
        if (Array.isArray(body)) {
          const list = document.createElement('ul');
          body.forEach(text => { const item = document.createElement('li'); item.textContent = text; list.append(item); });
          section.append(list);
        } else { const paragraph = document.createElement('p'); paragraph.textContent = body; section.append(paragraph); }
        content.append(section);
      });
      const tags = document.querySelector('#dialog-tags');
      tags.replaceChildren();
      project.tags.forEach(text => { const tag = document.createElement('span'); tag.textContent = text; tags.append(tag); });
      const links = document.querySelector('#dialog-links');
      links.replaceChildren();
      const primary = document.createElement('a');
      primary.className = 'button button-primary';
      primary.href = project.url || 'mailto:riyaansheth@gmail.com?subject=' + encodeURIComponent('Tell me about ' + project.title);
      primary.textContent = project.linkLabel || 'Discuss this project';
      if (project.url) { primary.target = '_blank'; primary.rel = 'noopener noreferrer'; }
      primary.insertAdjacentHTML('beforeend', '<i data-lucide="arrow-up-right" aria-hidden="true"></i>');
      const resume = document.createElement('a');
      resume.className = 'text-link'; resume.href = 'assets/riyaan-sheth-resume.pdf'; resume.download = ''; resume.textContent = 'Download resume';
      resume.insertAdjacentHTML('beforeend', '<i data-lucide="download" aria-hidden="true"></i>');
      links.append(primary, resume);
      icons();
      dialog.showModal();
      dialog.scrollTop = 0;
      document.body.classList.add('modal-open');
      dialog.querySelector('.dialog-close').focus({ preventScroll: true });
    }));
    dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
    let backdropDown = false;
    dialog.addEventListener('pointerdown', event => { backdropDown = event.target === dialog && outsideDialog(event); });
    const outsideDialog = event => {
      const rect = dialog.getBoundingClientRect();
      return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
    };
    dialog.addEventListener('click', event => { if (backdropDown && event.target === dialog && outsideDialog(event)) dialog.close(); });
    dialog.addEventListener('close', () => { document.body.classList.remove('modal-open'); trigger?.focus({ preventScroll: true }); });
  }

})();
