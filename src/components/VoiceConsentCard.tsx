// "Whose voice is in the samples?" Asked before a voice is copied. Nothing is chosen at first, and the last answer
// ("they have not agreed, or I am not sure") stops it. The rules live in services/characterVoice.ts (checkConsent).
import React from 'react';
import { CONSENT_ANSWERS, type ConsentAnswer } from '../services/characterVoice';

type Props = {
  answer: ConsentAnswer | '';
  person: string;
  onAnswer: (answer: ConsentAnswer) => void;
  onPerson: (person: string) => void;
};

const VoiceConsentCard: React.FC<Props> = ({ answer, person, onAnswer, onPerson }) => (
  <fieldset className="flex flex-col gap-1 rounded-lg border border-fg/10 p-2 text-xs" data-testid="voice-consent">
    <legend className="px-1 text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Whose voice is in the samples?</legend>
    {CONSENT_ANSWERS.map((option) => (
      <label key={option.id} className={`flex cursor-pointer items-start gap-2 rounded-md px-1 py-1 ${answer === option.id ? (option.id === 'not-agreed' ? 'bg-danger/10' : 'bg-accent/10') : 'hover:bg-fg/5'}`}>
        <input type="radio" name="voice-consent" className="mt-0.5" checked={answer === option.id} onChange={() => onAnswer(option.id)} aria-label={option.label} />
        <span>
          <strong className="font-medium">{option.label}</strong>
          <span className="block text-[11px] text-fg-muted">{option.detail}</span>
        </span>
      </label>
    ))}
    {answer === 'agreed' && (
      <input className="app-input app-input--compact text-xs" placeholder="Name of the person who agreed" value={person} onChange={(event) => onPerson(event.target.value)} aria-label="Name of the person who agreed" autoComplete="off" />
    )}
    {answer === 'not-agreed' && (
      <p className="text-[11px] text-danger" role="alert">A voice is only copied with the agreement of the person it belongs to. Ask them first, or use a different voice.</p>
    )}
  </fieldset>
);

export default VoiceConsentCard;
