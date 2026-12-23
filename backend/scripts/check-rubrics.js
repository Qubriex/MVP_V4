#!/usr/bin/env node
// QBX-046: one rubric per Check question and per spoken challenge.
// A rubric lists the ideas THAT question asks about: a number is one of the
// lesson's check.keywords groups (its English, Telugu and Hindi words), an
// array is an idea the lesson list does not have. Pass = 60% of the rubric's
// ideas explained (rules_v3), so feedback names only the asked question's ideas.
//   node scripts/check-rubrics.js          write the rubrics into data/courses
//   node scripts/check-rubrics.js --check  exit 1 if the data differs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data/courses');

// Ideas several questions share.
const ASSIGN = ['assigns', 'assign', 'stores', 'store', 'saves', 'puts', 'gives a value', 'కేటాయి', 'నిల్వ', 'పెడుతుంది', 'असाइन', 'रखता', 'सहेज'];
const NOTHING = ['returns nothing', 'nothing', 'no value', 'ఏమీ', 'ఏ విలువా ఇవ్వదు', 'कुछ नहीं', 'कोई मान नहीं'];
const CTOR_VS_METHOD = ['same name as the class', 'same name', 'no return type', 'automatically', 'when the object is made', 'ఒకే పేరు', 'ఆటోమేటిక్', 'एक ही नाम', 'अपने आप'];
const BREAK = ['break', 'stops the loop', 'leave', 'ఆపు', 'रोक'];
const CONTINUE = ['continue', 'skip', 'next', 'దాటు', 'छोड़'];
const HIDES_ERRORS = ['hides', 'hide', 'other errors', 'every error', 'all errors', 'bugs', 'silent', 'దాచ', 'అన్ని తప్పులు', 'छिपा', 'सभी गलतियाँ'];

// Words students use for an idea that the lesson's keyword group lacks (appended to check.keywords).
const ADD_WORDS = { 'jv-m6-l1': { 2: ['refuse', 'yourself', 'raise'] } };

const RUBRICS = {
  'jv-m1-l1': {
    q: [[0, 1, 2], [['compiles', 'compile', 'compiler', 'bytecode', 'javac turns', 'కంపైల్', 'బైట్‌కోడ్', 'कंपाइल', 'बाइटकोड'], ['any computer', 'every computer', 'many computers', 'platform', 'jvm runs', 'ఏ కంప్యూటర్', 'అన్ని కంప్యూటర్', 'किसी भी कंप्यूटर', 'हर कंप्यूटर']]],
    c: [1, ['starts', 'first', 'begins', 'entry', 'మొదల', 'शुरू']]
  },
  'jv-m1-l2': { q: [[0, 1, 2], [0, 1]], c: [0, 1] },
  'jv-m1-l3': {
    q: [[0, 1], [['&&', '||'], ['both', 'either', 'any one', 'all true', 'రెండూ', 'ఏదో ఒకటి', 'दोनों', 'कोई एक']]],
    c: [1, ['drops the decimal', 'drop', 'drops', 'cut', 'thrown away', 'whole number', 'both are int', 'integer division', 'తీసివే', 'పూర్ణ సంఖ్య', 'हटा', 'पूर्ण संख्या']]
  },
  'jv-m1-l4': {
    q: [[0, 1, 2], [['nextint', 'nextline', 'reads'], ['enter', 'leftover', 'new line', 'మిగిలిన', 'बचा']]],
    c: [['println', 'print'], ['new line', 'next line', 'same line', 'కొత్త లైన్', 'అదే లైన్', 'नई लाइन', 'उसी लाइन']]
  },
  'jv-m2-l1': {
    q: [[0, 1], [2, ['content', 'same text', 'same letters', 'memory', 'reference', 'same object', 'అక్షరాలు', 'మెమరీ', 'अक्षर', 'मेमोरी']]],
    c: [1, ASSIGN]
  },
  'jv-m2-l2': {
    q: [[0, 1], [2, ['index', 'position', 'counter', 'count', 'ఇండెక్స్', 'స్థానం', 'स्थान', 'इंडेक्स']]],
    c: [0, 1, ['5', 'five', '0 to 4', 'ఐదు', 'पाँच']]
  },
  'jv-m2-l3': { q: [[0, 2], [0, 1]], c: [1, ['at least', 'menu', 'show first', 'before the check', 'కనీసం', 'कम से कम']] },
  'jv-m3-l1': {
    q: [[0, 2], [1, NOTHING, ['belongs to the class', 'class', 'without an object', 'no object', 'object లేకుండా', 'बिना object']]],
    c: [0, 1, ['jumps', 'comes back', 'back to main', 'returns', 'వెనక్కి', 'वापस']]
  },
  'jv-m3-l2': {
    q: [[0, 1, 2], [1, ['definition', 'declared', 'placeholder', 'variable', 'in the method', 'నిర్వచన', 'చరరాశి', 'परिभाषा', 'चर'], ['value', 'passed', 'when calling', 'actual', 'విలువ', 'పంప', 'मान', 'भेज']]],
    c: [['void'], NOTHING]
  },
  'jv-m3-l3': { q: [[0, 2], [0, ['never runs', 'not run', 'skipped', 'ends', 'stops', 'exits', 'leaves', 'నడవదు', 'ఆగ', 'ముగు', 'नहीं चलता', 'रुक', 'ख़त्म']]], c: [0, 1] },
  'jv-m3-l4': { q: [[0, ['number of', 'type of', 'types', 'count', 'match', 'arguments', 'సంఖ్య', 'రకం', 'संख्या', 'प्रकार']], [1, 2]], c: [1, 2] },
  'jv-m4-l1': {
    q: [[0, 1, 2], [2, ['each', 'every', 'item', 'element', 'one by one', 'ప్రతి', 'ఒక్కొక్క', 'हर', 'एक-एक']]],
    c: [1, ['start', 'begins', 'first index', 'zero', 'సున్నా', 'మొదల', 'शून्य', 'शुरू']]
  },
  'jv-m4-l2': { q: [[0, 2], [['number of rows', 'rows', 'row', 'వరుస', 'पंक्ति'], ['number of columns', 'columns', 'column', 'first row', 'నిలువ', 'कॉलम']]], c: [0, 1] },
  'jv-m4-l3': {
    q: [[0, 1], [2, ['slow', 'slower', 'fast', 'faster', 'time', 'memory', 'efficient', 'నెమ్మది', 'వేగం', 'धीमा', 'तेज़']]],
    c: [2, ['new string', 'returns', 'assign', 'store it', 'కొత్త', 'नई']]
  },
  'jv-m5-l1': { q: [[0, 1, 2], [1, ['reference', 'null', 'memory', 'no object', 'empty', 'ఖాళీ', 'మెమరీ', 'खाली', 'मेमोरी']]], c: [0, 1] },
  'jv-m5-l2': { q: [[0, 1], [2, ['field', 'same name', "object's own", 'instance variable', 'ఫీల్డ్', 'ఒకే పేరు', 'फ़ील्ड', 'एक ही नाम']]], c: [0, CTOR_VS_METHOD, 2] },
  'jv-m5-l3': { q: [[0, 1], [0, 2]], c: [1, ['typo', 'spelling', 'mistake', 'error', 'compiler', 'wrong name', 'తప్పు', 'गलती']] },
  'jv-m5-l4': { q: [[['polymorphism', 'override', 'overrides', 'same method', 'బహురూప', 'बहुरूप'], 1, 2], [0, 1, ['overloading', 'overload', 'different parameters', 'same class', 'compile time', 'పరామితులు', 'पैरामीटर']]], c: [2, ['real object', 'actual object', 'the object', 'sms object', 'అసలు object', 'असली object']] },
  'jv-m5-l5': {
    q: [[0, 2], [1, 0, ['inherit', 'one class', 'parent class', 'code', 'వారసత్వ', 'विरासत']]],
    c: [0, ['no body', 'abstract', 'incomplete', 'only promises', 'not a class', 'బాడీ లేదు', 'అసంపూర్ణ', 'अधूरा']]
  },
  'jv-m5-l6': { q: [[['private', 'hidden', 'hide', 'directly', 'దాచ', 'छिपा'], 2], [1, ['this', 'current object', 'own field', 'this object', 'ఈ object', 'इसी object']]], c: [1, CTOR_VS_METHOD] },
  'jv-m6-l1': { q: [[0, 1, 2], [1, 2, HIDES_ERRORS]], c: [0, 2] },
  'jv-m6-l2': {
    q: [[0, 1, 2], [2, ['checked', 'compile', 'compiler', 'outside', 'disk', 'may fail', 'కంపైల్', 'బయట', 'बाहर', 'डिस्क']]],
    c: [['files.write', 'write', 'writes'], ['replaces', 'overwrite', 'overwrites', 'old content', 'erases', 'తుడిచి', 'పాత', 'मिटा', 'पुरान']]
  },
  'jv-m7-l1': {
    q: [[0, ['grow', 'shrink', 'changes size', 'add', 'remove', 'పెరుగు', 'बढ़']], [2, ['primitive', 'boxing', 'autobox', 'generics', 'objects only', 'ప్రిమిటివ్', 'प्रिमिटिव']]],
    c: [['fixed size', 'fixed', 'స్థిర', 'स्थिर'], ['grow', 'shrink', 'changes size', 'add', 'పెరుగు', 'बढ़']]
  },
  'jv-m7-l2': { q: [[0, 1], [0, 2]], c: [0, 1] },
  'jv-m7-l3': { q: [[0, 1, 2], [1, 2]], c: [0, 1] },
  'jv-m7-l4': { q: [[0, ['without copying', 'no copy', 'same class', 'reuse', 'any type', 'కాపీ లేకుండా', 'बिना कॉपी']], [1, 2]], c: [0, 1] },
  'jv-m8-l1': { q: [[0, 1], [0, 2, ['double', 'twice', 'multiply', 'times 2', 'రెట్టింపు', 'दोगुना']]], c: [0, 2] },
  'jv-m8-l2': {
    q: [[0, 1, 2], [1, ['keeps', 'keep', 'removes', 'select', 'only some', 'fewer', 'ఉంచు', 'తీసివే', 'रख', 'हटा'], ['changes each', 'transform', 'convert', 'new value', 'each item', 'మార్చ', 'बदल']]],
    c: [0, ['unchanged', 'not changed', 'stays the same', 'new list', 'untouched', 'అలాగే ఉంటుంది', 'కొత్త list', 'वैसी ही', 'नई list']]
  },
  'jv-m9-l1': { q: [[0, 1], [2, ['easy to change', 'easy to fix', 'easy to test', 'change', 'fix', 'bug', 'సులభం', 'మార్చ', 'आसान', 'बदल']]], c: [0, 1] },
  'jv-m9-l2': { q: [[0, ['boundary', 'edge', 'where the discount starts', 'హద్దు', 'सीमा']], [0, 1]], c: [0, 2] },

  'py-m1-l1': {
    q: [[0, 2], [1, 2]],
    c: [2, ['instructions', 'instruction', 'computer', 'commands', 'tells', 'సూచన', 'కంప్యూటర్', 'निर्देश', 'कंप्यूटर']]
  },
  'py-m1-l2': {
    q: [[0, 1, 2, 3], [3, ['new value', 'replace', 'replaces', 'old value', 'overwrite', '15', 'name', 'label', 'కొత్త విలువ', 'పాత', 'పేరు', 'नया मान', 'पुरान', 'नाम']]],
    c: [0, 1, 2, 3]
  },
  'py-m1-l3': { q: [[0, 1, 2], [2, ASSIGN]], c: [2, ASSIGN] },
  'py-m1-l4': {
    q: [[0, 1, ['int(', 'convert', 'number', 'మార్చ', 'बदल']], [0, 1, ['shows', 'show', 'display', 'screen', 'prints', 'చూపి', 'తెర', 'दिखा', 'स्क्रीन']]],
    c: [0, 1, 2]
  },
  'py-m2-l1': {
    q: [[0, 1, 2, 3], [1, 3, ['first true', 'stops', 'skips', 'rest', 'wrong grade', 'never reached', 'ఆగ', 'మిగతా', 'रुक', 'बाकी']]],
    c: [0, 1, 3]
  },
  'py-m2-l2': { q: [[0, 1, 2], [0, 2, ['1 to 10', '10', 'stops before', 'up to', 'excluded', '1 నుండి 10', '1 से 10']]], c: [0, 1] },
  'py-m2-l3': { q: [[0, 1, 2], [0, 1, ["don't know", 'do not know', 'unknown', 'how many times', 'తెలియదు', 'ఎన్నిసార్లు', 'पता नहीं', 'कितनी बार']]], c: [0, 1, 2] },
  'py-m2-l4': {
    q: [[BREAK, CONTINUE], [['nested', 'loop inside', 'inside', 'inner', 'outer', 'లోపల', 'अंदर'], ['40', '4 times', '10 times', 'multiply', 'గుణ', 'गुणा']]],
    c: [BREAK, CONTINUE]
  },
  'py-m3-l1': { q: [[0, 2, ['call', 'run it', 'పిలు', 'కాల్', 'बुला', 'कॉल']], [0, 1]], c: [0, 1, 2] },
  'py-m3-l2': { q: [[0, 1, 2], [0, 1, 2]], c: [0, 1, 2] },
  'py-m3-l3': { q: [[0, 1, 2], [0, 1, 3]], c: [0, 2, 3] },
  'py-m3-l4': {
    q: [[0, 1], [2, ['outside', 'nameerror', 'error', 'only inside', 'బయట', 'बाहर']]],
    c: [0, 1, ['forever', 'never stops', 'recursionerror', 'crash', 'ఆగకుండా', 'అంతులేని', 'अनंत', 'कभी नहीं रुक']]
  },
  'py-m4-l1': {
    q: [[0, 1, 2], [0, ['4', 'last is', 'indexerror', 'error', 'out of range', 'సున్నా నుండి', 'शून्य से']]],
    c: [0, ['first', 'offset', 'distance', 'position', 'start', 'మొదటి', 'पहला']]
  },
  'py-m4-l2': { q: [[0, 1], [0, 2]], c: [0, 1] },
  'py-m4-l3': { q: [[0, 1, 2], [0, 2, ['union', 'intersection', 'both', 'either', 'రెండింటిలో', 'ఏదో ఒక', 'दोनों', 'किसी एक']]], c: [0, 1] },
  'py-m4-l4': { q: [[0, 1, 2], [0, 1, ['+ 1', '+= 1', 'add one', 'count', 'increase', 'పెంచు', 'बढ़ा']]], c: [0, 1] },
  'py-m4-l5': {
    q: [[['strip', 'removes the spaces', 'spaces', 'ఖాళీ', 'खाली'], ['title', 'capital', 'first letter', 'upper', 'పెద్ద అక్షర', 'बड़ा अक्षर']], [['split', 'breaks', 'list of', 'విడగొట్ట', 'तोड़'], ['join', 'joins', 'puts back', 'one string', 'కలుపు', 'जोड़']]],
    c: [2, ['immutable', 'returns', 'return', 'assign', 'store it', 'కొత్త', 'नई']]
  },
  'py-m5-l1': {
    q: [[0, 1, 2], [1, ['automatically', 'itself', 'even if', 'error', 'crash', 'తనంతట', 'अपने आप', 'गलती']]],
    c: [1, ['"w"', 'overwrite', 'overwrites', 'erase', 'erases', 'wipe', 'wipes', 'starts empty', 'తుడిచ', 'मिटा']]
  },
  'py-m5-l2': { q: [[0, ['except', 'catches', 'catch', 'handles', 'పట్టు', 'पकड़'], 2], [1, 2, HIDES_ERRORS]], c: [0, 1, ['skipped', 'skip', 'jumps', 'does not run', 'never runs', 'దాటి', 'छोड़']] },
  'py-m6-l1': { q: [[0, 1], [['__init__', 'init', 'sets', 'runs', 'set up', 'సెట్', 'सेट'], ['self', 'the object itself', 'this object', 'new object', 'ఈ object', 'यही object']]], c: [0, 1] },
  'py-m6-l2': { q: [[0, 1, 2], [0, 1]], c: [0, ['methods', 'attributes', 'everything', 'code', 'fields', 'data', 'పద్ధతులు', 'मेथड']] },
  'py-m6-l3': { q: [[0, ['pay', 'own version', 'own way', 'each class', 'సొంత', 'अपना']], [['duck', 'does not check', 'any object', 'ఏ object', 'कोई भी object'], ['area', 'own area', 'circle', 'square']]], c: [0, 1] },
  'py-m6-l4': { q: [[0, 2], [0, 1]], c: [['check', 'checks', 'validate', 'తనిఖీ', 'जाँच'], ['safe', 'safely', 'hidden', 'protected', 'సురక్షిత', 'सुरक्षित']] },
  'py-m7-l1': {
    q: [[0, ['random', 'module'], ['shuffle', 'choice', 'mixes', 'picks', 'కలుపు', 'ఎంచు', 'मिला', 'चुन']], [0, 2, ['directly', 'without math.', 'only sqrt', 'whole module', 'నేరుగా', 'सीधे']]],
    c: [1, ['file', 'code', 'functions', 'ready-made', 'library', 'ఫైల్', 'फ़ाइल']]
  },
  'py-m7-l2': { q: [[0, 2], [1, 2]], c: [1, 2] },
  'py-m7-l3': { q: [[0, 1, 2], [0, 2, ['error', 'typeerror', 'concatenate', 'every element', 'each number', 'లోపం', 'त्रुटि']]], c: [0, 2] },
  'py-m8-l1': {
    q: [[0, 1, 2], [2, ['reuse', 'use it later', 'store', 'caller', 'other function', 'combine', 'తిరిగి వాడ', 'నిల్వ', 'दोबारा', 'रख']]],
    c: [0, ['understand', 'read', 'problem', 'requirements', 'write down', 'అర్థం', 'समझ']]
  },
  'py-m8-l2': {
    q: [[0, 1], [['nothing', 'silent', 'continues', 'ఏమీ', 'కొనసాగ', 'कुछ नहीं', 'चलता'], ['assertionerror', 'error', 'stops', 'fails', 'ఆగ', 'रुक']]],
    c: [1, ['example', 'like', 'such as', 'for instance', 'ఉదాహరణ', 'उदाहरण']]
  }
};

const files = ['java', 'python'].flatMap(c => fs.readdirSync(path.join(DATA, c)).filter(f => /^m\d+\.json$/.test(f)).map(f => path.join(DATA, c, f)));
let changed = 0;
const seen = new Set();
for (const file of files) {
  const raw = fs.readFileSync(file, 'utf8');
  const mod = JSON.parse(raw);
  for (const l of mod.lessons) {
    const r = RUBRICS[l.id];
    if (!l.check) continue;
    if (!r) throw new Error(`${l.id}: no rubric`);
    seen.add(l.id);
    if (r.q.length !== l.check.questions.length) throw new Error(`${l.id}: ${l.check.questions.length} questions, ${r.q.length} rubrics`);
    const ok = (x) => (Number.isInteger(x) ? x >= 0 && x < l.check.keywords.length : Array.isArray(x) && x.length > 0);
    [...r.q, r.c].forEach((rub) => { if (rub.length < 2 && rub.length !== l.check.keywords.length) throw new Error(`${l.id}: a rubric needs two ideas`); if (!rub.every(ok)) throw new Error(`${l.id}: bad rubric ${JSON.stringify(rub)}`); });
    for (const [gi, words] of Object.entries(ADD_WORDS[l.id] || {})) for (const w of words) if (!l.check.keywords[gi].includes(w)) l.check.keywords[gi].push(w);
    l.check.questions.forEach((q, i) => { q.rubric = r.q[i]; });
    if (l.check.challenge) l.check.challenge.rubric = r.c;
  }
  const out = JSON.stringify(mod, null, 1) + '\n';
  if (out !== raw) { changed++; if (!process.argv.includes('--check')) fs.writeFileSync(file, out); }
}
const unknown = Object.keys(RUBRICS).filter(id => !seen.has(id));
if (unknown.length) throw new Error(`rubrics for unknown lessons: ${unknown.join(', ')}`);
if (process.argv.includes('--check')) { if (changed) { console.error(`${changed} course files differ from scripts/check-rubrics.js`); process.exit(1); } console.log('rubrics up to date'); }
else console.log(`rubrics written; ${changed} files changed`);
