// Hindi and Gujarati words for the Direct the line box (voiceDirect.ts): a note written in either language is turned into the English words the
// grammar already reads ("बहुत उदास" becomes "very sad", "ખૂબ ગુસ્સામાં" becomes "very angry"), so the same rules apply. The lists are written for this
// editor from everyday words, not checked by a native speaker; a word that is not here is reported as not understood and never guessed.
// Matching ignores the dot under a letter (nukta: ज़/ज, ड़/ड, फ़/फ) and the accents of the combining marks' order, because texts are typed both ways.
// Pure code with no imports.

/** A token as it is looked up: composed, without the nukta. */
export const foldWord = (token: string): string => String(token ?? '').normalize('NFD').replace(/़/g, '').normalize('NFC').toLowerCase();

const entries: Array<[string[], string]> = [
  // --- moods
  [['गुस्सा', 'गुस्से', 'गुस्सेमें', 'ग़ुस्सा', 'क्रोध', 'क्रोधित', 'नाराज', 'नाराज़', 'ગુસ્સો', 'ગુસ્સામાં', 'ગુસ્સે', 'ગુસ્સાથી', 'ક્રોધ'], 'angry'],
  [['गुस्सैल'], 'angry'],
  [['उदास', 'उदासी', 'दुखी', 'दुःखी', 'दुखभरी', 'ઉદાસ', 'ઉદાસી', 'દુઃખી', 'દુખી'], 'sad'],
  [['खुश', 'ख़ुश', 'खुशी', 'ख़ुशी', 'प्रसन्न', 'ખુશ', 'ખુશી', 'આનંદિત', 'આનંદથી'], 'happy'],
  [['उत्साहित', 'उत्साह', 'जोश', 'ઉત્સાહિત', 'ઉત્સાહ', 'જોશ'], 'excited'],
  [['डरा', 'डरे', 'डरी', 'डर', 'डरते', 'भयभीत', 'ડરેલું', 'ડરેલો', 'ડરેલી', 'ડર', 'ડરી', 'ભયભીત'], 'afraid'],
  [['चिंतित', 'चिंता', 'परेशान', 'फिक्र', 'ચિંતિત', 'ચિંતા', 'પરેશાન'], 'worried'],
  [['शांत', 'शांति', 'सुकून', 'શાંત', 'શાંતિથી'], 'calm'],
  [['कोमल', 'नरम', 'स्नेह', 'प्यार', 'प्रेम', 'कोमलता', 'કોમળ', 'નમ્ર', 'પ્રેમથી', 'સ્નેહથી'], 'tender'],
  [['थका', 'थके', 'थकी', 'थकान', 'थकावट', 'થાકેલું', 'થાકેલો', 'થાકેલી', 'થાક'], 'tired'],
  [['गंभीर', 'गम्भीर', 'ગંભીર'], 'serious'],
  [['फुसफुसाकर', 'फुसफुसा', 'फुसफुसाहट', 'कानाफूसी', 'કાનાફૂસી', 'ફૂસફૂસ'], 'whisper'],
  [['चिल्लाकर', 'चिल्ला', 'चीखकर', 'चीख', 'ज़ोर', 'जोर', 'ज़ोरसे', 'जोरसे', 'मोटेथी', 'બૂમ', 'મોટેથી', 'ચીસ'], 'shout'],
  // --- speed
  [['तेज', 'तेज़', 'तेजी', 'तेज़ी', 'जल्दी', 'फास्ट', 'ઝડપી', 'ઝડપથી', 'તેજ', 'ઝડપ'], 'fast'],
  [['धीरे', 'धीमा', 'धीमे', 'धीमी', 'आहिस्ता', 'आराम', 'ધીમે', 'ધીમેથી', 'ધીમું', 'ધીમો', 'ધીમી', 'આરામથી'], 'slow'],
  [['तेज़ी', 'तेजी'], 'fast'],
  // --- strength and direction
  [['बहुत', 'काफी', 'काफ़ी', 'अत्यधिक', 'बेहद', 'ખૂબ', 'ઘણું', 'ઘણા', 'અત્યંત'], 'very'],
  [['थोड़ा', 'थोड़ी', 'थोड़े', 'ज़रा', 'जरा', 'हल्का', 'हल्की', 'हल्के', 'थोडा', 'थोडी', 'થોડું', 'થોડુ', 'થોડો', 'જરા', 'હળવું'], 'slightly'],
  [['ज़्यादा', 'ज्यादा', 'अधिक', 'વધુ', 'વધારે', 'વધું'], 'more'],
  [['कम', 'ઓછું', 'ઓછો', 'ઓછી', 'ઓછા'], 'less'],
  [['सामान्य', 'साधारण', 'नॉर्मल', 'नार्मल', 'સામાન્ય', 'નોર્મલ'], 'neutral'],
  // --- Hindi written in Latin letters ("Hinglish"), as it is often typed
  [['gussa', 'gusse', 'gussey', 'naraz', 'krodh'], 'angry'],
  [['udaas', 'udas', 'udasi', 'dukhi', 'dukhi'], 'sad'],
  [['khush', 'khushi', 'prasann'], 'happy'],
  [['utsahit', 'josh'], 'excited'],
  [['darra', 'dara', 'darr', 'bhayabhit'], 'afraid'],
  [['chinta', 'chintit', 'pareshan', 'pareshaan'], 'worried'],
  [['shant', 'shaant', 'shanti'], 'calm'],
  [['komal', 'naram', 'pyaar', 'pyar', 'prem', 'sneh'], 'tender'],
  [['thaka', 'thake', 'thaki', 'thakaan'], 'tired'],
  [['gambhir', 'gambheer'], 'serious'],
  [['phusphusa', 'phusphusakar', 'kanafusi'], 'whisper'],
  [['chilla', 'chillakar', 'chikh'], 'shout'],
  [['tez', 'teji', 'jaldi', 'fast'], 'fast'],
  [['dheere', 'dhire', 'dheeme', 'dhime', 'dheema', 'aahista', 'aaram'], 'slow'],
  [['bahut', 'bohot', 'bahot', 'kaafi', 'behad', 'atyadhik'], 'very'],
  [['thoda', 'thodi', 'thode', 'zara', 'jara', 'halka', 'halki'], 'slightly'],
  [['zyada', 'jyada', 'jyaada', 'adhik'], 'more'],
  [['kam'], 'less'],
  [['saamanya', 'samanya', 'saadharan', 'sadharan'], 'neutral'],
];

/** Foreign word (folded) → the English word the grammar reads. */
export const FOREIGN_WORDS: ReadonlyMap<string, string> = new Map(entries.flatMap(([words, english]) => words.map((word) => [foldWord(word), english] as const)));

/** Little words of the two languages that say nothing about the delivery ("in", "with", "is", "say", "voice", "line"). */
export const FOREIGN_FILLER: ReadonlySet<string> = new Set([
  'में', 'से', 'को', 'का', 'की', 'के', 'है', 'हैं', 'हुआ', 'हुई', 'हुए', 'और', 'भी', 'बोलो', 'बोलें', 'बोलिए', 'करो', 'करें', 'कर', 'जैसे', 'जैसा', 'जैसी', 'लाइन', 'आवाज', 'आवाज़', 'अंदाज', 'अंदाज़', 'ढंग', 'लहजे', 'लहजा', 'इसे', 'इसको', 'यह', 'ये', 'बनाओ', 'बनाइए', 'रखो',
  'aur', 'mein', 'se', 'ko', 'ka', 'ki', 'ke', 'hai', 'hain', 'bolo', 'karo', 'jaise', 'jaisa', 'awaaz', 'awaz', 'lahje', 'andaaz', 'banao',
  'માં', 'થી', 'નો', 'ની', 'નું', 'ના', 'છે', 'અને', 'પણ', 'બોલો', 'કરો', 'જેમ', 'જેવું', 'જેવી', 'લાઇન', 'લાઈન', 'અવાજ', 'અવાજે', 'રીતે', 'ઢબ', 'આને', 'આ', 'બનાવો', 'રાખો',
].map(foldWord));
