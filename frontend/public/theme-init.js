/* public/theme-init.js — runs before paint (a blocking script in <head>, not
   inline, so the Content-Security-Policy can forbid inline scripts: QBX-014). */
// Applied before paint: no light-mode flash on a saved dark session, and
// the page language matches the saved interface language.
try {
  var t = localStorage.getItem('qubirex_theme');
  document.documentElement.setAttribute('data-theme', t === 'dark' ? 'dark' : 'light');
  var l = localStorage.getItem('qubirex_ui_lang');
  document.documentElement.setAttribute('lang', l === 'telugu' ? 'te' : l === 'hindi' ? 'hi' : 'en');
  // Preload the script font for the saved language so Telugu/Hindi never flash as broken glyphs.
  var f = l === 'telugu' ? 'anek-telugu-telugu-400-normal' : l === 'hindi' ? 'anek-devanagari-devanagari-400-normal' : null;
  if (f) { var k = document.createElement('link'); k.rel = 'preload'; k.as = 'font'; k.type = 'font/woff2'; k.crossOrigin = ''; k.href = '/fonts/' + f + '.woff2'; document.head.appendChild(k); }
} catch (e) {}
