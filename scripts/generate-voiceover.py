#!/usr/bin/env python3
"""
IFXTrades Zero-API Edge TTS Voiceover Generator
Generates natural English or Hindi institutional research voiceovers at $0 cost.

Install dependency: pip install edge-tts
Usage:
  python scripts/generate-voiceover.py --mdx content/blogs/fomc-liquidity-gold-execution-mechanics.mdx --lang en --out video-studio/public/voiceover.mp3
  python scripts/generate-voiceover.py --text "..." --lang hi --out voiceover-hi.mp3
"""

import argparse
import asyncio
import re
from pathlib import Path

VOICES = {
    "en": "en-GB-RyanNeural",
    "en-us": "en-US-AndrewNeural",
    "hi": "hi-IN-MadhurNeural",
}


def extract_script_from_mdx(mdx_path: Path) -> str:
    raw = mdx_path.read_text(encoding="utf-8")
    # Strip YAML frontmatter
    stripped = re.sub(r"^---\s*\n.*?\n---\s*\n", "", raw, flags=re.S)
    # Strip markdown symbols and code fences
    stripped = re.sub(r"```.*?```", "", stripped, flags=re.S)
    stripped = re.sub(r"$$.*?$$", "", stripped, flags=re.S)
    stripped = re.sub(r"[#*`>|_]", " ", stripped)
    stripped = re.sub(r"\[([^\]]+)\]\([^\)]+\)", r"\1", stripped)
    return re.sub(r"\s+", " ", stripped).strip()[:2500]


async def synthesize(text: str, voice: str, out_path: Path) -> None:
    try:
        import edge_tts
    except ImportError as exc:
        raise SystemExit(
            "edge-tts is not installed. Run `pip install edge-tts` to enable free local voiceovers."
        ) from exc

    out_path.parent.mkdir(parents=True, exist_ok=True)
    communicate = edge_tts.Communicate(text, voice)
    await communicate.save(str(out_path))
    print(f"[IFX Voiceover] Generated {out_path} ({voice})")


def main() -> None:
    parser = argparse.ArgumentParser(description="Zero-API Institutional Voiceover Generator")
    parser.add_argument("--mdx", type=str, help="Path to blog MDX file")
    parser.add_argument("--text", type=str, help="Direct narration script text")
    parser.add_argument("--lang", choices=list(VOICES.keys()), default="en", help="Narration voice language")
    parser.add_argument("--out", type=str, default="video-studio/public/voiceover.mp3", help="Output MP3 file")
    args = parser.parse_args()

    if args.mdx:
        script = extract_script_from_mdx(Path(args.mdx))
    elif args.text:
        script = args.text.strip()
    else:
        raise SystemExit("Provide either --mdx <file> or --text <string>")

    asyncio.run(synthesize(script, VOICES[args.lang], Path(args.out)))


if __name__ == "__main__":
    main()
