// core/courses/diagnose.js — QBX-047: read the code a learner pastes into
// "Ask Professor Qubirex" and name the bug it actually has, instead of the
// lesson's stock list of mistakes. Static checks only (nothing is run), for the
// beginner bugs in the Python and Java courses. Each finding has a message in
// English, Telugu and Hindi ({x} is filled from the code).

const SAY = {
  input_maths: {
    en: '{v} {come} from input(), which gives text (a string), so {expr} fails with a TypeError: Python cannot use {op} on text. Convert when you read: {first} = int(input()).',
    te: '{vs} input() నుంచి {te_come}; input() టెక్స్ట్ (string) ఇస్తుంది, కాబట్టి {expr} TypeError ఇస్తుంది: టెక్స్ట్‌పై {op} పని చేయదు. చదివేటప్పుడే మార్చండి: {first} = int(input()).',
    hi: '{vs} input() से {hi_come}; input() टेक्स्ट (string) देता है, इसलिए {expr} पर TypeError आता है: टेक्स्ट पर {op} नहीं चलता। पढ़ते समय ही बदलिए: {first} = int(input())।'
  },
  input_repeat: {
    en: '{v} {come} from input(), which gives text, so {expr} repeats the text ("5" * 2 is "55") instead of multiplying. Convert when you read: {first} = int(input()).',
    te: '{vs} input() నుంచి {te_come}, అది టెక్స్ట్ ఇస్తుంది, కాబట్టి {expr} గుణించకుండా టెక్స్ట్‌ను మళ్లీ రాస్తుంది ("5" * 2 = "55"). చదివేటప్పుడే మార్చండి: {first} = int(input()).',
    hi: '{vs} input() से {hi_come}, जो टेक्स्ट देता है, इसलिए {expr} गुणा करने की जगह टेक्स्ट दोहराता है ("5" * 2 = "55")। पढ़ते समय ही बदलिए: {first} = int(input())।'
  },
  input_join: {
    en: '{v} {come} from input(), which gives text, so {expr} joins the texts ("2" + "3" is "23") instead of adding. Convert when you read: {first} = int(input()).',
    te: '{vs} input() నుంచి {te_come}, అది టెక్స్ట్ ఇస్తుంది, కాబట్టి {expr} కూడకుండా టెక్స్ట్‌లను కలుపుతుంది ("2" + "3" = "23"). చదివేటప్పుడే మార్చండి: {first} = int(input()).',
    hi: '{vs} input() से {hi_come}, जो टेक्स्ट देता है, इसलिए {expr} जोड़ने की जगह टेक्स्ट मिला देता है ("2" + "3" = "23")। पढ़ते समय ही बदलिए: {first} = int(input())।'
  },
  input_compare: {
    en: '{v} comes from input(), which gives text, so {expr} compares text with a number and is always False. Convert first: {v} = int(input()).',
    te: '{v} input() నుంచి వస్తుంది, అది టెక్స్ట్, కాబట్టి {expr} టెక్స్ట్‌ను సంఖ్యతో పోలుస్తుంది, ఎప్పుడూ False. ముందే మార్చండి: {v} = int(input()).',
    hi: '{v} input() से आता है, जो टेक्स्ट है, इसलिए {expr} टेक्स्ट की तुलना संख्या से करता है और हमेशा False होता है। पहले बदलिए: {v} = int(input())।'
  },
  assign_in_condition: {
    en: 'In "{line}", = assigns a value; to compare, use ==.',
    te: '"{line}" లో = విలువను కేటాయిస్తుంది; పోల్చడానికి == వాడండి.',
    hi: '"{line}" में = मान रखता है; तुलना के लिए == लिखिए।'
  },
  missing_colon: {
    en: '"{line}" needs a colon (:) at the end; without it Python gives a SyntaxError.',
    te: '"{line}" చివర colon (:) కావాలి; లేకపోతే Python SyntaxError ఇస్తుంది.',
    hi: '"{line}" के अंत में colon (:) चाहिए; इसके बिना Python SyntaxError देता है।'
  },
  name_not_set: {
    en: 'If {v} has no value before this line, Python stops with NameError: name \'{v}\' is not defined. Set it first (for example {v} = 0), and spell it the same way every time.',
    te: 'ఈ లైన్ ముందు {v} కి విలువ ఇవ్వకపోతే Python NameError: name \'{v}\' is not defined తో ఆగుతుంది. ముందు విలువ ఇవ్వండి (ఉదా. {v} = 0), పేరు ప్రతిసారీ ఒకేలా రాయండి.',
    hi: 'अगर इस लाइन से पहले {v} को मान नहीं दिया, तो Python NameError: name \'{v}\' is not defined पर रुकता है। पहले मान दीजिए (जैसे {v} = 0), और नाम हर बार एक जैसा लिखिए।'
  },
  print_no_brackets: {
    en: '"{line}": in Python 3, print needs brackets: print(...).',
    te: '"{line}": Python 3 లో print కి brackets కావాలి: print(...).',
    hi: '"{line}": Python 3 में print के साथ brackets चाहिए: print(...)।'
  },
  java_string_eq: {
    en: 'In "{line}", == checks whether two Strings are the same object, not the same text. Use {fix}.',
    te: '"{line}" లో == రెండు String లు ఒకే object అవునా అని చూస్తుంది, ఒకే text కాదు. {fix} వాడండి.',
    hi: '"{line}" में == देखता है कि दोनों String एक ही object हैं या नहीं, text नहीं। {fix} लिखिए।'
  },
  java_semicolon: {
    en: '"{line}" needs a semicolon (;) at the end.',
    te: '"{line}" చివర semicolon (;) కావాలి.',
    hi: '"{line}" के अंत में semicolon (;) चाहिए।'
  },
  java_int_decimal: {
    en: 'In "{line}", an int cannot hold a decimal value; use double, or a whole number.',
    te: '"{line}" లో int దశాంశ విలువను ఉంచలేదు; double వాడండి, లేదా పూర్ణ సంఖ్య ఇవ్వండి.',
    hi: '"{line}" में int दशमलव मान नहीं रख सकता; double लिखिए, या पूर्ण संख्या दीजिए।'
  }
};

const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));
const join = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]);

/** Does the text contain code (more than a word or two of it)? */
export function looksLikeCode(text) {
  const t = String(text || '');
  return /\b(input|print|int|def|for|while|if|return|System\.out|Scanner|String|public)\b[^\n]*[()=;:{]/.test(t) || /[a-z_]\w*\s*=\s*[^=]/i.test(t) && /[();]/.test(t);
}

// The code part of a message: lines (or ;-separated statements) that look like code.
function statements(text) {
  return String(text || '').split(/\n|;(?=\s*[a-z_])/i).map(s => s.trim())
    // "error aa raha hai: if marks = 35:", "error in for i in range(5)": drop the words before the code.
    .map(s => s.replace(/^.*?[?:]\s+(?=(?:if|elif|while|for|def|class|print)\b|[a-z_]\w*\s*=)/i, '').replace(/^.*?\b(?=for\s+[a-z_]\w*\s+in\s)/i, ''))
    .filter(s => /[()=:;{}]|^\s*(if|for|while|def|print|else|elif|return)\b/.test(s));
}

function python(code) {
  const out = [];
  const lines = statements(code);
  const fromInput = new Set();
  // a = input() anywhere in the message, also after a sentence ("what is wrong? a = input()").
  for (const m of String(code).matchAll(/(?:^|[\s;?:.,])([a-z_]\w*)\s*=\s*input\s*\(/gi)) fromInput.add(m[1]);
  for (const m of String(code).matchAll(/(?:^|[\s;?:.,])([a-z_]\w*)\s*=\s*(?:int|float)\s*\(\s*\1\s*\)/gi)) fromInput.delete(m[1]);
  const v = [...fromInput];
  if (v.length) {
    const re = new RegExp(`\\b(${v.join('|')})\\s*(//|\\*\\*|[%*/+-])\\s*([a-z_]\\w*|\\d+)|\\b([a-z_]\\w*|\\d+)\\s*(//|\\*\\*|[%*/+-])\\s*\\b(${v.join('|')})\\b`, 'i');
    for (const l of lines) {
      const m = re.exec(l);
      if (!m) continue;
      const expr = m[0].trim();
      const op = m[2] || m[5];
      const used = v.filter(x => new RegExp(`\\b${x}\\b`).test(expr));
      // "+" on two inputs joins text; with a number it fails ("2" + 3), which is the same TypeError.
      const bothText = used.length === 2 || (m[3] && fromInput.has(m[3])) || (m[4] && fromInput.has(m[4]));
      const names = used.length ? used : v;
      // Text + text joins and text * number repeats (no error, a wrong answer); anything else is a TypeError.
      const id = op === '+' && bothText ? 'input_join' : op === '*' && !bothText ? 'input_repeat' : 'input_maths';
      out.push({ id, v: join(names), vs: names.join(', '), come: names.length > 1 ? 'come' : 'comes', te_come: names.length > 1 ? 'వస్తాయి' : 'వస్తుంది', hi_come: names.length > 1 ? 'आते हैं' : 'आता है', expr, op, first: names[0] });
      break;
    }
    if (!out.length) {
      for (const l of lines) {
        const m = new RegExp(`\\b(${v.join('|')})\\s*(==|!=|<=|>=|<|>)\\s*\\d+`).exec(l);
        if (m) { out.push({ id: 'input_compare', v: m[1], expr: m[0] }); break; }
      }
    }
  }
  for (const l of lines) {
    if (/^(if|elif|while)\b[^=!<>]*[^=!<>]=[^=]/.test(l)) { out.push({ id: 'assign_in_condition', line: l }); break; }
  }
  for (const l of lines) {
    if (/^(if|elif|else|for|while|def|class)\b/.test(l) && !/:\s*(#.*)?$/.test(l) && !/:\s*\S/.test(l)) {
      // "if x > 3 print("big") gives a syntax error, why?": quote the header only.
      const head = (/^((?:if|elif|while)\s+[^:]*?)\s+(?=print\b|return\b|[a-z_]\w*\s*=)/.exec(l) || [])[1] || l.replace(/\s+(gives|why|ani|enduku|kyun|ఎందుకు|क्यों).*$/i, '');
      out.push({ id: 'missing_colon', line: head }); break;
    }
  }
  // print(total) with total never given a value in what was pasted.
  if (!out.length) {
    const assigned = new Set([...String(code).matchAll(/(?:^|[\s;?:.,(])([a-z_]\w*)\s*(?:=(?!=)|\+=|-=)/gi)].map(m => m[1]));
    for (const m of String(code).matchAll(/\bfor\s+([a-z_]\w*)\s+in\b|\bdef\s+\w+\s*\(([^)]*)\)/gi)) (m[1] ? [m[1]] : m[2].split(',')).forEach(x => assigned.add(x.trim().split(/[=:\s]/)[0]));
    for (const m of String(code).matchAll(/\bprint\s*\(\s*([a-z_]\w*)\s*\)/gi)) {
      if (!assigned.has(m[1]) && !['input', 'len', 'str', 'int'].includes(m[1])) { out.push({ id: 'name_not_set', v: m[1] }); break; }
    }
  }
  for (const l of lines) {
    if (/^print\s+[^(\s]/.test(l)) { out.push({ id: 'print_no_brackets', line: l }); break; }
  }
  return out;
}

function java(code) {
  const out = [];
  const lines = String(code || '').split(/\n/).map(s => s.trim()).filter(Boolean);
  const strings = new Set((String(code).match(/\bString\s+([a-z_]\w*)/gi) || []).map(s => s.split(/\s+/)[1]));
  for (const l of lines) {
    if (/\b(if|while)\s*\([^()=!<>]*[^=!<>]=[^=][^)]*\)/.test(l)) { out.push({ id: 'assign_in_condition', line: l }); break; }
  }
  for (const l of lines) {
    const m = /([a-z_][\w.()]*|"[^"]*")\s*==\s*([a-z_][\w.()]*|"[^"]*")/i.exec(l);
    if (m && (/^"/.test(m[1]) || /^"/.test(m[2]) || strings.has(m[1]) || strings.has(m[2]))) {
      const [a, b] = /^"/.test(m[1]) ? [m[2], m[1]] : [m[1], m[2]];
      out.push({ id: 'java_string_eq', line: l, fix: `${a}.equals(${b})` }); break;
    }
  }
  for (const l of lines) {
    if (/^int\s+[a-z_]\w*\s*=\s*-?\d+\.\d+/.test(l)) { out.push({ id: 'java_int_decimal', line: l }); break; }
  }
  for (const l of lines) {
    if (/^(int|double|String|boolean|long|char|System\.out\.|return\b|[a-z_]\w*\s*(=|\+\+|--|\+=|-=))/.test(l) && !/[;{}]\s*(\/\/.*)?$/.test(l) && !/^(if|for|while|else)\b/.test(l)) {
      out.push({ id: 'java_semicolon', line: l }); break;
    }
  }
  return out;
}

/**
 * The bugs this code has, most important first.
 * @returns {{ id: string, en: string, te: string, hi: string }[]}
 */
export function diagnose(code, language) {
  const found = language === 'java' ? java(code) : python(code);
  return found.map(f => ({ id: f.id, en: fill(SAY[f.id].en, f), te: fill(SAY[f.id].te, f), hi: fill(SAY[f.id].hi, f) }));
}
