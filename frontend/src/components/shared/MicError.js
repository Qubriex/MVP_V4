// src/components/shared/MicError.js — one message for every microphone problem
// (Fault 12, Sasi's fix list): permission blocked, no microphone, not heard, or
// no voice input in this browser. The same words on the home page, the Ask
// Qubirex panel and the voice lesson, in the screen language, with a "Type
// instead" button where the page has a text box.
import React from 'react';
import { Keyboard } from 'lucide-react';
import { useUiLang } from '../../context/UiLangContext';

const KEY = { blocked: 'shared.mic.blocked', no_mic: 'shared.mic.noMic', not_heard: 'shared.mic.notHeard', unsupported: 'shared.mic.unsupported' };

export default function MicError({ error, onType, className = 'ln-error', style }) {
  const { t } = useUiLang();
  if (!error) return null;
  return (
    <div className={`${className} ln-row ln-wrap`} role="alert" style={{ gap: 10, alignItems: 'center', ...style }} data-mic-error={error}>
      <span className="ln-indic">{t(KEY[error] || KEY.not_heard)}</span>
      {onType && <button type="button" className="ln-btn ln-btn-secondary ln-btn-sm" onClick={onType} data-mic-type-instead><Keyboard size={14} aria-hidden="true" />{t('shared.mic.typeInstead')}</button>}
    </div>
  );
}
