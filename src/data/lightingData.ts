import lightGolden from '../assets/visuals/light-golden.png';
import lightStudio from '../assets/visuals/light-studio.png';
import lightNeon from '../assets/visuals/light-neon.png';
import lightDramatic from '../assets/visuals/light-dramatic.png';
import lightNatural from '../assets/visuals/light-natural.png';
// New User Assets
import lightStudioSoftbox from '../assets/visuals/lighting-studio-softbox.jpg';
import lightGoldenHourUser from '../assets/visuals/lighting-golden-hour.png';
import lightCinematicWarm from '../assets/visuals/lighting-cinematic-warm.png';
import lightLowKeyBW from '../assets/visuals/lighting-low-key-bw.png';
import lightNaturalWindow from '../assets/visuals/lighting-natural-window.jpg';
import lightNeonUser from '../assets/visuals/lighting-neon-cyan-red.png';
import lightFantasyGold from '../assets/visuals/lighting-fantasy-gold.png';
import lightBioluminescent from '../assets/visuals/light-bioluminescent.jpg';
import lightBlueHour from '../assets/visuals/light-blue-hour.png';
import lightJellyfish from '../assets/visuals/light-jellyfish.jpg';
import lightCandlelight from '../assets/visuals/light-candlelight.jpg';
import lightRim from '../assets/visuals/light-rim.png';
// Batch 2 Lighting Assets
import lightSilhouette from '../assets/visuals/light-silhouette.png';
import lightRembrandt from '../assets/visuals/light-rembrandt.jpg';
import lightVolumetric from '../assets/visuals/light-volumetric.png';
import lightHard from '../assets/visuals/light-hard.png';
import lightChiaroscuro from '../assets/visuals/light-chiaroscuro.png';
import lightSplit from '../assets/visuals/light-split.png';
import lightPractical from '../assets/visuals/light-practical.png';
import lightButterfly from '../assets/visuals/light-butterfly.png';
// More lights (APP-117)
import lightSoftMist from '../assets/visuals/light-soft-mist.jpg';
import lightEvenDaylight from '../assets/visuals/light-even-daylight.jpg';
import lightOvercast from '../assets/visuals/light-overcast.jpg';
import lightSunrise from '../assets/visuals/light-sunrise.jpg';
import lightSunset from '../assets/visuals/light-sunset.jpg';
import lightMoonlight from '../assets/visuals/light-moonlight.jpg';
import lightTungsten from '../assets/visuals/light-tungsten.jpg';
import lightFluorescent from '../assets/visuals/light-fluorescent.jpg';
import lightSpotlight from '../assets/visuals/light-spotlight.jpg';
import lightHighKey from '../assets/visuals/light-high-key.jpg';
import lightFirelight from '../assets/visuals/light-firelight.jpg';
import lightColorGel from '../assets/visuals/light-color-gel.jpg';
import lightLoop from '../assets/visuals/light-loop.jpg';
import lightTop from '../assets/visuals/light-top.jpg';
import lightUnderlight from '../assets/visuals/light-underlight.jpg';
import lightBounce from '../assets/visuals/light-bounce.jpg';
import lightDiffused from '../assets/visuals/light-diffused.jpg';
import lightDirectFlash from '../assets/visuals/light-direct-flash.jpg';
import lightStrobe from '../assets/visuals/light-strobe.jpg';
import lightLaser from '../assets/visuals/light-laser.jpg';
import { LIGHTING_PROMPTS } from './promptPhrases';


export interface LightingPreset {
    id: string;
    label: string;
    prompt: string;
    image: string;
    /** The picker section this light sits in. */
    group?: string;
    /** A warning shown on the tile, for lights that may not come out well. */
    note?: string;
}

export const LIGHTING_PRESETS: LightingPreset[] = [
    {
        id: 'golden',
        label: 'Golden Hour',
        group: 'Natural and environmental',
        prompt: LIGHTING_PROMPTS["golden"],
        image: lightGoldenHourUser, // REPLACED
    },
    {
        id: 'studio',
        label: 'Studio',
        group: 'Artificial and studio',
        prompt: LIGHTING_PROMPTS["studio"],
        image: lightStudioSoftbox, // REPLACED
    },
    {
        id: 'cinematic',
        label: 'Cinematic Warm',
        group: 'Artificial and studio',
        prompt: LIGHTING_PROMPTS["cinematic"],
        image: lightCinematicWarm, // NEW
    },
    {
        id: 'neon',
        label: 'Neon / Cyberpunk',
        group: 'Artificial and studio',
        prompt: LIGHTING_PROMPTS["neon"],
        image: lightNeonUser, // REPLACED
    },
    {
        id: 'dramatic',
        label: 'Dramatic / Low Key',
        group: 'Artificial and studio',
        prompt: LIGHTING_PROMPTS["dramatic"],
        image: lightLowKeyBW, // REPLACED (Merged Dramatic/LowKey)
    },
    {
        id: 'fantasy',
        label: 'Fantasy / Ethereal',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["fantasy"],
        image: lightFantasyGold, // NEW
    },
    {
        id: 'natural',
        label: 'Natural / Window',
        group: 'Natural and environmental',
        prompt: LIGHTING_PROMPTS["natural"],
        image: lightNaturalWindow, // REPLACED
    },
    {
        id: 'rembrandt',
        label: 'Rembrandt',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["rembrandt"],
        image: lightRembrandt,
    },
    {
        id: 'split',
        label: 'Split Lighting',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["split"],
        image: lightSplit,
    },
    {
        id: 'butterfly',
        label: 'Butterfly',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["butterfly"],
        image: lightButterfly,
    },
    {
        id: 'rim',
        label: 'Rim Lighting',
        group: 'Artificial and studio',
        prompt: LIGHTING_PROMPTS["rim"],
        image: lightRim,
    },
    {
        id: 'silhouette',
        label: 'Silhouette',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["silhouette"],
        image: lightSilhouette,
    },
    {
        id: 'practical',
        label: 'Practical',
        group: 'Artificial and studio',
        prompt: LIGHTING_PROMPTS["practical"],
        image: lightPractical,
    },
    {
        id: 'volumetric',
        label: 'Volumetric',
        group: 'Artificial and studio',
        prompt: LIGHTING_PROMPTS["volumetric"],
        image: lightVolumetric,
    },
    {
        id: 'biolum',
        label: 'Bioluminescence',
        group: 'Natural and environmental',
        prompt: LIGHTING_PROMPTS["biolum"],
        image: lightBioluminescent,
    },
    {
        id: 'candle',
        label: 'Candlelight',
        group: 'Natural and environmental',
        prompt: LIGHTING_PROMPTS["candle"],
        image: lightCandlelight,
    },
    {
        id: 'hard',
        label: 'Hard Light',
        group: 'Natural and environmental',
        prompt: LIGHTING_PROMPTS["hard"],
        image: lightHard,
    },
    {
        id: 'blue_hour',
        label: 'Blue Hour',
        group: 'Natural and environmental',
        prompt: LIGHTING_PROMPTS["blue_hour"],
        image: lightBlueHour,
    },
    {
        id: 'chiaroscuro',
        label: 'Chiaroscuro',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["chiaroscuro"],
        image: lightChiaroscuro,
    },
    {
        id: 'soft_mist',
        label: 'Soft Mist',
        group: 'Natural and environmental',
        prompt: LIGHTING_PROMPTS["soft_mist"],
        image: lightSoftMist,
    },
    {
        id: 'even_daylight',
        label: 'Even Daylight',
        group: 'Natural and environmental',
        prompt: LIGHTING_PROMPTS["even_daylight"],
        image: lightEvenDaylight,
    },
    {
        id: 'overcast',
        label: 'Overcast Light',
        group: 'Natural and environmental',
        prompt: LIGHTING_PROMPTS["overcast"],
        image: lightOvercast,
    },
    {
        id: 'sunrise',
        label: 'Sunrise / Dawn',
        group: 'Natural and environmental',
        prompt: LIGHTING_PROMPTS["sunrise"],
        image: lightSunrise,
    },
    {
        id: 'sunset',
        label: 'Sunset / Dusk',
        group: 'Natural and environmental',
        prompt: LIGHTING_PROMPTS["sunset"],
        image: lightSunset,
    },
    {
        id: 'moonlight',
        label: 'Moonlight',
        group: 'Natural and environmental',
        prompt: LIGHTING_PROMPTS["moonlight"],
        image: lightMoonlight,
    },
    {
        id: 'tungsten',
        label: 'Tungsten Light',
        group: 'Artificial and studio',
        prompt: LIGHTING_PROMPTS["tungsten"],
        image: lightTungsten,
    },
    {
        id: 'fluorescent',
        label: 'Fluorescent Light',
        group: 'Artificial and studio',
        prompt: LIGHTING_PROMPTS["fluorescent"],
        image: lightFluorescent,
    },
    {
        id: 'spotlight',
        label: 'Spotlight',
        group: 'Artificial and studio',
        prompt: LIGHTING_PROMPTS["spotlight"],
        image: lightSpotlight,
    },
    {
        id: 'high_key',
        label: 'High-Key Lighting',
        group: 'Artificial and studio',
        prompt: LIGHTING_PROMPTS["high_key"],
        image: lightHighKey,
    },
    {
        id: 'firelight',
        label: 'Firelight',
        group: 'Artificial and studio',
        prompt: LIGHTING_PROMPTS["firelight"],
        image: lightFirelight,
    },
    {
        id: 'color_gel',
        label: 'Colored Gel Lighting',
        group: 'Artificial and studio',
        prompt: LIGHTING_PROMPTS["color_gel"],
        image: lightColorGel,
    },
    {
        id: 'loop',
        label: 'Loop Lighting',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["loop"],
        image: lightLoop,
    },
    {
        id: 'top',
        label: 'Top Lighting',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["top"],
        image: lightTop,
    },
    {
        id: 'underlight',
        label: 'Underlighting',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["underlight"],
        image: lightUnderlight,
    },
    {
        id: 'bounce',
        label: 'Bounce Lighting',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["bounce"],
        image: lightBounce,
    },
    {
        id: 'diffused',
        label: 'Diffused Light',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["diffused"],
        image: lightDiffused,
    },
    {
        id: 'direct_flash',
        label: 'Direct Flash',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["direct_flash"],
        image: lightDirectFlash,
        note: 'May not work well: a flash look is hard to get from a prompt.',
    },
    {
        id: 'strobe',
        label: 'Strobe Lighting',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["strobe"],
        image: lightStrobe,
        note: 'May not work well: pulsed light shows poorly in a still or short clip.',
    },
    {
        id: 'laser',
        label: 'Laser Lighting',
        group: 'Advanced cinematic and portrait',
        prompt: LIGHTING_PROMPTS["laser"],
        image: lightLaser,
        note: 'May not work well: thin beams are often drawn thick or wrong.',
    }
];
