export function animateInitialLoad(targets) {
  if (!window.gsap || !targets) {
    return;
  }

  const { sidebar, header, welcomeCard, composer } = targets;

  const timeline = window.gsap.timeline({ defaults: { ease: 'power2.out' } });
  timeline
    .from(sidebar, { x: -24, opacity: 0, duration: 0.45 }, 0)
    .from(header, { y: -18, opacity: 0, duration: 0.35 }, 0.08)
    .from(composer, { y: 24, opacity: 0, duration: 0.4 }, 0.12);

  if (welcomeCard) {
    timeline.from(welcomeCard, { y: 18, opacity: 0, duration: 0.45 }, 0.18);
  }
}

export function animateWelcomeState(element) {
  if (!window.gsap || !element) {
    return;
  }
  window.gsap.fromTo(element, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.38, ease: 'power2.out' });
}

export function animateMessageIn(element) {
  if (!window.gsap || !element) {
    element?.classList.add('is-shown');
    return;
  }
  window.gsap.to(element, { y: 0, opacity: 1, duration: 0.28, ease: 'power2.out' });
}

export function animateDrawer(sidebar, overlay, isOpen) {
  if (!window.gsap || !sidebar || !overlay) {
    return;
  }

  if (isOpen) {
    overlay.classList.remove('hidden');
    window.gsap.to(overlay, { opacity: 1, duration: 0.2, ease: 'power1.out' });
    window.gsap.to(sidebar, { x: 0, duration: 0.28, ease: 'power2.out' });
    return;
  }

  window.gsap.to(overlay, {
    opacity: 0,
    duration: 0.18,
    ease: 'power1.out',
    onComplete: () => overlay.classList.add('hidden')
  });
  window.gsap.to(sidebar, { x: '-100%', duration: 0.24, ease: 'power2.inOut' });
}

export function animateToast(element) {
  if (!window.gsap || !element) {
    return;
  }
  window.gsap.fromTo(element, { y: -12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.24, ease: 'power2.out' });
}

export function animateThemeFlash() {
  if (!window.gsap) {
    return;
  }

  const flash = document.createElement('div');
  flash.className = 'pointer-events-none fixed inset-0 z-[60]';
  flash.style.background = 'radial-gradient(circle at top right, rgba(255, 227, 106, 0.18), transparent 30%)';
  document.body.appendChild(flash);

  window.gsap.fromTo(
    flash,
    { opacity: 0 },
    {
      opacity: 1,
      duration: 0.15,
      yoyo: true,
      repeat: 1,
      onComplete: () => flash.remove()
    }
  );
}
