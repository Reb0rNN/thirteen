(() => {
  'use strict';

  const ICON_SPRITE = 'assets/icons/icons.svg';
  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
  const DESKTOP_LAYOUT = window.matchMedia('(min-width: 900px)');
  const SCROLLED_THRESHOLD = 24;
  const HERO_PARALLAX_SPEED = 0.12;

  const formatTime = (totalSeconds) => {
    if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = Math.floor(totalSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  };

  const onNextFrame = (callback) => {
    let frameId = 0;
    return () => {
      if (frameId) return;
      frameId = requestAnimationFrame(() => {
        frameId = 0;
        callback();
      });
    };
  };

  const initHeaderState = () => {
    const header = document.querySelector('[data-header]');
    if (!header) return;

    const update = () => {
      header.classList.toggle('is-scrolled', window.scrollY > SCROLLED_THRESHOLD);
    };

    window.addEventListener('scroll', onNextFrame(update), { passive: true });
    update();
  };

  const initMobileMenu = () => {
    const header = document.querySelector('[data-header]');
    const toggle = document.querySelector('[data-menu-toggle]');
    const nav = document.querySelector('[data-nav]');
    if (!header || !toggle || !nav) return;

    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';

    const setOpen = (open) => {
      header.classList.toggle('is-menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    };

    toggle.addEventListener('click', () => setOpen(!isOpen()));

    nav.addEventListener('click', (event) => {
      if (event.target instanceof Element && event.target.closest('a')) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isOpen()) {
        setOpen(false);
        toggle.focus();
      }
    });

    DESKTOP_LAYOUT.addEventListener('change', (event) => {
      if (event.matches) setOpen(false);
    });
  };

  const initRevealOnScroll = () => {
    const items = document.querySelectorAll('[data-reveal]');
    document.documentElement.classList.add('js');

    if (!('IntersectionObserver' in window) || REDUCED_MOTION.matches) {
      items.forEach((item) => item.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
    );

    items.forEach((item) => observer.observe(item));
  };

  const initHeroParallax = () => {
    const frame = document.querySelector('[data-hero-art]');
    if (!frame || REDUCED_MOTION.matches) return;

    const update = () => {
      const offset = Math.min(window.scrollY, window.innerHeight) * HERO_PARALLAX_SPEED;
      frame.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
    };

    window.addEventListener('scroll', onNextFrame(update), { passive: true });
    update();
  };

  const initProjectToggles = () => {
    document.querySelectorAll('[data-project-toggle]').forEach((toggle) => {
      toggle.addEventListener('click', () => {
        const card = toggle.closest('.project-card');
        const open = toggle.getAttribute('aria-expanded') !== 'true';
        toggle.setAttribute('aria-expanded', String(open));
        card?.classList.toggle('is-open', open);
      });
    });
  };

  const pauseOtherAudio = (current) => {
    document.querySelectorAll('[data-audio]').forEach((other) => {
      if (other !== current) other.pause();
    });
  };

  const initAudioPlayer = (player) => {
    const audio = player.querySelector('[data-audio]');
    const toggle = player.querySelector('[data-audio-toggle]');
    const seek = player.querySelector('[data-audio-seek]');
    const time = player.querySelector('[data-audio-time]');
    const status = player.querySelector('[data-audio-status]');
    const icon = toggle.querySelector('use');

    const showPlaying = (playing) => {
      icon.setAttribute('href', `${ICON_SPRITE}#${playing ? 'pause' : 'play'}`);
      toggle.setAttribute('aria-label', playing ? 'Пауза' : 'Воспроизвести фрагмент');
    };

    const markReady = () => {
      toggle.disabled = false;
      seek.disabled = false;
      status.textContent = `Фрагмент · ${formatTime(audio.duration)}`;
    };

    const markUnavailable = () => {
      toggle.disabled = true;
      seek.disabled = true;
      status.textContent = 'Фрагмент пока недоступен';
    };

    if (audio.readyState >= 1) {
      markReady();
    } else {
      audio.addEventListener('loadedmetadata', markReady);
    }
    audio.addEventListener('error', markUnavailable);

    audio.addEventListener('timeupdate', () => {
      if (audio.duration) seek.value = String((audio.currentTime / audio.duration) * 100);
      time.textContent = formatTime(audio.currentTime);
    });

    audio.addEventListener('play', () => showPlaying(true));
    audio.addEventListener('pause', () => showPlaying(false));
    audio.addEventListener('ended', () => {
      seek.value = '0';
      time.textContent = formatTime(0);
      showPlaying(false);
    });

    toggle.addEventListener('click', () => {
      if (!audio.paused) {
        audio.pause();
        return;
      }
      pauseOtherAudio(audio);
      audio.play().catch(() => {
        status.textContent = 'Не удалось воспроизвести фрагмент';
      });
    });

    seek.addEventListener('input', () => {
      if (audio.duration) audio.currentTime = (Number(seek.value) / 100) * audio.duration;
    });
  };

  const initAudioPlayers = () => {
    document.querySelectorAll('[data-audio-player]').forEach(initAudioPlayer);
  };

  const initContactForm = () => {
    const form = document.querySelector('[data-contact-form]');
    if (!form) return;

    const status = form.querySelector('[data-form-status]');
    const submit = form.querySelector('[data-submit]');
    const endpoint = form.dataset.endpoint?.trim() ?? '';

    const setStatus = (state, message) => {
      status.className = `form-status is-${state}`;
      status.textContent = message;
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;

      if (!endpoint) {
        setStatus(
          'error',
          'Форма пока не подключена к серверу. Напишите нам напрямую — по email или в Telegram.',
        );
        return;
      }

      submit.disabled = true;
      setStatus('sending', 'Отправляем сообщение…');

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: new FormData(form),
        });
        if (!response.ok) throw new Error(`Request failed: ${response.status}`);
        form.reset();
        setStatus('success', 'Спасибо! Сообщение отправлено, мы ответим в ближайшее время.');
      } catch {
        setStatus('error', 'Не удалось отправить сообщение. Попробуйте ещё раз или напишите нам напрямую.');
      } finally {
        submit.disabled = false;
      }
    });
  };

  const initFooterYear = () => {
    const year = String(new Date().getFullYear());
    document.querySelectorAll('[data-year]').forEach((element) => {
      element.textContent = year;
    });
  };

  initHeaderState();
  initMobileMenu();
  initRevealOnScroll();
  initHeroParallax();
  initProjectToggles();
  initAudioPlayers();
  initContactForm();
  initFooterYear();
})();
