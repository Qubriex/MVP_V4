// src/pages/public/NotFound.js — any address the site does not have (QBX-006).
// The server answers such addresses with HTTP 404 (vercel.json); inside the
// app, an unknown address shows this page instead of jumping home.
import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import PublicShell from '../../components/public/PublicShell';
import { useUiLang } from '../../context/UiLangContext';

export default function NotFound() {
  const { t } = useUiLang();
  useEffect(() => { document.title = `${t('notFound.title')} — Qubirex`; }, [t]);
  return (
    <PublicShell>
      <section className="ln-col" style={{ gap: 12, alignItems: 'flex-start' }} data-not-found>
        <span className="pb-kicker">404</span>
        <h1 className="ln-title">{t('notFound.title')}</h1>
        <p className="ln-sub" style={{ margin: 0 }}>{t('notFound.text')}</p>
        <Link className="ln-btn ln-btn-primary" to="/">{t('notFound.home')}</Link>
      </section>
    </PublicShell>
  );
}
