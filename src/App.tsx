import React, { useEffect, useMemo, useRef, useState } from 'react';
import rawContent from './data/content.json';
import {
  BASE_TRANSLATIONS,
  CONTACT_TEXT,
  EMAIL_VALIDATION_TEXT,
  EXHIBITION_VISUALIZATION_LABELS,
  LANGUAGES,
  MENU_ACCESSIBILITY_LABELS,
  MESSAGE_LIMIT,
  MESSAGE_LIMIT_TEXT,
  MOUNTAIN_PARK_LABELS,
  PRESS_HEADINGS,
  PROJECTS_HEADINGS,
  SUBMIT_BUTTON_LABELS,
} from './data/translations';
import type {
  EditorialItem,
  GalleryContent,
  Language,
  LocalizedText,
  WorkItem,
} from './types';

const content = rawContent as GalleryContent;
const CONTACT_ENDPOINT = 'https://daniilcrow-contact.hellodancrow.workers.dev';
const COMPACT_MEDIA_QUERY =
  '(max-width:1390px), (hover:none) and (pointer:coarse) and (max-device-width:1024px)';

function localized(obj: LocalizedText | undefined, lang: Language): string {
  return obj?.[lang] || obj?.en || '';
}

function isVisible(
  obj: { languages?: Language[] } | undefined,
  lang: Language,
): boolean {
  return !obj?.languages?.length || obj.languages.includes(lang);
}

export default function App() {
  const defaultPage = useMemo(
    () =>
      content.series.some((s) => s.name === 'Generations Roots')
        ? 'Generations Roots'
        : 'Selected Works',
    [],
  );

  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('dv-gallery-language') as Language | null;
      if (saved && LANGUAGES.includes(saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  const [current, setCurrent] = useState<string>(defaultPage);
  const [mode, setMode] = useState<'list' | 'grid'>('list');
  const [isCompact, setIsCompact] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia(COMPACT_MEDIA_QUERY).matches
      : false,
  );
  const [menuOpen, setMenuOpen] = useState<boolean>(false);

  const [lightboxIndex, setLightboxIndex] = useState<number>(0);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);

  const [contactName, setContactName] = useState<string>('');
  const [contactEmail, setContactEmail] = useState<string>('');
  const [emailInvalid, setEmailInvalid] = useState<boolean>(false);
  const [emailError, setEmailError] = useState<string>('');
  const [contactMessage, setContactMessage] = useState<string>('');
  const [contactHoney, setContactHoney] = useState<string>('');
  const [contactStatus, setContactStatus] = useState<
    'idle' | 'sending' | 'sent' | 'error'
  >('idle');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [statusState, setStatusState] = useState<'success' | 'error' | undefined>(
    undefined,
  );

  const menuDialogRef = useRef<HTMLDialogElement | null>(null);
  const menuToggleRef = useRef<HTMLButtonElement | null>(null);
  const menuCloseRef = useRef<HTMLButtonElement | null>(null);
  const lightDialogRef = useRef<HTMLDialogElement | null>(null);
  const lightCloseRef = useRef<HTMLButtonElement | null>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const t = (key: string): string => {
    if (key === 'bio') return '';
    const seriesItem = content.series.find((s) => s.name === key);
    if (seriesItem) {
      return localized(seriesItem.labels, lang) || seriesItem.name;
    }
    const val = BASE_TRANSLATIONS[lang][key];
    return typeof val === 'string' ? val : key;
  };

  const bioParagraphs = useMemo(() => {
    return (localized(content.biography, lang) || '')
      .split(/\n\s*\n/)
      .filter(Boolean);
  }, [lang]);

  const editorialItems = useMemo<EditorialItem[]>(
    () => [...content.press, ...content.projects],
    [],
  );

  const getEditorialItem = (name: string): EditorialItem | undefined =>
    editorialItems.find((item) => item.id === name);

  const activeSeriesVisible = useMemo(() => {
    const found = content.series.find((s) => s.name === current);
    return found ? isVisible(found, lang) : true;
  }, [current, lang]);

  const effectiveCurrent = activeSeriesVisible ? current : 'Selected Works';
  const activeEditorial = getEditorialItem(effectiveCurrent);
  const isInfoPage =
    effectiveCurrent === 'About' ||
    effectiveCurrent === 'Contact' ||
    Boolean(activeEditorial);

  const visibleWorks = useMemo(() => {
    return content.works.filter(
      (w) =>
        isVisible(w, lang) &&
        isVisible(
          content.series.find((s) => s.name === w.category),
          lang,
        ),
    );
  }, [lang]);

  const shownWorks = useMemo<WorkItem[]>(() => {
    if (isInfoPage) return [];
    if (effectiveCurrent === 'Selected Works') {
      return visibleWorks.filter(
        (w, i, arr) =>
          arr.findIndex((x) => x.title === w.title && x.src === w.src) === i,
      );
    }
    return visibleWorks.filter((w) => w.category === effectiveCurrent);
  }, [isInfoPage, effectiveCurrent, visibleWorks]);

  const yearsText = useMemo(() => {
    if (isInfoPage) return '';
    const dates = shownWorks
      .map((w) => (w.meta || '').match(/\b(?:19|20)\d{2}\b/)?.[0])
      .filter(Boolean)
      .map(Number);
    if (!dates.length) return '';
    const minYear = Math.min(...dates);
    const maxYear = Math.max(...dates);
    return minYear === maxYear ? String(minYear) : `${minYear}–${maxYear}`;
  }, [isInfoPage, shownWorks]);

  const formatMeta = (w: WorkItem): string => {
    const raw = localized(w.metadata, lang) || w.meta || '';
    const oilOnCanvasMap: Record<Language, string> = {
      en: 'Oil on canvas',
      es: 'Óleo sobre lienzo',
      de: 'Öl auf Leinwand',
      ru: 'Холст, масло',
    };
    const inchUnit = lang === 'ru' ? 'дюйм.' : lang === 'de' ? 'Zoll' : 'in';
    return raw
      .replace('Oil on canvas', oilOnCanvasMap[lang])
      .replace('Oil on linen', t('oil'))
      .replace('Charcoal on paper', t('charcoal'))
      .replace('Details to be confirmed', t('details'))
      .replace(/ in$/, ` ${inchUnit}`);
  };

  const getArtworkTitle = (w: WorkItem): string => {
    return (
      w.titles?.[lang] ||
      (w.title === 'Untitled' ? t('untitled') : w.title) ||
      w.titles?.en ||
      w.titles?.ru ||
      t('untitled')
    );
  };

  const getCaption = (w: WorkItem): string => {
    const details = formatMeta(w)
      .split(/\s*·\s*/)
      .filter(Boolean)
      .map((part) => {
        const normalized = part.replace(/\s*×\s*/g, ' x ');
        return lang === 'de'
          ? normalized
          : normalized.charAt(0).toLocaleLowerCase(lang) + normalized.slice(1);
      })
      .join(', ');
    return getArtworkTitle(w) + (details ? `. ${details}` : '');
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const mq = window.matchMedia(COMPACT_MEDIA_QUERY);
    const onChange = (e: MediaQueryListEvent) => {
      setIsCompact(e.matches);
      if (!e.matches) {
        setMenuOpen(false);
      }
    };
    setIsCompact(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const dlg = menuDialogRef.current;
    if (!dlg) return;
    if (menuOpen && isCompact) {
      if (!dlg.open) dlg.showModal();
      document.body.style.overflow = 'hidden';
      menuCloseRef.current?.focus();
    } else {
      if (dlg.open) dlg.close();
      if (!lightboxOpen) document.body.style.overflow = '';
    }
  }, [menuOpen, isCompact, lightboxOpen]);

  useEffect(() => {
    const dlg = lightDialogRef.current;
    if (!dlg) return;
    if (lightboxOpen && shownWorks.length > 0) {
      if (!dlg.open) {
        lastFocusRef.current = document.activeElement as HTMLElement | null;
        dlg.showModal();
        document.body.style.overflow = 'hidden';
        lightCloseRef.current?.focus();
      }
    } else {
      if (dlg.open) dlg.close();
      if (!menuOpen) document.body.style.overflow = '';
    }
  }, [lightboxOpen, shownWorks.length, menuOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!lightboxOpen || shownWorks.length === 0) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setLightboxIndex((prev) => (prev + 1) % shownWorks.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setLightboxIndex(
          (prev) => (prev - 1 + shownWorks.length) % shownWorks.length,
        );
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, shownWorks.length]);

  const navigateTo = (name: string, shouldScroll = true) => {
    const target =
      content.series.some((s) => s.name === name && !isVisible(s, lang))
        ? 'Selected Works'
        : name;
    setCurrent(target);
    if (target !== 'Contact') {
      setContactStatus('idle');
      setStatusState(undefined);
      setStatusMessage('');
      setEmailInvalid(false);
      setEmailError('');
    }
    if (isCompact) setMenuOpen(false);
    if (shouldScroll) window.scrollTo(0, 0);
  };

  const validateEmail = (val: string, reportError = false) => {
    const trimmed = val.trim();
    const pattern = /.+@.+[.].+/;
    const valid = pattern.test(trimmed);
    if (!valid && reportError) {
      setEmailInvalid(true);
      setEmailError(
        trimmed === ''
          ? EMAIL_VALIDATION_TEXT[lang][0]
          : EMAIL_VALIDATION_TEXT[lang][1],
      );
    } else if (valid) {
      setEmailInvalid(false);
      setEmailError('');
    }
    return valid;
  };

  const handleContactSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (contactHoney || contactStatus === 'sending') return;
    const nameVal = contactName.trim();
    const emailVal = contactEmail.trim();
    const messageVal = contactMessage.trim();

    if (contactMessage.length > MESSAGE_LIMIT) {
      setStatusState('error');
      setStatusMessage(MESSAGE_LIMIT_TEXT[lang][1]);
      return;
    }

    if (!nameVal || !emailVal || !messageVal) {
      setStatusState('error');
      setStatusMessage(CONTACT_TEXT[lang].invalid);
      return;
    }

    const emailValid = validateEmail(emailVal, true);
    if (!emailValid) return;

    setContactStatus('sending');
    setStatusState(undefined);
    setStatusMessage('');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);

    try {
      const response = await fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          name: nameVal,
          email: emailVal,
          message: messageVal,
          _honey: contactHoney,
        }),
        signal: controller.signal,
        cache: 'no-store',
      });
      clearTimeout(timer);

      if (!response.ok) {
        throw new Error('Request failed');
      }

      const data = await response.json() as { success?: boolean };
      if (!data || data.success !== true) {
        throw new Error('Server returned unsuccessful response');
      }

      setContactName('');
      setContactEmail('');
      setEmailInvalid(false);
      setEmailError('');
      setContactMessage('');
      setContactStatus('sent');
      setStatusState('success');
      setStatusMessage(CONTACT_TEXT[lang].success);
    } catch {
      clearTimeout(timer);
      setContactStatus('error');
      setStatusState('error');
      setStatusMessage(CONTACT_TEXT[lang].error);
    }
  };

  const handleLanguageChange = (nextLang: Language) => {
    setLang(nextLang);
    try {
      localStorage.setItem('dv-gallery-language', nextLang);
    } catch {
      // ignore storage errors
    }
  };

  const openWork = (index: number) => {
    if (!shownWorks.length) return;
    setLightboxIndex((index + shownWorks.length) % shownWorks.length);
    setLightboxOpen(true);
  };

  const closeLightbox = () => {
    setLightboxOpen(false);
    document.body.style.overflow = '';
    lastFocusRef.current?.focus({ preventScroll: true });
  };

  const closeMenu = () => {
    setMenuOpen(false);
    document.body.style.overflow = '';
    if (isCompact) {
      menuToggleRef.current?.focus({ preventScroll: true });
    }
  };

  const [openMenuLabel, closeMenuLabel, menuTitleLabel] =
    MENU_ACCESSIBILITY_LABELS[lang];

  const generationsSeries = content.series.find(
    (s) => s.name === 'Generations Roots',
  );
  const otherSeries = content.series.filter(
    (s) => s.name !== 'Generations Roots',
  );

  const renderNavigation = () => (
    <nav aria-label="Portfolio">
      <button
        type="button"
        data-page="About"
        className={effectiveCurrent === 'About' ? 'active' : undefined}
        aria-current={effectiveCurrent === 'About' ? 'page' : undefined}
        onClick={() => navigateTo('About')}
      >
        {t('About')}
      </button>

      <h3>{t('gallery')}</h3>

      {generationsSeries && isVisible(generationsSeries, lang) && (
        <button
          type="button"
          data-page={generationsSeries.name}
          className={
            effectiveCurrent === generationsSeries.name ? 'active' : undefined
          }
          aria-current={
            effectiveCurrent === generationsSeries.name ? 'page' : undefined
          }
          onClick={() => navigateTo(generationsSeries.name)}
        >
          {t(generationsSeries.name)}
        </button>
      )}

      <button
        type="button"
        data-page="Selected Works"
        className={effectiveCurrent === 'Selected Works' ? 'active' : undefined}
        aria-current={
          effectiveCurrent === 'Selected Works' ? 'page' : undefined
        }
        onClick={() => navigateTo('Selected Works')}
      >
        {t('Selected Works')}
      </button>

      {otherSeries.map(
        (series) =>
          isVisible(series, lang) && (
            <button
              key={series.name}
              type="button"
              data-page={series.name}
              className={
                effectiveCurrent === series.name ? 'active' : undefined
              }
              aria-current={
                effectiveCurrent === series.name ? 'page' : undefined
              }
              onClick={() => navigateTo(series.name)}
            >
              {t(series.name)}
            </button>
          ),
      )}

      <h3 id="projects-label">{PROJECTS_HEADINGS[lang]}</h3>
      {content.projects.map((item) => (
        <button
          key={item.id}
          type="button"
          data-page={item.id}
          className={effectiveCurrent === item.id ? 'active' : undefined}
          aria-current={effectiveCurrent === item.id ? 'page' : undefined}
          onClick={() => navigateTo(item.id)}
        >
          {localized(item.title, lang)}
        </button>
      ))}

      <h3 id="news-label">{PRESS_HEADINGS[lang]}</h3>
      {content.press.map((item) => (
        <button
          key={item.id}
          type="button"
          data-page={item.id}
          className={effectiveCurrent === item.id ? 'active' : undefined}
          aria-current={effectiveCurrent === item.id ? 'page' : undefined}
          onClick={() => navigateTo(item.id)}
        >
          {localized(item.title, lang)}
        </button>
      ))}

      <button
        type="button"
        className={`contact${effectiveCurrent === 'Contact' ? ' active' : ''}`}
        data-page="Contact"
        aria-current={effectiveCurrent === 'Contact' ? 'page' : undefined}
        onClick={() => navigateTo('Contact')}
      >
        {t('Contact')}
      </button>

      <div id="languages" aria-label="Language">
        {LANGUAGES.map((l) => (
          <button
            key={l}
            type="button"
            data-lang={l}
            aria-pressed={lang === l}
            onClick={() => handleLanguageChange(l)}
          >
            {l.toUpperCase()}
          </button>
        ))}
      </div>
    </nav>
  );

  const renderInfoContent = () => {
    if (effectiveCurrent === 'About') {
      const eduList = content.education[lang] || content.education.en;
      return (
        <article className="about-entry">
          <img
            className="bio-photo"
            src={content.portrait}
            alt=""
            width={922}
            height={1394}
          />
          <div className="bio-paragraphs">
            {bioParagraphs.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>
          <div className="education-section">
            <h3>{eduList[0]}</h3>
            <div className="education-items">
              {eduList.slice(1).map((line, idx) => (
                <p key={idx} className="education-item">{line}</p>
              ))}
            </div>
          </div>
          <p className="about-contact-links">
            <a href="mailto:hello@daniilcrow.com">hello@daniilcrow.com</a>
            <br />
            <a
              href="https://www.linkedin.com/in/daniil-voronin-674638a4/"
              target="_blank"
              rel="noopener noreferrer"
            >
              LinkedIn | Daniil Voronin
            </a>
            <br />
            <a
              href="https://www.instagram.com/daniilcrow/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram — @daniilcrow
            </a>
            <br />
            <a
              href="https://artclever.com"
              target="_blank"
              rel="noopener noreferrer"
            >
              artclever.com
            </a>
            <br />
            <a
              href="https://www.instagram.com/artclever_en/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram — @artclever_en
            </a>
          </p>
        </article>
      );
    }

    if (effectiveCurrent === 'Contact') {
      const isSending = contactStatus === 'sending';
      const msgLen = contactMessage.length;
      return (
        <form id="contact-form" onSubmit={handleContactSubmit}>
          <input
            type="text"
            name="_honey"
            className="hp-field"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '-9999px',
              width: '1px',
              height: '1px',
              opacity: 0,
              pointerEvents: 'none',
              margin: 0,
              padding: 0,
              border: 0,
            }}
            value={contactHoney}
            onChange={(e) => setContactHoney(e.target.value)}
          />
          <label htmlFor="visitor-name">{t('name')} *</label>
          <input
            id="visitor-name"
            name="name"
            maxLength={120}
            placeholder={CONTACT_TEXT[lang].placeholders[0]}
            autoComplete="name"
            required
            value={contactName}
            onChange={(e) => {
              setContactName(e.target.value);
              if (statusState) setStatusState(undefined);
            }}
          />
          <label htmlFor="visitor-email">{t('email')} *</label>
          <input
            id="visitor-email"
            name="email"
            type="email"
            maxLength={254}
            placeholder={CONTACT_TEXT[lang].placeholders[1]}
            autoComplete="email"
            pattern=".+@.+[.].+"
            aria-describedby="email-error"
            aria-invalid={emailInvalid ? 'true' : undefined}
            required
            value={contactEmail}
            onBlur={() => {
              if (contactEmail) validateEmail(contactEmail, true);
            }}
            onChange={(e) => {
              setContactEmail(e.target.value);
              if (emailInvalid) validateEmail(e.target.value, false);
              if (statusState) setStatusState(undefined);
            }}
            onInvalid={(e) => {
              e.preventDefault();
              validateEmail(contactEmail, true);
            }}
          />
          <p id="email-error" aria-live="polite" hidden={!emailInvalid}>
            {emailError}
          </p>
          <label htmlFor="visitor-message">{t('message')} *</label>
          <textarea
            id="visitor-message"
            name="message"
            maxLength={MESSAGE_LIMIT}
            aria-describedby="message-count"
            placeholder={CONTACT_TEXT[lang].placeholders[2]}
            required
            value={contactMessage}
            onChange={(e) => {
              const val = e.target.value.slice(0, MESSAGE_LIMIT);
              setContactMessage(val);
              if (statusState) setStatusState(undefined);
            }}
          />
          <span
            id="message-count"
            data-limit={msgLen === MESSAGE_LIMIT ? 'true' : undefined}
            aria-label={`${msgLen} / ${MESSAGE_LIMIT} ${MESSAGE_LIMIT_TEXT[lang][0]}`}
          >
            {msgLen} / {MESSAGE_LIMIT}
          </span>
          <button type="submit" disabled={isSending}>
            {isSending ? CONTACT_TEXT[lang].sending : SUBMIT_BUTTON_LABELS[lang]}
          </button>
          <p
            id="form-status"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            data-state={statusState}
          >
            {statusMessage}
          </p>
          <p className="contact-links">
            <a href="mailto:hello@daniilcrow.com">hello@daniilcrow.com</a>
            <br />
            <a
              href="https://www.linkedin.com/in/daniil-voronin-674638a4/"
              target="_blank"
              rel="noopener noreferrer"
            >
              LinkedIn | Daniil Voronin
            </a>
            <br />
            <a
              href="https://www.instagram.com/daniilcrow/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram — @daniilcrow
            </a>
            <br />
            <a
              href="https://www.instagram.com/artclever_en/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram — @artclever_en
            </a>
          </p>
        </form>
      );
    }

    if (effectiveCurrent === 'project-roots' && content.exhibitions.length) {
      return content.exhibitions
        .filter((ex) => isVisible(ex, lang))
        .map((ex, idx) => (
          <article key={idx} className="exhibition-entry">
            <h3>{localized(ex.title, lang)}</h3>
            <p className="exhibition-subtitle">{localized(ex.subtitle, lang)}</p>
            {ex.visualization && (
              <figure className="exhibition-visualization">
                <img
                  src={ex.visualization}
                  alt={localized(ex.title, lang)}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  {...(idx === 0 ? { fetchPriority: 'high' } : {})}
                />
                <figcaption>{EXHIBITION_VISUALIZATION_LABELS[lang]}</figcaption>
              </figure>
            )}
            <p className="exhibition-meta">
              {[ex.year, localized(ex.details, lang)].filter(Boolean).join(' · ')}
            </p>
            {localized(ex.description, lang)
              .split(/\n\s*\n/)
              .filter(Boolean)
              .map((para, pIdx) => (
                <p key={pIdx}>{para}</p>
              ))}
            {ex.poster && (
              <img
                className="exhibition-poster"
                src={ex.poster}
                alt={localized(ex.title, lang)}
                loading="lazy"
              />
            )}
          </article>
        ));
    }

    if (effectiveCurrent === 'project-belong' && activeEditorial) {
      return (
        <article className="exhibition-entry">
          {activeEditorial.image && (
            <figure className="exhibition-visualization">
              <img
                src={activeEditorial.image}
                alt={localized(activeEditorial.image_caption, lang)}
                loading="eager"
                fetchPriority="high"
              />
              <figcaption>
                {localized(activeEditorial.image_caption, lang)}
              </figcaption>
            </figure>
          )}
          {localized(activeEditorial.description, lang)
            .split(/\n\s*\n/)
            .filter(Boolean)
            .map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
        </article>
      );
    }

    if (effectiveCurrent === 'press-mountain' && activeEditorial) {
      const [titleLabel, posterLabel] = MOUNTAIN_PARK_LABELS[lang];
      const lines =
        activeEditorial.body?.[lang] || activeEditorial.body?.en || [];
      return (
        <article className="exhibition-entry">
          <h3>{titleLabel}</h3>
          <p className="exhibition-meta">{posterLabel}</p>
          {lines.map((line, idx) => (
            <p key={idx}>{line}</p>
          ))}
          {content.exhibitions[0]?.poster && (
            <img
              className="exhibition-poster"
              src={content.exhibitions[0].poster}
              alt={posterLabel}
            />
          )}
        </article>
      );
    }

    if (
      activeEditorial &&
      (effectiveCurrent.startsWith('press-') ||
        effectiveCurrent.startsWith('project-')) &&
      activeEditorial.links
    ) {
      const isTargetPress =
        effectiveCurrent === 'press-tampa-bay-wave' ||
        effectiveCurrent === 'press-500-global' ||
        effectiveCurrent === 'press-svod';
      const isTsvetnoy = effectiveCurrent === 'project-gallery-tsvetnoy';
      const lines =
        activeEditorial.body?.[lang] || activeEditorial.body?.en || [];
      return (
        <article
          className={`exhibition-entry${isTsvetnoy ? ' tsvetnoy-entry' : ''}`}
        >
          <p className="exhibition-meta">{localized(activeEditorial.meta, lang)}</p>
          {activeEditorial.image && (
            <figure className="exhibition-visualization">
              <img
                src={activeEditorial.image}
                alt={localized(activeEditorial.image_caption, lang)}
              />
              <figcaption>
                {localized(activeEditorial.image_caption, lang)}
              </figcaption>
            </figure>
          )}
          {(activeEditorial.images || []).map((photo, idx) => (
            <figure key={idx} className="exhibition-visualization">
              <img src={photo.src} alt={localized(photo.caption, lang)} />
              <figcaption>{localized(photo.caption, lang)}</figcaption>
            </figure>
          ))}
          {isTsvetnoy ? (
            <div className="tsvetnoy-body">
              {lines.map((line, idx) => (
                <p
                  key={idx}
                  className={idx === 0 ? 'tsvetnoy-desc' : 'tsvetnoy-address'}
                >
                  {line}
                </p>
              ))}
            </div>
          ) : (
            lines.map((line, idx) => (
              <p key={idx}>{line}</p>
            ))
          )}
          <div
            className={
              isTargetPress
                ? 'press-links'
                : isTsvetnoy
                  ? 'tsvetnoy-links'
                  : undefined
            }
          >
            {activeEditorial.links.map((source, idx) => (
              <p
                key={idx}
                className={
                  isTargetPress
                    ? 'press-link-item'
                    : isTsvetnoy
                      ? 'tsvetnoy-link-item'
                      : undefined
                }
              >
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {localized(source.label, lang)}
                </a>
              </p>
            ))}
          </div>
          {activeEditorial.selected_exhibitions && (
            <div className={isTsvetnoy ? 'tsvetnoy-exhibitions' : undefined}>
              <h3 className={isTsvetnoy ? 'tsvetnoy-exhibitions-heading' : undefined}>
                {localized(activeEditorial.selected_exhibitions.heading, lang)}
              </h3>
              {activeEditorial.selected_exhibitions.entries.map((entry, idx) => (
                <p
                  key={idx}
                  className={isTsvetnoy ? 'tsvetnoy-exhibition-item' : undefined}
                >
                  <a href={entry.url} target="_blank" rel="noopener noreferrer">
                    {localized(entry.label, lang)}
                  </a>
                </p>
              ))}
            </div>
          )}
        </article>
      );
    }

    return <>{t('empty')}</>;
  };

  const headingText =
    effectiveCurrent === 'Contact'
      ? t('touch')
      : activeEditorial
        ? localized(activeEditorial.title, lang)
        : t(effectiveCurrent);

  const mainClassNames = [
    effectiveCurrent === 'Contact' ? 'contact-page' : '',
    effectiveCurrent === 'About' ? 'about-page' : '',
    !isInfoPage && mode === 'grid' ? 'grid-mode' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const galleryClassNames = [
    !isInfoPage && mode === 'grid' ? 'grid-mode' : '',
    !isInfoPage &&
    effectiveCurrent === 'Generations Roots' &&
    mode === 'list'
      ? 'hero-mode'
      : '',
    !isInfoPage &&
    (effectiveCurrent === 'Drawings' || effectiveCurrent === 'Works on Paper') &&
    mode === 'list'
      ? 'drawings-fullwidth'
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  const activeWork = shownWorks[lightboxIndex];

  return (
    <>
      <header id="site-header">
        <h1>
          <button
            id="home"
            type="button"
            onClick={() => navigateTo(defaultPage)}
          >
            Daniil Voronin
          </button>
        </h1>
        <div id="header-tools">
          <div id="languages" aria-label="Language">
            {LANGUAGES.map((l) => (
              <button
                key={l}
                type="button"
                data-lang={l}
                aria-pressed={lang === l}
                onClick={() => handleLanguageChange(l)}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            ref={menuToggleRef}
            id="menu-toggle"
            type="button"
            aria-label={openMenuLabel}
            aria-expanded={menuOpen}
            aria-controls="menu-panel"
            onClick={() => {
              if (isCompact) setMenuOpen(true);
            }}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </header>

      <aside>
        <div id="nav-host">{!isCompact && renderNavigation()}</div>
        <footer>© Daniil Voronin</footer>
      </aside>

      <main className={mainClassNames || undefined}>
        {!(mode === 'grid' && !isInfoPage) && (
          <>
            <h2 id="heading">{headingText}</h2>
            <p id="years" hidden={isInfoPage}>
              {yearsText}
            </p>
          </>
        )}

        <div id="toolbar" hidden={isInfoPage}>
          <button
            id="list-mode"
            type="button"
            aria-pressed={mode === 'list'}
            onClick={() => setMode('list')}
          >
            {t('list')}
          </button>
          <button
            id="grid-mode"
            type="button"
            aria-pressed={mode === 'grid'}
            onClick={() => setMode('grid')}
          >
            {t('grid')}
          </button>
        </div>

        <section
          id="gallery"
          hidden={isInfoPage}
          className={galleryClassNames || undefined}
        >
          {!isInfoPage &&
            (shownWorks.length > 0 ? (
              shownWorks.map((w, i) => {
                const title = getArtworkTitle(w);
                const desc = localized(w.description, lang);
                return (
                  <figure
                    key={`${w.src}-${i}`}
                    tabIndex={0}
                    role="button"
                    aria-label={`${t('view')} ${title}`}
                    onClick={() => openWork(i)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openWork(i);
                      }
                    }}
                  >
                    <img
                      src={w.src}
                      alt={title}
                      loading={i === 0 ? 'eager' : 'lazy'}
                    />
                    <figcaption>
                      {mode === 'grid' ? t(w.category) : getCaption(w)}
                      {mode !== 'grid' && w.price && (
                        <span className="price">{w.price}</span>
                      )}
                      {mode !== 'grid' && desc && (
                        <span className="work-description">{desc}</span>
                      )}
                    </figcaption>
                  </figure>
                );
              })
            ) : (
              <p>{t('empty')}</p>
            ))}
        </section>

        <section id="info" hidden={!isInfoPage}>
          {isInfoPage && renderInfoContent()}
        </section>

        <a
          href="#"
          id="back-top"
          onClick={(e) => {
            e.preventDefault();
            const reduced = window.matchMedia(
              '(prefers-reduced-motion: reduce)',
            ).matches;
            window.scrollTo({
              top: 0,
              behavior: reduced ? 'auto' : 'smooth',
            });
          }}
        >
          ↑ {t('top')}
        </a>
      </main>

      <dialog
        ref={menuDialogRef}
        id="menu-panel"
        aria-label={menuTitleLabel}
        onClose={closeMenu}
        onClick={(e) => {
          const target = e.target as HTMLElement;
          if (target.closest('button[data-page], a')) {
            closeMenu();
          }
        }}
      >
        <button
          ref={menuCloseRef}
          id="menu-close"
          type="button"
          aria-label={closeMenuLabel}
          onClick={closeMenu}
        >
          ×
        </button>
        <div id="compact-nav">{isCompact && renderNavigation()}</div>
      </dialog>

      <dialog
        ref={lightDialogRef}
        id="light"
        aria-label={t('viewer')}
        onClose={closeLightbox}
        onClick={(e) => {
          if (e.target === lightDialogRef.current) {
            closeLightbox();
          }
        }}
        onTouchStart={(e) => {
          touchStartRef.current = {
            x: e.changedTouches[0].clientX,
            y: e.changedTouches[0].clientY,
          };
        }}
        onTouchEnd={(e) => {
          if (shownWorks.length < 2) return;
          const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
          const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
          if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            setLightboxIndex(
              (prev) =>
                (prev + (dx < 0 ? 1 : -1) + shownWorks.length) %
                shownWorks.length,
            );
          }
        }}
      >
        <button
          ref={lightCloseRef}
          id="close"
          type="button"
          aria-label={t('close')}
          onClick={closeLightbox}
        >
          ×
        </button>
        <button
          id="prev"
          type="button"
          aria-label={t('prev')}
          hidden={shownWorks.length < 2}
          onClick={() =>
            setLightboxIndex(
              (prev) => (prev - 1 + shownWorks.length) % shownWorks.length,
            )
          }
        >
          ‹
        </button>
        {lightboxOpen && activeWork && (
          <img
            id="large"
            src={activeWork.src}
            alt={getArtworkTitle(activeWork)}
          />
        )}
        <button
          id="next"
          type="button"
          aria-label={t('next')}
          hidden={shownWorks.length < 2}
          onClick={() =>
            setLightboxIndex((prev) => (prev + 1) % shownWorks.length)
          }
        >
          ›
        </button>
        <p id="caption">
          {activeWork
            ? [
                getCaption(activeWork),
                activeWork.price,
                localized(activeWork.description, lang),
              ]
                .filter(Boolean)
                .join(' · ')
            : ''}
        </p>
        <span id="count">
          {shownWorks.length > 0
            ? `${lightboxIndex + 1} / ${shownWorks.length}`
            : ''}
        </span>
      </dialog>
    </>
  );
}
