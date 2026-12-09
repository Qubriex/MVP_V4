// core/runner/errorHelp.js — a short explanation of a common error, in the
// learner's language (QBX-037). The error's own name stays in English, as
// the learner will see it everywhere else.
const HELP = {
  // QBX-041: the learner's code compiles, but the grader cannot call a method the task names.
  'grader:': { en: 'Your code compiles, but the method the task asks for was not found with the same name and parameter types. Keep the method header from the task (name, parameters and return type).', te: 'మీ code compile అయింది, కానీ task అడిగిన method అదే పేరు, అవే parameter types తో దొరకలేదు. Task లో ఉన్న method header (పేరు, parameters, return type) మార్చకండి.', hi: 'आपका code compile हो गया, पर task वाला method उसी नाम और parameter types के साथ नहीं मिला। Task का method header (नाम, parameters, return type) वैसा ही रखिए।' },
  SyntaxError: { en: 'Python could not read a line: look for a missing colon (:), bracket or quote.', te: 'ఒక లైన్‌ని Python చదవలేకపోయింది: colon (:), bracket లేదా quote మిస్ అయిందేమో చూడండి.', hi: 'Python एक लाइन नहीं पढ़ पाया: कोई colon (:), bracket या quote छूटा तो नहीं, देखिए।' },
  IndentationError: { en: 'The spaces at the start of a line are wrong: lines inside if, for, while or def need the same indent (4 spaces).', te: 'లైన్ మొదట్లో spaces తప్పుగా ఉన్నాయి: if, for, while, def లోపలి లైన్లకు ఒకే indent (4 spaces) కావాలి.', hi: 'लाइन की शुरुआत के spaces गलत हैं: if, for, while या def के अंदर की लाइनों में एक जैसा indent (4 spaces) चाहिए।' },
  NameError: { en: 'A name is used before it has a value: check the spelling, and that you created it first.', te: 'విలువ ఇవ్వకముందే ఒక పేరు వాడారు: spelling చూడండి, ముందుగా దాన్ని సృష్టించారో లేదో చూడండి.', hi: 'किसी नाम को मान देने से पहले इस्तेमाल किया गया: spelling देखिए, और पहले उसे बनाया या नहीं।' },
  TypeError: { en: 'Two kinds of values were mixed, such as text and a number: convert with int() or str() first.', te: 'రెండు రకాల విలువలు కలిపారు, ఉదాహరణకు text, number: ముందుగా int() లేదా str() తో మార్చండి.', hi: 'दो तरह के मान मिला दिए, जैसे text और number: पहले int() या str() से बदलिए।' },
  ValueError: { en: 'A value has the right type but a wrong form, such as int("abc").', te: 'విలువ రకం సరైనదే కానీ రూపం తప్పు, ఉదాహరణకు int("abc").', hi: 'मान का प्रकार सही है पर रूप गलत, जैसे int("abc")।' },
  ZeroDivisionError: { en: 'The program divided by zero: check the number before dividing.', te: 'Program సున్నాతో భాగించింది: భాగించే ముందు ఆ సంఖ్యను చూడండి.', hi: 'Program ने शून्य से भाग दिया: भाग देने से पहले वह संख्या जाँचिए।' },
  IndexError: { en: 'A position past the end of a list was used: the last item is at len(list) - 1.', te: 'జాబితా చివర దాటిన స్థానం వాడారు: చివరి అంశం len(list) - 1 వద్ద ఉంటుంది.', hi: 'सूची के आख़िर के बाद की जगह इस्तेमाल हुई: आख़िरी आइटम len(list) - 1 पर है।' },
  KeyError: { en: 'That key is not in the dictionary: check the spelling, or use .get().', te: 'ఆ key dictionary లో లేదు: spelling చూడండి, లేదా .get() వాడండి.', hi: 'वह key dictionary में नहीं है: spelling देखिए, या .get() इस्तेमाल कीजिए।' },
  AttributeError: { en: 'That value does not have this method or field: check the name and the value\'s type.', te: 'ఆ విలువకు ఈ method లేదా field లేదు: పేరు, విలువ రకం చూడండి.', hi: 'उस मान में यह method या field नहीं है: नाम और मान का प्रकार देखिए।' },
  'cannot find symbol': { en: 'Java does not know this name: check the spelling, and that it is declared before use.', te: 'ఈ పేరు Java కి తెలియదు: spelling చూడండి, వాడకముందే declare చేశారో చూడండి.', hi: 'Java यह नाम नहीं जानता: spelling देखिए, और इस्तेमाल से पहले declare किया या नहीं।' },
  'incompatible types': { en: 'The value\'s type does not match the variable\'s type: for example a String into an int.', te: 'విలువ రకం variable రకానికి సరిపోలడం లేదు: ఉదాహరణకు String ని int లో పెట్టడం.', hi: 'मान का प्रकार variable के प्रकार से मेल नहीं खाता: जैसे String को int में रखना।' },
  "';' expected": { en: 'Java needs a semicolon (;) at the end of this statement.', te: 'ఈ statement చివర Java కి semicolon (;) కావాలి.', hi: 'इस statement के आख़िर में Java को semicolon (;) चाहिए।' },
  'missing return statement': { en: 'This method must return a value on every path.', te: 'ఈ method ప్రతి దారిలోనూ ఒక విలువ return చేయాలి.', hi: 'इस method को हर रास्ते पर एक मान return करना होगा।' },
  timeout: { en: 'The program took too long: a loop may never end. Check that the loop condition becomes false.', te: 'Program చాలా సమయం తీసుకుంది: ఒక loop ఎప్పటికీ ఆగకపోవచ్చు. Loop condition false అవుతుందో చూడండి.', hi: 'Program ने बहुत समय लिया: कोई loop शायद कभी नहीं रुकता। देखिए कि loop की condition false होती है।' }
};

/** @returns {string|null} a short explanation in the main language ('en' | 'te' | 'hi'). */
export function errorHelp(error, main = 'en') {
  const text = String(error || '');
  if (!text) return null;
  const key = Object.keys(HELP).find(k => text.includes(k));
  return key ? (HELP[key][main] || HELP[key].en) : null;
}
