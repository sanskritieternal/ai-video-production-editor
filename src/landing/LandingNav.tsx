import React, { useEffect, useState } from 'react';
import { useTranslation } from '../i18n';
import { translate } from '../i18n/translate';
import type { Language } from '../i18n/translate';

export interface LandingNavItem {
  id: string;
  label: string;
  href: string;
}

interface LandingNavProps {
  active?: string;
  brandLabel?: string;
  logoAlt?: string;
  portalHref?: string | null;
  portalLabel?: string;
  studioHref?: string;
  studioLabel?: string;
  /** The language of a page that is written in one language. The page with the language switch passes none and the navigation follows the switch. */
  lang?: Language;
}

const LandingNav: React.FC<LandingNavProps> = ({
  active,
  brandLabel = 'AI Video Production Editor',
  logoAlt,
  portalHref = null,
  portalLabel,
  studioHref = './studio.html',
  studioLabel,
  lang,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const saved = useTranslation();
  const t = lang ? (key: string) => translate(lang, key) : saved.t;

  const navItems: LandingNavItem[] = [
    { id: 'home', label: t('nav_home'), href: './landing.html' },
    { id: 'demo', label: t('nav_demo'), href: './landing.html#showreel' },
    { id: 'features', label: t('nav_features'), href: './landing.html#services' },
    { id: 'workflow', label: t('nav_workflow'), href: './landing.html#studio' },
    { id: 'pricing', label: t('nav_open_source'), href: './landing.html#pricing' },
    { id: 'docs', label: t('nav_docs'), href: './docs.html' },
    { id: 'github', label: 'GitHub', href: 'https://github.com/LudwigKienle/ai-video-production-editor' },
  ];

  const handleMobileNavClick = () => setMobileNavOpen(false);
  const closeMobileNav = () => setMobileNavOpen(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMobileNav();
      }
    };

    const handleResize = () => {
      if (window.innerWidth > 900) {
        closeMobileNav();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <>
      <nav className="landing-nav">
        <a className="landing-logo" href="./landing.html">
          <img src="/assets/brand/logo_minimal.png" alt={logoAlt || `${brandLabel} logo`} className="logo-icon" />
          <span>{brandLabel}</span>
        </a>
        <div className="landing-nav-links">
          {navItems.map((item) => (
            <a
              key={item.id}
              href={item.href}
              className={active === item.id ? 'is-active' : undefined}
              aria-current={active === item.id ? 'page' : undefined}
            >
              {item.label}
            </a>
          ))}
        </div>
        <div className="landing-cta">
          {portalHref && <a className="btn btn-secondary" href={portalHref}>{portalLabel ?? t('nav_portal')}</a>}
          <a className="btn btn-primary" href={studioHref}>{studioLabel ?? t('nav_launch_studio')}</a>
        </div>
        <button
          className="mobile-nav-toggle"
          onClick={() => setMobileNavOpen((prev) => !prev)}
          aria-label={t('nav_toggle')}
          aria-expanded={mobileNavOpen}
        >
          <span />
          <span />
        </button>
      </nav>
      <div className={`mobile-nav ${mobileNavOpen ? 'is-open' : ''}`}>
        {navItems.map((item) => (
          <a
            key={item.id}
            href={item.href}
            onClick={handleMobileNavClick}
            className={active === item.id ? 'is-active' : undefined}
          >
            {item.label}
          </a>
        ))}
      </div>
    </>
  );
};

export default LandingNav;
