// src/pages/learn/Session.js — /learn/session
// ─────────────────────────────────────────────────────────────────────────────
// THE LEARNING SESSION, voice first. RECEIVE (context loaded) → BUILD
// (instruction cycle) → RETURN (mastery confirmed, advance).
//
// Professor Qubirex's turns are spoken aloud (browser TTS) with the native-
// language caption and an English line under it. The learner answers by
// voice (on-device recognition, or recorded audio transcribed by the server)
// or by typing, switchable at any time. The side panel keeps the transcript —
// every message can be replayed — and a Board tab for the diagrams and code
// TEACH sends with its turns. TEACH decides WHEN a mastery check is due;
// the check question itself comes from the assessment system (v4.3 §7).
// "I'm ready for the check" asks TEACH to set one now.
//
// Check answers (v4.3 §7.11, §19): a spoken answer lands in an editable
// transcript and is submitted explicitly; the share edited and any pasted
// text are reported as provenance for the authenticity gate. Active time is
// a 30-second heartbeat that counts only while the page is visible and the
// learner gave input in the last 3 minutes (§6); offline beats are queued.
//
// Before the first spoken turn the page shows a big "Tap to start", so the
// browser never blocks the voice. A check is its own step (attempt number,
// a fresh question each time); its result is a screen of its own: pass or
// not yet, what was good / missing / next time, the label change, and the
// next steps (continue, review, explain another way, ask my professor).
//
// Desktop: stage + side panel. Phone (≤900px): full-screen stage, the panel
// becomes a bottom sheet (see learner.css).
// ─────────────────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Clock, Mic, Keyboard, RotateCcw, Pause, Play, Volume2, Award, MessageCircleQuestion, Repeat, ListChecks } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useUiLang, speechTag } from '../../context/UiLangContext';
import api, { getOr } from '../../utils/api';
import { useSpeechInput, useSpeechOutput, speechParts, setDeviceVoice } from '../../utils/voice';
import VoiceStatus from '../../components/learn/VoiceStatus';
import { playCue, useBargeIn, parseVoiceCommand, FILLER } from '../../utils/voiceMode';
import { MOCK_SESSION_START, MOCK_PROFILE, MOCK_LEARNER_DASHBOARD } from '../../utils/learnerMockData';
import MermaidDiagram from '../../components/learn/MermaidDiagram';
import { newTracker, recordPaste, provenanceFor } from '../../utils/provenance';
import { enqueue, flush } from '../../utils/offlineQueue';
import { useLowBandwidth, recorderOptions } from '../../utils/lowBandwidth';
import { errMsg } from '../../utils/errors';
import { ResultCard, cleanAiText } from '../../components/learn/journey';
import LearningLangPicker from '../../components/learn/LearningLangPicker';
import MicError from '../../components/shared/MicError';

const APPROACH_NAMES = { native_concept: 'learn.session.approachNames.nativeConcept', analogy: 'learn.session.approachNames.analogy', worked_example: 'learn.session.approachNames.workedExample', decomposition: 'learn.session.approachNames.buildingBlocks', socratic: 'learn.session.approachNames.socratic' };
const LANG_LABEL = { telugu: 'తెలుగు', hindi: 'हिंदी' };
const RATES = [0.8, 1, 1.2];
const WAVE = [8, 14, 22, 30, 18, 26, 34, 20, 12, 24, 32, 16, 10, 22, 28, 14, 20, 30, 24, 12, 18, 26, 16, 10, 20, 14, 8, 12];

let nextId = 0;
const withId = (m) => ({ id: `m${nextId += 1}`, ...m });
const fromHistory = (h) => withId({ role: h.role, content: cleanAiText(h.content, (k) => k), type: h.message_type || h.type, caption_en: h.caption_en, mermaid: h.mermaid, code: h.code, input_mode: h.input_mode });

export default function Session() {
  const { user } = useAuth();
  const { t } = useUiLang();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const location = useLocation();
  const language = user?.language || 'telugu';
  const bcp47 = speechTag(language);

  const [sessionId, setSessionId] = useState(null);
  const [nodeLabel, setNodeLabel] = useState('');
  const [clusterLabel, setClusterLabel] = useState('');
  const [nodePos, setNodePos] = useState(null);
  const [approach, setApproach] = useState('native_concept');
  const [loopCount, setLoopCount] = useState(0);
  const [messages, setMessages] = useState([]);
  const [phase, setPhase] = useState('instruction'); // instruction | mastery_check | result
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState(params.get('mode') === 'type' ? 'typing' : 'voice');
  const [draft, setDraft] = useState('');
  const [tab, setTab] = useState('transcript');
  const [boardSeen, setBoardSeen] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [showEnglish, setShowEnglish] = useState(true);
  const [rate, setRate] = useState(1);
  const [elapsed, setElapsed] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [notice, setNotice] = useState('');
  const [warmups, setWarmups] = useState(0);
  const [started, setStarted] = useState(false);   // the learner tapped "Tap to start" (voice may play)
  const [checkAt, setCheckAt] = useState(null);    // when the current check started, for its timer
  const [attempt, setAttempt] = useState(1);
  const [helpSent, setHelpSent] = useState(false);
  const startedRef = useRef(false);
  startedRef.current = started;
  const [lowBw] = useLowBandwidth();
  const endRef = useRef(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const trackerRef = useRef(newTracker());
  const lastInputRef = useRef(Date.now());
  const lowBwRef = useRef(lowBw);
  lowBwRef.current = lowBw;

  const speech = useSpeechOutput({ lang: bcp47, rate });
  const [handsFree, setHandsFree] = useState(false);
  const micRef = useRef(null);
  const busyRef = useRef(false);
  const turnRef = useRef(null);       // when the learner finished their turn (speed metric)
  const spokenRef = useRef(null);     // { id, text } of what she is saying, for highlighting
  const lastAiRef = useRef(null);
  const welcomeRef = useRef(''); // welcome-back line said before an open check question
  const handsFreeRef = useRef(false);
  handsFreeRef.current = handsFree;

  // Everything she says goes through here: remembered for highlighting, and in
  // hands-free mode the microphone opens (with a cue) when she finishes.
  const say = useCallback((text, id, opts = {}) => {
    spokenRef.current = { id, text };
    speech.speak(text, id, {
      ...opts,
      onEnd: () => {
        opts.onEnd?.();
        if (handsFreeRef.current && modeRef.current === 'voice' && phaseRef.current !== 'result' && !lowBwRef.current && micRef.current && !micRef.current.listening) {
          playCue();
          setTimeout(() => micRef.current?.start(), 280);
        }
      }
    });
  }, [speech]);

  // ── Load session, voice preferences and node position ──────────────────────
  const startSession = useCallback(async () => {
    setBusy(true); setError(''); setResult(null); setPhase('instruction');
    let data;
    try {
      const res = await api.post('/learner/session/start');
      if (!res.data || !res.data.session_id) throw new Error('unexpected response shape');
      data = res.data;
    } catch (e) {
      data = MOCK_SESSION_START; // dev fallback — no backend reachable
    }
    setSessionId(data.session_id);
    setNodeLabel(data.node_label || '');
    setClusterLabel(data.cluster_label || '');
    setApproach(data.approach || 'native_concept');
    setLoopCount(data.loop_count || 0);
    const history = (data.history || []).map(fromHistory);
    const last = [...history].reverse().find(m => m.role === 'ai');
    if (last?.type === 'mastery_check') { setPhase('mastery_check'); setCheckAt(Date.now()); }
    // Coming back: old messages stay in the transcript (each with Replay);
    // she says a short welcome-back line instead of replaying them.
    const welcome = data.resumed && data.welcome_back ? withId({ role: 'ai', content: data.welcome_back.message, caption_en: data.welcome_back.caption_en, type: 'welcome' }) : null;
    // During a check the question stays the current line: the welcome goes just before it.
    const inCheck = last?.type === 'mastery_check';
    const at = inCheck ? history.lastIndexOf(last) : history.length;
    setMessages(welcome ? [...history.slice(0, at), welcome, ...history.slice(at)] : history);
    setBusy(false);
    setHelpSent(false);
    welcomeRef.current = welcome && inCheck ? welcome.content : '';
    // Speak only after a tap: browsers block sound that starts on its own.
    const first = inCheck ? last : (welcome || last);
    if (first && !lowBwRef.current && startedRef.current) say(welcomeRef.current ? `${welcomeRef.current} ${first.content}` : first.content, first.id);
  }, [say]);

  useEffect(() => {
    startSession();
    getOr('/learner/profile', MOCK_PROFILE, d => d && d.voice_prefs).then(p => {
      const v = p.voice_prefs || {};
      setDeviceVoice(v.deviceVoice);
      setShowEnglish(v.showEnglishCaptions !== false);
      if (RATES.includes(v.rate)) setRate(v.rate);
      setHandsFree(!!v.handsFree);
      if (v.startInVoice === false && !params.get('mode')) setMode('typing');
    });
    // Warm-ups (v4.3 §8): up to 2 due reviews come before new material.
    let skipped = false;
    try { skipped = sessionStorage.getItem('qubirex_warmup_later') === '1'; } catch { /* storage blocked */ }
    if (!skipped) api.get('/learner/reviews/due').then(r => setWarmups((r.data.warmups || []).length)).catch(() => {});
    getOr('/learner/dashboard', MOCK_LEARNER_DASHBOARD, d => d && typeof d.total_nodes !== 'undefined')
      .then(d => d.current_node_index && setNodePos({ i: d.current_node_index, n: d.total_nodes }));
  }, []);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);

  // Session timer + active-time heartbeat (counts only while the tab is visible).
  useEffect(() => {
    const tick = setInterval(() => { if (document.visibilityState === 'visible') setElapsed(s => s + 1); }, 1000);
    return () => clearInterval(tick);
  }, []);
  // Input anywhere on the page counts as activity; hidden time is reported with check answers.
  useEffect(() => {
    const mark = () => { lastInputRef.current = Date.now(); };
    const vis = () => {
      const tr = trackerRef.current;
      if (document.visibilityState === 'hidden') tr.hiddenSince = Date.now();
      else if (tr.hiddenSince) { tr.tab_hidden_ms += Date.now() - tr.hiddenSince; tr.hiddenSince = null; }
    };
    window.addEventListener('keydown', mark);
    window.addEventListener('pointerdown', mark);
    document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener('keydown', mark); window.removeEventListener('pointerdown', mark); document.removeEventListener('visibilitychange', vis); };
  }, []);
  useEffect(() => {
    if (!sessionId || sessionId.startsWith('demo')) return undefined;
    flush();
    const beat = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const body = { session_id: sessionId, visible: true, last_input_at: new Date(lastInputRef.current).toISOString(), occurred_at: new Date().toISOString() };
      api.post('/learner/session/heartbeat', body).catch((e) => { if (!e.response) enqueue('heartbeat', body); });
    }, 30000);
    return () => clearInterval(beat);
  }, [sessionId]);

  // ── Turn handling ───────────────────────────────────────────────────────────
  const applyResponse = useCallback((data) => {
    const ai = withId({ role: 'ai', content: cleanAiText(data.message, t), caption_en: data.caption_en, mermaid: data.mermaid, code: data.code });
    const extra = [];
    setNotice('');
    if (data.result === 'hold') {
      // Authenticity gate (A0): not evaluated; answer again in your own words.
      ai.type = 'feedback';
      setPhase('mastery_check');
      setNotice(data.caption_en || t('learn.session.pleaseAnswerInYour'));
    } else if (data.result === 'advance') {
      ai.type = 'advance_trigger';
      setResult(data);
      setPhase('result');
      if (data.provisional) setNotice(t('learn.session.professorWillDoubleCheck'));
    } else if (data.result === 'loop') {
      ai.type = 'loop_trigger';
      setLoopCount(data.loop_count);
      if (data.next_approach) setApproach(data.next_approach);
      setResult(data);
      setPhase('result');
      setAttempt(a => (a % 2) + 1);
    } else {
      ai.type = 'instruction';
      if (data.approach) setApproach(data.approach);
      if (data.decision === 'CHECK' && data.check_question) {
        extra.push(withId({ role: 'ai', content: data.check_question, type: 'mastery_check' }));
        trackerRef.current = newTracker();
        setCheckAt(Date.now());
        setResult(null);
      }
      setPhase(data.decision === 'CHECK' ? 'mastery_check' : 'instruction');
    }
    setMessages(prev => [...prev, ai, ...extra]);
    const speakNow = extra.length ? extra[extra.length - 1] : ai;
    // Spoken in both modes, so a typed question gets the same voice (AI-VOICE-SPEC §2).
    if (!lowBwRef.current) say(extra.length ? `${ai.content} ${speakNow.content}` : ai.content, speakNow.id, { turnStartedAt: turnRef.current });
  }, [say]);

  // While a reply is being written, a short "one moment" after a little
  // silence, so the wait never feels like a broken connection.
  const startWaiting = useCallback(() => {
    turnRef.current = Date.now();
    busyRef.current = true;
    if (modeRef.current !== 'voice' || lowBwRef.current) return;
    setTimeout(() => { if (busyRef.current) speech.speak(FILLER[bcp47] || FILLER['en-IN'], '__filler', { quiet: true }); }, 1200);
  }, [speech, bcp47]);

  const send = useCallback(async (content, inputMode, { requestCheck = false, provenance = null } = {}) => {
    const text = (content || '').trim();
    if ((!text && !requestCheck) || busy) return;
    speech.stop();
    setError('');
    setMessages(prev => [...prev, withId({ role: 'learner', content: text || t('session.ready'), type: 'response', input_mode: inputMode })]);
    setBusy(true);
    startWaiting();
    try {
      const res = await api.post('/learner/session/message', { content: text, session_id: sessionId, input_mode: inputMode, request_check: requestCheck, ...(provenance ? { provenance } : {}) });
      if (!res.data || !res.data.message) throw new Error('unexpected response shape');
      applyResponse(res.data);
    } catch (e) {
      if (speech.speakingId === '__filler') speech.stop();
      setError(navigator.onLine ? t('learn.session.couldnTReachProfessor') : t('learn.session.youAreOfflineLessons'));
    }
    busyRef.current = false;
    setBusy(false);
  }, [busy, sessionId, speech, applyResponse, t, startWaiting]);

  // A spoken check answer goes into the editable transcript, never straight in.
  const toCheckDraft = useCallback((text) => {
    const tr = trackerRef.current;
    trackerRef.current = { ...tr, mode: 'voice', original: `${tr.original ? `${tr.original} ` : ''}${text}`.trim() };
    setDraft(d => `${d ? `${d} ` : ''}${text}`.trim());
    setMode('typing');
    setNotice(t('learn.session.checkSpokenAnswerFix'));
  }, []);

  const sendAudio = useCallback(async (blob) => {
    setTranscribing(true); setBusy(true); setError('');
    startWaiting();
    try {
      const form = new FormData();
      form.append('audio', blob, 'answer.webm');
      if (sessionId) form.append('session_id', sessionId);
      const res = await api.post('/learner/session/voice', form);
      if (res.data?.check_pending) { toCheckDraft(res.data.transcript || ''); setTranscribing(false); setBusy(false); return; }
      if (!res.data || !res.data.message) throw new Error('unexpected response shape');
      setMessages(prev => [...prev, withId({ role: 'learner', content: res.data.transcript, type: 'response', input_mode: 'voice' })]);
      applyResponse(res.data);
    } catch (e) {
      if (speech.speakingId === '__filler') speech.stop();
      setError(errMsg(e, t('learn.session.couldnTHearTry')));
    }
    busyRef.current = false;
    setTranscribing(false); setBusy(false);
  }, [sessionId, applyResponse, toCheckDraft, startWaiting, speech]);

  // Spoken commands: repeat, slower, say it in English, I'm ready for the test.
  // ("Give an example" goes to her as a normal request.)
  const runCommand = useCallback((cmd) => {
    const last = lastAiRef.current;
    if (cmd === 'repeat') { speech.replay(); return true; }
    if (cmd === 'slower') {
      const slower = RATES[Math.max(0, RATES.indexOf(rate) - 1)];
      setRate(slower); speech.setRate(slower);
      setNotice(t('learn.session.speakingSlowerTofixed', { toFixed: slower.toFixed(1) }));
      if (!speech.speakingId) speech.replay();
      return true;
    }
    if (cmd === 'english') {
      if (last?.caption_en) say(last.caption_en, last.id, { lang: 'en-IN' });
      else setNotice(t('learn.session.thereNoEnglishVersion'));
      return true;
    }
    if (cmd === 'ready' && phaseRef.current === 'instruction') { send('', 'voice', { requestCheck: true }); return true; }
    return false;
  }, [speech, rate, say, send]);

  const mic = useSpeechInput({
    lang: bcp47,
    onFinal: (text) => {
      lastInputRef.current = Date.now();
      if (phaseRef.current === 'mastery_check') { toCheckDraft(text); return; }
      const cmd = parseVoiceCommand(text);
      if (cmd && runCommand(cmd)) return;
      send(text, 'voice');
    },
    onAudio: sendAudio,
    recorder: recorderOptions(lowBw)
  });

  micRef.current = mic;
  // Interrupt by speaking: in hands-free mode, starting to talk stops her and opens the mic.
  useBargeIn({
    active: handsFree && mode === 'voice' && !!speech.speakingId && speech.speakingId !== '__filler' && !mic.listening && !lowBw,
    onVoice: () => { speech.stop(); mic.start(); }
  });

  const toggleMic = () => {
    if (mic.listening) { mic.stop(); return; }
    speech.stop();
    setMode('voice');
    mic.start();
  };
  const toggleTyping = () => {
    if (mode === 'typing') { setMode('voice'); return; }
    if (mic.listening) mic.stop();
    speech.stop();
    setMode('typing');
  };
  const submitDraft = () => {
    const text = draft;
    setDraft('');
    if (phase === 'mastery_check') {
      const tr = trackerRef.current;
      const provenance = provenanceFor(tr, text);
      trackerRef.current = newTracker();
      send(text, tr.mode === 'voice' ? 'voice' : 'text', { provenance });
      return;
    }
    send(text, 'text');
  };

  // ── Derived view state ─────────────────────────────────────────────────────
  const lastAi = useMemo(() => [...messages].reverse().find(m => m.role === 'ai'), [messages]);
  const board = useMemo(() => messages.filter(m => m.mermaid || m.code), [messages]);
  const boardNew = tab !== 'board' && board.length > boardSeen;
  useEffect(() => { if (tab === 'board') setBoardSeen(board.length); }, [tab, board.length]);

  const orb = mic.listening ? 'listening' : busy ? 'thinking' : speech.speakingId ? 'speaking' : mode === 'typing' ? 'typing' : phase === 'mastery_check' ? 'yourTurn' : 'idle';
  const orbLabel = { listening: t('session.listening'), thinking: transcribing ? 'Transcribing…' : t('session.thinking'), speaking: t('session.speaking'), typing: t('session.typing'), yourTurn: t('session.yourTurn'), idle: t('session.idle') }[orb];
  const clock = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
  const langName = LANG_LABEL[language] || language;
  lastAiRef.current = lastAi;
  const liveCaption = mic.listening && mic.interim ? mic.interim : lastAi?.content;
  // The part she is saying right now is highlighted in the caption.
  const spoken = spokenRef.current;
  const speakingParts = !mic.listening && speech.part && spoken && speech.part.id === spoken.id ? speechParts(spoken.text) : null;

  // Back and End session return to the page that opened the lesson (Skill path,
  // a skill page, Reviews, Home…), not always Home.
  const backTo = (location.state?.from || params.get('from') || '').startsWith('/learn') ? (location.state?.from || params.get('from')) : '/learn/dashboard';
  const endSession = () => { speech.stop(); if (mic.listening) mic.stop(); navigate(backTo); };
  const tapToStart = () => {
    setStarted(true);
    if (lastAi && !lowBw) say(welcomeRef.current ? `${welcomeRef.current} ${lastAi.content}` : lastAi.content, lastAi.id);
  };
  const askProfessor = async () => {
    if (!result?.node?.id) return;
    try { await api.post(`/learner/skill/${result.node.id}/help`, { message: draft || '' }); setHelpSent(true); } catch (e) { setError(errMsg(e)); }
  };
  const anotherWay = () => { setPhase('instruction'); setResult(null); send(t('lj.session.anotherWayAsk'), 'text'); };
  const retryCheck = () => { setPhase('instruction'); setResult(null); send('', 'text', { requestCheck: true }); };
  const checkSecs = checkAt ? Math.max(0, Math.floor((Date.now() - checkAt) / 1000)) : 0;

  return (
    <div className="ln-session">
      <header className="ln-session-head">
        <Link to={backTo} className="ln-btn ln-btn-sm ln-hide-phone" onClick={() => speech.stop()} data-back><ArrowLeft size={16} aria-hidden="true" />{t('nav.back')}</Link>
        <Link to={backTo} className="ln-roundbtn ln-show-phone" aria-label={t('nav.back')} onClick={() => speech.stop()} data-back><ArrowLeft size={18} aria-hidden="true" /></Link>
        <div className="ln-col" style={{ flex: 1, minWidth: 0 }}>
          <span className="ln-session-title" style={{ fontSize: 'var(--fs-h3)', fontWeight: 600 }}>{nodeLabel || '…'}</span>
          <span className="ln-small ln-session-sub-desk" style={{ opacity: 0.75 }}>
            {clusterLabel}{nodePos ? ` · ${t('learn.session.lessonOf', { i: nodePos.i, n: nodePos.n })}` : ''}
          </span>
          <span className="ln-session-sub-phone ln-indic">{[APPROACH_NAMES[approach] && t(APPROACH_NAMES[approach]), langName, loopCount > 0 && t('learn.session.loopLoopcount', { loopCount })].filter(Boolean).join(' · ')}</span>
        </div>
        <div className="ln-row ln-wrap" style={{ gap: 8 }}>
          <span className="ln-tag ln-tag-lg ln-tag-info ln-hide-phone">{t('learn.session.approach')}{' '} {APPROACH_NAMES[approach] ? t(APPROACH_NAMES[approach]) : approach}</span>
          <LearningLangPicker compact onChange={() => { speech.stop(); window.location.reload(); }} />
          {loopCount > 0 && <span className="ln-tag ln-tag-lg ln-tag-warning ln-hide-phone">{t('learn.session.loopLoopcount', { loopCount })}</span>}
          <span className="ln-row ln-small" style={{ gap: 6, opacity: 0.75 }} aria-label={t('learn.session.sessionTimeClock', { clock })}><Clock size={16} aria-hidden="true" />{clock}</span>
          <button type="button" className="ln-btn ln-btn-sm ln-hide-phone ln-indic" onClick={endSession}>{t('session.end')}</button>
        </div>
      </header>

      <div className="ln-session-body">
        {/* Fault 7 (Sasi's fix list): typing mode shows the text box near the top and no microphone controls. */}
        <section className={`ln-stage ${mode === 'typing' ? 'is-typing' : ''}`} aria-label={t('learn.session.voiceStage')} data-mode={mode}>
          {phase === 'mastery_check' && (
            <div className="ln-banner-check lj-check-banner ln-indic" role="status" data-check-state>
              <Award size={18} aria-hidden="true" />
              <span><b>{t('lj.session.checkTitle')}</b> · {t('lj.session.attempt', { n: attempt })} · {t('lj.session.fresh')}</span>
              <span className="ln-row" style={{ gap: 4 }}><Clock size={14} aria-hidden="true" />{Math.floor(checkSecs / 60)}:{String(checkSecs % 60).padStart(2, '0')}</span>
            </div>
          )}
          {!started && !lowBw && phase !== 'result' && mode !== 'typing' && (
            <button type="button" className="lj-tapstart" onClick={tapToStart} data-tap-start>
              <Play size={40} aria-hidden="true" />
              <span>{t('lj.session.tapToStart')}</span>
              <span className="ln-small">{t('lj.session.tapToStartWhy')}</span>
            </button>
          )}
          {warmups > 0 && (
            <div className="ln-banner-check" role="status" style={{ flexWrap: 'wrap', gap: 10 }}>
              <span>{t('learn.session.warmUpFirstWarmups', { warmups })}</span>
              <span className="ln-row" style={{ gap: 8 }}>
                <button type="button" className="ln-btn ln-btn-sm ln-btn-primary" onClick={() => navigate('/learn/reviews?warmup=1')}>{t('learn.session.startWarmUp')}</button>
                <button type="button" className="ln-btn ln-btn-sm ln-btn-ghost-dark" onClick={() => { setWarmups(0); try { sessionStorage.setItem('qubirex_warmup_later', '1'); } catch { /* ignore */ } }}>{t('learn.session.later')}</button>
              </span>
            </div>
          )}

          <div className="ln-col ln-stage-main" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22, width: '100%' }}>
            <div className={`ln-orb-ring is-${orb}`}><div><div className="ln-orb" /></div></div>
            <div className="ln-col" style={{ alignItems: 'center', gap: 4 }}>
              <span className="ln-kicker" style={{ color: 'var(--qx-primary)' }}>{t('learn.session.professorQubirex')}</span>
              <span className="ln-indic" style={{ fontSize: 'var(--fs-body)', color: 'var(--stage-muted)' }} aria-live="polite">{orbLabel}</span>
            </div>
            <div className={`ln-wave ${orb === 'speaking' || orb === 'listening' ? 'is-on' : ''} ${orb === 'listening' ? 'is-listening' : ''}`} aria-hidden="true">
              {WAVE.map((h, i) => <span key={i} style={{ '--h': `${h}px`, animationDelay: `${(i % 7) * 0.09}s` }} />)}
            </div>

            {phase === 'result' && result && !result.passed ? (
              <div className="ln-col lj-session-result" style={{ gap: 12, width: '100%', maxWidth: 560 }} data-result-screen>
                <ResultCard result={result.result_band || 'fail'} feedback={result.feedback_parts} labelChange={result.label_change}>
                  {result.forced && <span className="ln-xs ln-muted">{t('lj.session.forced')}</span>}
                </ResultCard>
                <div className="ln-row ln-wrap" style={{ gap: 8, justifyContent: 'center' }}>
                  <button type="button" className="ln-btn ln-btn-primary" onClick={anotherWay} disabled={busy}><Repeat size={16} aria-hidden="true" />{t('lj.session.anotherWay')}</button>
                  <button type="button" className="ln-btn" onClick={retryCheck} disabled={busy}><Award size={16} aria-hidden="true" />{t('lj.session.tryAgain')}</button>
                  <button type="button" className="ln-btn" onClick={askProfessor} disabled={helpSent}><MessageCircleQuestion size={16} aria-hidden="true" />{helpSent ? t('lj.session.helpSent') : t('lj.session.askProfessor')}</button>
                </div>
              </div>
            ) : phase === 'result' ? (
              <div className="ln-col ln-indic" style={{ alignItems: 'center', gap: 12, textAlign: 'center' }}>
                <p className="ln-caption-te">{lastAi?.content}</p>
                {result?.feedback_parts && (
                  <div style={{ width: '100%', maxWidth: 560, textAlign: 'left' }}>
                    <ResultCard result="pass" feedback={result.feedback_parts} labelChange={result.label_change}>
                      {result.forced && <span className="ln-xs ln-muted">{t('lj.session.forced')}</span>}
                    </ResultCard>
                  </div>
                )}
                {result?.programme_complete ? (
                  <>
                    <strong style={{ fontSize: 'var(--fs-h2)', color: 'var(--stage-listen)' }}>{t('session.complete')}</strong>
                    <Link to="/learn/record" className="ln-btn ln-btn-primary ln-btn-lg">{t('learn.session.seeCapabilityRecord')}</Link>
                  </>
                ) : (
                  <>
                    <strong style={{ fontSize: 'var(--fs-h2)', color: 'var(--stage-listen)' }}>✓ {t('session.advance')}</strong>
                    <span style={{ color: 'var(--stage-muted)' }}>{t('session.nextSkill')}: <b style={{ color: 'var(--stage-text)' }}>{result?.next_node?.label}</b></span>
                    <div className="ln-row ln-wrap" style={{ gap: 8, justifyContent: 'center' }}>
                      <button type="button" className="ln-btn ln-btn-primary ln-btn-lg" onClick={() => startSession()} data-next-lesson>{t('session.next')} →</button>
                      <Link className="ln-btn" to="/learn/reviews"><ListChecks size={16} aria-hidden="true" />{t('lj.session.review')}</Link>
                      {result?.node?.id && <Link className="ln-btn" to={`/learn/skill/${result.node.id}?tab=progress`}>{t('lj.session.skillPage')}</Link>}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="ln-col" style={{ gap: 10, alignItems: 'center', width: '100%' }}>
                {speakingParts ? (
                  <p lang={spoken?.text === lastAi?.caption_en ? 'en' : bcp47} className="ln-caption-te">
                    {speakingParts.map((p, i) => <span key={i} className={i === speech.part.index ? 'ln-speaking-now' : i < speech.part.index ? 'ln-spoken' : ''}>{p} </span>)}
                  </p>
                ) : (
                  <p lang={bcp47} className="ln-caption-te" aria-live="polite">{liveCaption || (busy ? '' : '…')}</p>
                )}
                {mode === 'voice' && !busy && !mic.listening && phase === 'instruction' && (
                  <p className="ln-xs" style={{ color: 'var(--stage-muted)', margin: 0 }}>{t('learn.session.sayRepeatSlowerEnglish')}{handsFree ? t('learn.session.handsFreeJustStart') : ''}</p>
                )}
                {showEnglish && !mic.listening && lastAi?.caption_en && <p className="ln-caption-en" lang="en">{lastAi.caption_en}</p>}
                {orb !== 'listening' && <VoiceStatus speech={speech} dark />}
              </div>
            )}
          </div>

          {notice && !error && <div className="ln-banner-check" role="status">{notice}</div>}
          {error && <div className="ln-banner-check" role="alert" style={{ background: 'var(--danger-bg)', borderColor: 'var(--status-danger)', color: 'var(--danger)' }}>{error}</div>}
          {!error && <MicError error={mic.error} onType={mode === 'typing' ? undefined : () => setMode('typing')} className="ln-banner-check" style={{ background: 'var(--danger-bg)', borderColor: 'var(--status-danger)', color: 'var(--danger)' }} />}

          {mode === 'typing' && phase !== 'result' && (
            <div className="ln-typebar">
              <label htmlFor="typed" className="ln-sr">{t('learn.session.typeAnswer')}</label>
              <textarea id="typed" rows={2} value={draft} disabled={busy} autoFocus
                placeholder={t('session.typeHere')}
                onChange={e => setDraft(e.target.value)}
                onPaste={e => { if (phase === 'mastery_check') trackerRef.current = recordPaste(trackerRef.current, e.clipboardData.getData('text')); }}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitDraft(); } }} />
              <button type="button" className="ln-btn ln-btn-primary ln-btn-lg ln-indic" style={{ borderRadius: 'var(--radius-lg)' }} onClick={submitDraft} disabled={busy || !draft.trim()}>{t('session.send')}</button>
            </div>
          )}

          {phase !== 'result' && mode === 'typing' && (
            <div className="ln-row ln-stage-controls is-typing" style={{ gap: 12, justifyContent: 'center' }}>
              <button type="button" className="ln-btn lj-type-toggle" aria-pressed onClick={toggleTyping} data-type-toggle>
                <Mic size={18} aria-hidden="true" />{t('lj.session.speakInstead')}
              </button>
            </div>
          )}
          {phase !== 'result' && mode !== 'typing' && (
            <div className="ln-row ln-stage-controls" style={{ gap: 18, justifyContent: 'center' }}>
              <button type="button" className="ln-roundbtn" aria-label={t('learn.session.replayLastAnswer')} disabled={!lastAi || !speech.supported} onClick={() => lastAi && say(lastAi.content, lastAi.id)}><RotateCcw size={20} aria-hidden="true" /></button>
              <button type="button" className="ln-roundbtn ln-hide-stage-phone" aria-label={t('learn.session.playbackSpeedRateChange', { rate })} onClick={() => setRate(r => RATES[(RATES.indexOf(r) + 1) % RATES.length])}>{rate.toFixed(1)}×</button>
              <div className="ln-col" style={{ alignItems: 'center', gap: 8 }}>
                <button type="button" className={`ln-mic ${mic.listening ? 'is-listening' : ''}`} onClick={toggleMic} disabled={(busy && !mic.listening) || !mic.supported}
                  aria-label={mic.listening ? t('session.tapStop') : t('session.tapSpeak')} aria-pressed={mic.listening}>
                  <Mic size={30} aria-hidden="true" />
                </button>
                <span className="ln-small ln-indic" style={{ color: 'var(--stage-muted)' }}>{mic.listening ? t('session.tapStop') : t('session.tapSpeak')}</span>
              </div>
              <button type="button" className="ln-roundbtn ln-hide-stage-phone" aria-label={speech.paused ? t('learn.session.resumeVoice') : t('learn.session.pauseVoice')} disabled={!speech.speakingId}
                onClick={() => (speech.paused ? speech.resume() : speech.pause())}>
                {speech.paused ? <Play size={20} aria-hidden="true" /> : <Pause size={20} aria-hidden="true" />}
              </button>
              <button type="button" className="ln-btn lj-type-toggle" aria-pressed={mode === 'typing'} onClick={toggleTyping} data-type-toggle>
                {mode === 'typing' ? <Mic size={18} aria-hidden="true" /> : <Keyboard size={18} aria-hidden="true" />}{mode === 'typing' ? t('lj.session.speakInstead') : t('lj.session.typeInstead')}
              </button>
            </div>
          )}
        </section>

        <aside className={`ln-sidepanel ${sheetOpen ? 'is-open' : ''}`} aria-label={t('learn.session.transcriptBoard')}>
          <button type="button" className="ln-sheet-handle" onClick={() => setSheetOpen(o => !o)} aria-label={sheetOpen ? t('learn.session.hideTranscript') : t('learn.session.showTranscriptBoard')} aria-expanded={sheetOpen} />
          <div className="ln-tabs" role="tablist" style={{ padding: '6px 20px 0' }}>
            <button type="button" role="tab" className="ln-tab ln-indic" aria-selected={tab === 'transcript'} onClick={() => { setTab('transcript'); setSheetOpen(true); }}>{t('session.transcript')}</button>
            <button type="button" role="tab" className="ln-tab ln-indic" aria-selected={tab === 'board'} onClick={() => { setTab('board'); setSheetOpen(true); }}>
              {t('session.board')}{board.length > 0 && ` · ${board.length}`}{boardNew && <span className="ln-sr"> {' '}{t('learn.session.new')}</span>}
              {boardNew && <span aria-hidden="true" style={{ display: 'inline-block', width: 7, height: 7, borderRadius: 99, background: 'var(--accent-700)', marginLeft: 6, verticalAlign: 'middle' }} />}
            </button>
          </div>

          <div className="ln-sidepanel-scroll" role="tabpanel">
            {tab === 'transcript' ? (
              <>
                {messages.map(m => {
                  const you = m.role === 'learner';
                  const now = speech.speakingId === m.id;
                  const cls = now ? 'is-now' : m.type === 'mastery_check' ? 'is-check' : m.type === 'advance_trigger' ? 'is-advance' : '';
                  return (
                    <div key={m.id} className={`ln-msg ${you ? 'is-you' : ''}`}>
                      <span className="ln-msg-who">{you ? t(m.input_mode === 'voice' ? 'learn.session.youSpoken' : 'learn.session.youTyped') : `${t('learn.session.professorName')}${now ? ' ' + t('learn.session.speaking') : ''}`}</span>
                      <div className={`ln-bubble ${cls}`} lang={bcp47}>
                        {m.content}
                        {!you && showEnglish && m.caption_en && <span className="ln-bubble-en" lang="en">{m.caption_en}</span>}
                      </div>
                      {speech.supported && (
                        <button type="button" className="ln-play" onClick={() => (now ? speech.stop() : say(m.content, m.id))}>
                          <Volume2 size={14} aria-hidden="true" />{now ? t('learn.session.stop') : t('learn.session.play')}
                        </button>
                      )}
                    </div>
                  );
                })}
                {busy && <div className="ln-msg"><span className="ln-msg-who">{t('learn.session.professorQubirex')}</span><div className="ln-bubble"><span className="ln-typing-dots" aria-label={t('learn.session.thinking')}><span /><span /><span /></span></div></div>}
                <div ref={endRef} />
              </>
            ) : (
              <>
                <span className="ln-small ln-muted">{t('learn.session.diagramsCodeProfessorShares')}</span>
                {board.length === 0 && <div className="ln-tile ln-small ln-muted" style={{ padding: 20, textAlign: 'center' }}>{t('learn.session.nothingBoardYet')}</div>}
                {[...board].reverse().map(m => (
                  <div key={m.id} className="ln-col" style={{ gap: 10 }}>
                    {m.mermaid && <MermaidDiagram source={m.mermaid} where="session" />}
                    {m.code && <pre className="ln-board-code"><code>{m.code}</code></pre>}
                  </div>
                ))}
              </>
            )}
          </div>

          {phase !== 'result' && (
            <div style={{ boxSizing: 'border-box', padding: '16px 20px 20px', borderTop: '1px solid var(--color-border)' }} className="ln-col ln-panel-foot">
              <button type="button" className="ln-btn ln-btn-primary ln-btn-block ln-indic" style={{ minHeight: 48, fontSize: 'var(--fs-body)', marginBottom: 10 }}
                disabled={busy || phase === 'mastery_check'} onClick={() => send('', mode === 'voice' ? 'voice' : 'text', { requestCheck: true })}>
                {t('session.ready')}
              </button>
              <span className="ln-xs ln-muted ln-panel-note" style={{ textAlign: 'center' }}>
                {mic.onDevice ? t('learn.session.browserTurnsSpeechInto') : t('learn.session.voiceTranscribedServerKept')}
              </span>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
