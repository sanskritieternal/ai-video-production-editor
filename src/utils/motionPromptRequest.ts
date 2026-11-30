/**
 * The request text for the motion-prompt writer (geminiService.generateMotionPromptForShot),
 * kept here as a pure function so a test can check it. Includes the camera rules block.
 */
import { CAMERA_RULES_BLOCK } from '../data/cameraRules.ts';

export const buildMotionPromptRequest = (
  script: string,
  shotNumber: number,
  shotDescription: string,
  stylePrompt?: string,
  aspectRatioGuidance?: string,
): string => {
  const resolvedStyle = stylePrompt?.trim();
  const styleLine = resolvedStyle ? `**Visual Style:** ${resolvedStyle}` : '**Visual Style:** Cinematic, photorealistic';
  const aspectRatioBlock = aspectRatioGuidance?.trim()
    ? `**Aspect Ratio / Framing Strategy:** ${aspectRatioGuidance}`
    : '';
  return `I have an image for a shot in a trailer. I need a detailed image-to-video prompt for a model like Veo. The prompt should describe the motion and action while preserving the visual style.

        ${styleLine}
        ${aspectRatioBlock}

        **Shot Description from Script:** "${shotDescription}" (This is Shot ${shotNumber})

        **Full Script Context:**
        ---
        ${script}
        ---

        Respect any aspect-ratio-specific framing and movement constraints above.

        ${CAMERA_RULES_BLOCK}

        Generate only the motion prompt.`;
};
