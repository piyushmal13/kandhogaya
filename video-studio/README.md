# IFXTrades Zero-API Explainer Video Studio

Local Remotion + `edge-tts` workspace to turn any `/content/blogs/*.mdx` research piece or daily setup into crisp `.mp4` videos at $0 API cost.

## Setup (one time)
```bash
cd video-studio
npm install
pip install edge-tts
```

## Generate Free Voiceover (English or Hindi)
```bash
python ../scripts/generate-voiceover.py --text "FOMC policy liquidity tightens 90 seconds prior to release." --lang en --out public/voiceover.mp3
python ../scripts/generate-voiceover.py --text "FOMC decision se 90 seconds pehle liquidity spread badhta hai." --lang hi --out public/voiceover-hi.mp3
```

## Preview or Render MP4
```bash
npm run studio
npm run render:explainer
npm run render:reel
```
