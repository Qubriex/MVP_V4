// src/components/shared/LoadError.js — QBX-043: what a page shows when its
// data did not load. In the interface language, with Try again and the short
// error ID the server logged (never a stack trace).
import React from 'react';
import { useUiLang } from '../../context/UiLangContext';

/** The short error ID from a failed API call, if the server gave one. */
export const errorIdOf = (e) => {
  const id = e?.response?.data?.error_id;
  return typeof id === 'string' && /^[\w-]{1,16}$/.test(id) ? id : '';
};

export default function LoadError({ error, onRetry }) {
  const { t } = useUiLang();
  const offline = error && !error.response;
  const id = errorIdOf(error);
  return (
    <div className="ln-error ln-col" role="alert" style={{ gap: 8 }} data-load-error>
      <span>{t(offline ? 'ui.load.offline' : 'ui.load.failed')}</span>
      {id && <span className="ln-small" data-error-id>{t('ui.load.errorId', { id })}</span>}
      {onRetry && <button type="button" className="ln-btn ln-btn-sm" style={{ alignSelf: 'flex-start' }} onClick={onRetry}>{t('ui.section.retry')}</button>}
    </div>
  );
}
