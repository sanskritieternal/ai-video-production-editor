// Hearing voices before choosing one: the sample sentence a voice reads (in its own language, or the first line of the user's text)
// and the small helpers of the compare tray (up to four voices read the same line side by side). Pure logic for the Voice page.
import { parseDirectives } from './voiceScript.ts';
import { speakerPrefix } from './voiceSpeakers.ts';
import { LANGUAGES, dominantScript, findLanguage, voiceLanguageCode } from './voiceTranslate.ts';

/**
 * The same short sentence in every language the editor knows ("Hello! This is how I sound. I can narrate your story, your lesson or
 * your next video."). Written without the speaker's gender where the language has one, so a female and a male voice can read it.
 * Written for this editor and not yet read through by a native speaker of each language.
 */
export const SAMPLE_LINES: Record<string, string> = {
  en: 'Hello! This is how I sound. I can narrate your story, your lesson or your next video.',
  hi: 'नमस्ते! मेरी आवाज़ ऐसी सुनाई देती है। आपकी कहानी, आपका पाठ या आपका अगला वीडियो इसी आवाज़ में सुनाया जा सकता है।',
  gu: 'નમસ્તે! મારો અવાજ આવો સંભળાય છે. તમારી વાર્તા, તમારો પાઠ કે તમારો આગલો વિડિયો આ અવાજમાં સંભળાવી શકાય છે.',
  mr: 'नमस्कार! माझा आवाज असा ऐकू येतो. तुमची गोष्ट, तुमचा धडा किंवा तुमचा पुढचा व्हिडिओ या आवाजात ऐकवता येतो.',
  bn: 'নমস্কার! আমার কণ্ঠস্বর এরকম শোনায়। আপনার গল্প, আপনার পাঠ বা আপনার পরের ভিডিও এই কণ্ঠে শোনানো যায়।',
  ta: 'வணக்கம்! என் குரல் இப்படி ஒலிக்கும். உங்கள் கதை, உங்கள் பாடம் அல்லது உங்கள் அடுத்த வீடியோவை இந்தக் குரலில் கேட்கலாம்.',
  te: 'నమస్కారం! నా స్వరం ఇలా వినిపిస్తుంది. మీ కథ, మీ పాఠం లేదా మీ తదుపరి వీడియోను ఈ స్వరంలో వినిపించవచ్చు.',
  kn: 'ನಮಸ್ಕಾರ! ನನ್ನ ಧ್ವನಿ ಹೀಗೆ ಕೇಳಿಸುತ್ತದೆ. ನಿಮ್ಮ ಕಥೆ, ನಿಮ್ಮ ಪಾಠ ಅಥವಾ ನಿಮ್ಮ ಮುಂದಿನ ವೀಡಿಯೊವನ್ನು ಈ ಧ್ವನಿಯಲ್ಲಿ ಕೇಳಿಸಬಹುದು.',
  ml: 'നമസ്കാരം! എന്റെ ശബ്ദം ഇങ്ങനെയാണ്. നിങ്ങളുടെ കഥയോ പാഠമോ അടുത്ത വീഡിയോയോ ഈ ശബ്ദത്തിൽ കേൾപ്പിക്കാം.',
  pa: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੇਰੀ ਆਵਾਜ਼ ਇਸ ਤਰ੍ਹਾਂ ਸੁਣਾਈ ਦਿੰਦੀ ਹੈ। ਤੁਹਾਡੀ ਕਹਾਣੀ, ਤੁਹਾਡਾ ਪਾਠ ਜਾਂ ਤੁਹਾਡੀ ਅਗਲੀ ਵੀਡੀਓ ਇਸ ਆਵਾਜ਼ ਵਿੱਚ ਸੁਣਾਈ ਜਾ ਸਕਦੀ ਹੈ।',
  ur: 'السلام علیکم! میری آواز ایسی سنائی دیتی ہے۔ آپ کی کہانی، آپ کا سبق یا آپ کی اگلی ویڈیو اسی آواز میں سنائی جا سکتی ہے۔',
  de: 'Hallo! So klinge ich. Ich kann Ihre Geschichte, Ihre Lektion oder Ihr nächstes Video vorlesen.',
  fr: 'Bonjour ! Voici ma voix. Je peux raconter votre histoire, votre leçon ou votre prochaine vidéo.',
  es: '¡Hola! Así sueno yo. Puedo narrar tu historia, tu lección o tu próximo vídeo.',
  pt: 'Olá! É assim que eu soo. Posso narrar a sua história, a sua aula ou o seu próximo vídeo.',
  it: 'Ciao! Ecco come suono. Posso raccontare la tua storia, la tua lezione o il tuo prossimo video.',
  nl: 'Hallo! Zo klink ik. Ik kan jouw verhaal, jouw les of jouw volgende video voorlezen.',
  tr: 'Merhaba! Sesim böyle çıkıyor. Hikâyenizi, dersinizi veya bir sonraki videonuzu seslendirebilirim.',
  id: 'Halo! Beginilah suara saya. Saya bisa membacakan cerita, pelajaran, atau video Anda berikutnya.',
  ru: 'Здравствуйте! Вот так звучит мой голос. Я могу озвучить вашу историю, урок или следующее видео.',
  ar: 'مرحباً! هذا صوتي. يمكنني قراءة قصتك أو درسك أو مقطع الفيديو التالي.',
  ja: 'こんにちは！これが私の声です。あなたの物語や授業、次の動画をナレーションできます。',
  zh: '你好！这就是我的声音。我可以为你的故事、课程或下一个视频配音。',
  ko: '안녕하세요! 제 목소리는 이렇습니다. 여러분의 이야기, 강의 또는 다음 영상을 나레이션할 수 있습니다.',
};

/** The language ("hi") a voice sample should be in, or "en". Edge and Azure voices carry theirs in the name, a Windows voice in its locale. */
export const sampleLanguage = (input: { voice?: string; locale?: string; text?: string }): string => {
  const voice = String(input.voice || '');
  // A multilingual voice reads any language: it follows the text, like the voices of the other engines.
  if (!/Multilingual/i.test(voice)) {
    const own = voiceLanguageCode(voice) || String(input.locale || '').toLowerCase().split(/[-_]/)[0];
    if (findLanguage(own)) return own;
  }
  const script = dominantScript(String(input.text || ''))?.script;
  const byScript = script ? LANGUAGES.find((language) => language.scripts.includes(script)) : undefined;
  return byScript?.code || 'en';
};

const MAX_LINE = 140;

/** The first line of the user's text that has words, as it is spoken (no speaker name, no directives), cut at a sentence end when long. */
export const firstSpokenLine = (text: string, max = MAX_LINE): string => {
  for (const raw of String(text || '').split(/\r\n?|\n/)) {
    const prefix = speakerPrefix(raw);
    const spoken = parseDirectives(prefix ? prefix.rest : raw).spoken.replace(/\s+/g, ' ').trim();
    if (!/[\p{L}\p{N}]/u.test(spoken)) continue;
    if (spoken.length <= max) return spoken;
    const cut = spoken.slice(0, max);
    const sentence = Math.max(...['.', '!', '?', '।', '॥', '。'].map((mark) => cut.lastIndexOf(mark)));
    // A cut very early ("Mr.") is not a sentence worth hearing: cut at a space instead.
    if (sentence >= 12) return cut.slice(0, sentence + 1);
    const space = cut.lastIndexOf(' ');
    return (space >= 20 ? cut.slice(0, space) : cut).trim();
  }
  return '';
};

export type SampleMode = 'standard' | 'mine';
export const SAMPLE_MODE_LABELS: Record<SampleMode, string> = { standard: 'A standard sentence in the voice\'s language', mine: 'The first line of my text' };

/** What a voice reads as its sample: the standard sentence in its language, or the first line of the user's text when asked and there is one. */
export const sampleTextFor = (input: { voice?: string; locale?: string; text?: string; mode?: SampleMode }): string => {
  if (input.mode === 'mine') {
    const mine = firstSpokenLine(input.text || '');
    if (mine) return mine;
  }
  return SAMPLE_LINES[sampleLanguage(input)] || SAMPLE_LINES.en;
};

// --- The compare tray ---------------------------------------------------------------------------------------------

export const MAX_COMPARE = 4;

/** The voices in the tray after adding or removing `voice`; adding to a full tray changes nothing (`full` says so). */
export const toggleCompare = (list: string[], voice: string, max = MAX_COMPARE): { list: string[]; full: boolean } => {
  if (list.includes(voice)) return { list: list.filter((entry) => entry !== voice), full: false };
  if (list.length >= max) return { list, full: true };
  return { list: [...list, voice], full: false };
};

/** The same recording is not made twice: engine, voice, speed, pitch, volume, the ElevenLabs model and the words make the key. */
export const hearKey = (settings: { engine: string; voice: string; rate?: number; pitch?: number; volume?: number; model?: string }, text: string): string =>
  [settings.engine, settings.voice, settings.rate ?? 0, settings.pitch ?? 0, settings.volume ?? 0, settings.engine === 'elevenlabs' ? settings.model || '' : '', text].join('\u0001');
