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
        prompt: 'golden hour lighting, warm sunlight, sunset glow, lens flare, soft backlight, atmospheric',
        image: lightGoldenHourUser, // REPLACED
    },
    {
        id: 'studio',
        label: 'Studio',
        group: 'Artificial and studio',
        prompt: 'studio lighting, three-point lighting, professional photo shoot, softbox illumination, clean look',
        image: lightStudioSoftbox, // REPLACED
    },
    {
        id: 'cinematic',
        label: 'Cinematic Warm',
        group: 'Artificial and studio',
        prompt: 'cinematic lighting, warm tones, moody atmosphere, rich colors, filmic look, tungsten lighting',
        image: lightCinematicWarm, // NEW
    },
    {
        id: 'neon',
        label: 'Neon / Cyberpunk',
        group: 'Artificial and studio',
        prompt: 'neon lighting, cyberpunk atmosphere, vibrant pink and blue lights, high contrast, nightlife vibe',
        image: lightNeonUser, // REPLACED
    },
    {
        id: 'dramatic',
        label: 'Dramatic / Low Key',
        group: 'Artificial and studio',
        prompt: 'dramatic lighting, low key, high contrast, chiaroscuro, strong shadows, mystery, noir style',
        image: lightLowKeyBW, // REPLACED (Merged Dramatic/LowKey)
    },
    {
        id: 'fantasy',
        label: 'Fantasy / Ethereal',
        group: 'Advanced cinematic and portrait',
        prompt: 'fantasy lighting, ethereal glow, magical atmosphere, soft gold highlights, dreamy, bioluminescent',
        image: lightFantasyGold, // NEW
    },
    {
        id: 'natural',
        label: 'Natural / Window',
        group: 'Natural and environmental',
        prompt: 'natural lighting, soft daylight, window light, diffuse shadows, realistic, balanced exposure',
        image: lightNaturalWindow, // REPLACED
    },
    {
        id: 'rembrandt',
        label: 'Rembrandt',
        group: 'Advanced cinematic and portrait',
        prompt: 'rembrandt lighting, classic portrait, triangle of light on cheek, moody, dramatic shadows',
        image: lightRembrandt,
    },
    {
        id: 'split',
        label: 'Split Lighting',
        group: 'Advanced cinematic and portrait',
        prompt: 'split lighting, heavy contrast, face half in shadow, mystery, dual personality',
        image: lightSplit,
    },
    {
        id: 'butterfly',
        label: 'Butterfly',
        group: 'Advanced cinematic and portrait',
        prompt: 'butterfly lighting, glamour shot, shadow under nose, beauty lighting, flattering',
        image: lightButterfly,
    },
    {
        id: 'rim',
        label: 'Rim Lighting',
        group: 'Artificial and studio',
        prompt: 'rim lighting, backlight, halo effect, separation from background, cinematic silhouette',
        image: lightRim,
    },
    {
        id: 'silhouette',
        label: 'Silhouette',
        group: 'Advanced cinematic and portrait',
        prompt: 'silhouette lighting, subject dark against bright background, mystery, form focus',
        image: lightSilhouette,
    },
    {
        id: 'practical',
        label: 'Practical',
        group: 'Artificial and studio',
        prompt: 'practical lighting, visible light sources, lamps, neons, realistic atmosphere',
        image: lightPractical,
    },
    {
        id: 'volumetric',
        label: 'Volumetric',
        group: 'Artificial and studio',
        prompt: 'volumetric lighting, god rays, atmospheric fog, dusty air, cinematic depth',
        image: lightVolumetric,
    },
    {
        id: 'biolum',
        label: 'Bioluminescence',
        group: 'Natural and environmental',
        prompt: 'bioluminescent lighting, glowing organic shapes, blue and green glow, alien atmosphere',
        image: lightBioluminescent,
    },
    {
        id: 'candle',
        label: 'Candlelight',
        group: 'Natural and environmental',
        prompt: 'candlelight, warm flickering light, intimate atmosphere, soft shadows, historical',
        image: lightCandlelight,
    },
    {
        id: 'hard',
        label: 'Hard Light',
        group: 'Natural and environmental',
        prompt: 'hard lighting, crisp shadows, high contrast, harsh sun, noon daylight',
        image: lightHard,
    },
    {
        id: 'blue_hour',
        label: 'Blue Hour',
        group: 'Natural and environmental',
        prompt: 'blue hour lighting, twilight, cold tones, moody exterior, before sunrise',
        image: lightBlueHour,
    },
    {
        id: 'chiaroscuro',
        label: 'Chiaroscuro',
        group: 'Advanced cinematic and portrait',
        prompt: 'chiaroscuro lighting, strong contrast between light and dark, renaissance style, drama',
        image: lightChiaroscuro,
    },
    {
        id: 'soft_mist',
        label: 'Soft Mist',
        group: 'Natural and environmental',
        prompt: 'soft mist lighting, diffused light through fog, dreamy low-contrast atmosphere, pale haze',
        image: lightSoftMist,
    },
    {
        id: 'even_daylight',
        label: 'Even Daylight',
        group: 'Natural and environmental',
        prompt: 'even daylight, balanced natural brightness, minimal contrast, clean neutral colours',
        image: lightEvenDaylight,
    },
    {
        id: 'overcast',
        label: 'Overcast Light',
        group: 'Natural and environmental',
        prompt: 'overcast light, soft evenly spread daylight under cloudy skies, minimal shadows, muted colours',
        image: lightOvercast,
    },
    {
        id: 'sunrise',
        label: 'Sunrise / Dawn',
        group: 'Natural and environmental',
        prompt: 'sunrise lighting, soft warm early-morning light, gentle pastel tones, low sun',
        image: lightSunrise,
    },
    {
        id: 'sunset',
        label: 'Sunset / Dusk',
        group: 'Natural and environmental',
        prompt: 'sunset lighting, warm orange, pink and purple light, fading evening sky, long soft shadows',
        image: lightSunset,
    },
    {
        id: 'moonlight',
        label: 'Moonlight',
        group: 'Natural and environmental',
        prompt: 'moonlight, cool dim blue-silver illumination, night atmosphere, soft shadows',
        image: lightMoonlight,
    },
    {
        id: 'tungsten',
        label: 'Tungsten Light',
        group: 'Artificial and studio',
        prompt: 'tungsten lighting, warm yellow-orange indoor lamp light, cosy domestic feel',
        image: lightTungsten,
    },
    {
        id: 'fluorescent',
        label: 'Fluorescent Light',
        group: 'Artificial and studio',
        prompt: 'fluorescent lighting, cool green-tinted overhead tubes, flat office-like look',
        image: lightFluorescent,
    },
    {
        id: 'spotlight',
        label: 'Spotlight',
        group: 'Artificial and studio',
        prompt: 'spotlight, concentrated directional beam on the subject, dark surroundings, theatrical',
        image: lightSpotlight,
    },
    {
        id: 'high_key',
        label: 'High-Key Lighting',
        group: 'Artificial and studio',
        prompt: 'high-key lighting, bright even illumination, minimal shadows, low contrast, clean and airy',
        image: lightHighKey,
    },
    {
        id: 'firelight',
        label: 'Firelight',
        group: 'Artificial and studio',
        prompt: 'firelight, warm orange-red glow, natural flicker, shifting intensity, dancing shadows',
        image: lightFirelight,
    },
    {
        id: 'color_gel',
        label: 'Colored Gel Lighting',
        group: 'Artificial and studio',
        prompt: 'coloured gel lighting, saturated red and blue light from filtered sources, stylised colour contrast',
        image: lightColorGel,
    },
    {
        id: 'loop',
        label: 'Loop Lighting',
        group: 'Advanced cinematic and portrait',
        prompt: 'loop lighting, angled key light, small nose shadow looping onto the cheek, classic portrait',
        image: lightLoop,
    },
    {
        id: 'top',
        label: 'Top Lighting',
        group: 'Advanced cinematic and portrait',
        prompt: 'top lighting, light from directly above, overhead shadows, deep eye sockets, dramatic',
        image: lightTop,
    },
    {
        id: 'underlight',
        label: 'Underlighting',
        group: 'Advanced cinematic and portrait',
        prompt: 'underlighting, light from below the subject, unnatural upward shadows, eerie or dramatic effect',
        image: lightUnderlight,
    },
    {
        id: 'bounce',
        label: 'Bounce Lighting',
        group: 'Advanced cinematic and portrait',
        prompt: 'bounce lighting, light reflected off a wall or reflector, soft wraparound illumination',
        image: lightBounce,
    },
    {
        id: 'diffused',
        label: 'Diffused Light',
        group: 'Advanced cinematic and portrait',
        prompt: 'diffused light, softened through diffusion material, gentle highlights, soft shadow edges',
        image: lightDiffused,
    },
    {
        id: 'direct_flash',
        label: 'Direct Flash',
        group: 'Advanced cinematic and portrait',
        prompt: 'direct on-camera flash, sharp highlights, hard defined shadows, flat snapshot look',
        image: lightDirectFlash,
        note: 'May not work well: a flash look is hard to get from a prompt.',
    },
    {
        id: 'strobe',
        label: 'Strobe Lighting',
        group: 'Advanced cinematic and portrait',
        prompt: 'strobe lighting, powerful pulsed flash, frozen motion, crisp high-contrast frame',
        image: lightStrobe,
        note: 'May not work well: pulsed light shows poorly in a still or short clip.',
    },
    {
        id: 'laser',
        label: 'Laser Lighting',
        group: 'Advanced cinematic and portrait',
        prompt: 'laser lighting, narrow saturated coloured beams cutting through haze, futuristic atmosphere',
        image: lightLaser,
        note: 'May not work well: thin beams are often drawn thick or wrong.',
    }
];
