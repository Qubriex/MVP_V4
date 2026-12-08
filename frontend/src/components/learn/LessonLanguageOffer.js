// src/components/learn/LessonLanguageOffer.js — QBX-020. When a learner
// switches the screen to తెలుగు or हिंदी while lessons are in English, offer
// one tap to see lessons in that language mixed with English. Both settings
// stay visible: screen language in the top bar, lesson language on every
// lesson ("Learning in").
import React, { useEffect, useRef, useState } from 'react';
import { Languages, X } from 'lucide-react';
import { useUiLang } from '../../context/UiLangContext';
import { useLearningLanguage } from '../../utils/learningLanguage';
import { LEARNING_LABEL } from './LearningLangPicker';

const MIX = { telugu: 'telugu_en', hindi: 'hindi_en' };

export default function LessonLanguageOffer() {
  const { lang, t } = useUiLang();
  const [learning, setLearning] = useLearningLanguage();
  const [offer, setOffer] = useState(null);
  const prev = useRef(lang);
  useEffect(() => {
    const was = prev.current; prev.current = lang;
    if (was === lang || !learning) return;
    const mix = MIX[lang];
    if (mix && !String(learning).startsWith(lang)) setOffer(mix); else setOffer(null);
  }, [lang, learning]);
  if (!offer) return null;
  const yes = async () => { await setLearning(offer).catch(() => {}); setOffer(null); window.dispatchEvent(new Event('qbx:learning-language')); };
  return (
    <div className="ln-note lj-langoffer" role="status" data-lesson-language-offer={offer}>
      <Languages size={16} aria-hidden="true" />
      <span className="ln-small">{t('lang.offerLessons', { lang: LEARNING_LABEL[offer] })}</span>
      <button type="button" className="ln-btn ln-btn-sm ln-btn-primary" onClick={yes} data-offer-yes>{t('lang.offerYes')}</button>
      <button type="button" className="sk-iconbtn" onClick={() => setOffer(null)} aria-label={t('lang.offerNo')}><X size={16} aria-hidden="true" /></button>
    </div>
  );
}
