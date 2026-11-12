/** Fictional product copy for exercising the UGC workflow, not verified product claims. */
export const UGC_DEMO_LINES = [
  "Too many community updates scattered across chats? Meet Sanstan, a demo app designed to bring everything together.",
  "Start with one simple dashboard, where announcements, upcoming activities, and the groups you follow are easy to find.",
  "Discover community groups around your interests, then join the conversations and activities that matter most to you.",
  "Planning your week? Browse upcoming events, open the details, and keep the important dates on your radar.",
  "See something you want to attend? Save the event, check its location, and follow updates before heading out.",
  "Organizers can share clear announcements, helping members find useful information without scrolling through long, crowded chat threads.",
  "Want to get involved? Explore volunteer opportunities, understand what is needed, and choose where you can contribute.",
  "A shared resource section keeps helpful guides and community information together, ready whenever you need a quick reference.",
  "Your profile helps you manage your interests and participation, so the experience feels relevant to your everyday life.",
  "Choose the updates you want to follow, and keep your attention on the communities and activities you value.",
  "For community teams, organized information means less repeated explaining and more time spent helping people connect and participate.",
  "Imagine checking an announcement, finding an event, and discovering a volunteer opportunity, all in one easy, connected journey.",
  "The idea is simple: spend less time hunting for information, and more time showing up for your community.",
  "These are illustrative demo features, created to explore the experience. Actual availability depends on the finished Sanstan application.",
  "Ready to bring your community closer? Explore the Sanstan concept, share your feedback, and help shape what comes next.",
] as const;

export const UGC_PRESENTER_PROMPT = 'Vertical 9:16 photorealistic UGC advertising reference. One fictional adult Indian woman, age 28, warm medium-brown skin, oval face, dark brown eyes, straight shoulder-length black hair tucked behind one ear, small silver stud earrings, plain teal casual blouse. Friendly confident expression, waist-up composition, hands naturally relaxed. Bright cozy neutral home studio, soft window daylight, cream wall and small green plant, eye-level smartphone camera on tripod. Natural skin texture, modest everyday clothing. No text, logos, watermarks, other people, or phone covering face. Consistent identity reference for a product explainer, not a celebrity or real person.';

export function ugcScenePrompt(index: number): string {
  const line = UGC_DEMO_LINES[index];
  if (!line) throw new Error('Unknown UGC scene.');
  return `Scene ${String(index + 1).padStart(2, '0')} of a fictional Sanstan community-app demo advertisement. Exactly 8 seconds, vertical 9:16, 1080p. Use the woman in the reference as the only presenter; preserve her face, teal blouse, hair, jewelry and softly lit home studio. Eye-level stable smartphone UGC camera, natural small hand gesture, direct eye contact, friendly conversational delivery. She speaks the following exact English sentence once, beginning immediately and finishing before the clip ends: "${line}". Clear synchronized female English speech with a consistent warm Indian-English voice, natural pace. No narrator, other speakers, music, subtitles, generated text, logos, cuts, extra dialogue, exaggerated reactions or camera movement. This is an illustrative concept ad, not a personal-use testimonial. Hold a relaxed expression after the sentence.`;
}
