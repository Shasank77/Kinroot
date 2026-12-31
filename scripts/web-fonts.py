"""Makes the small font files the web app downloads, in assets/fonts/web.

Phones keep the full fonts. Run this again after using a new icon on the web
(a test says when) or updating the font packages:

    pip install fonttools brotli
    python3 scripts/web-fonts.py
"""
import json
import re
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
MODULES = ROOT / "node_modules"
OUT = ROOT / "assets/fonts/web"

# Latin letters with every accent, punctuation, currencies, arrows, ticks and simple signs.
# Other alphabets use the device's own font.
TEXT = "U+0020-007E,U+00A0-024F,U+0300-036F,U+1E00-1EFF,U+2000-206F,U+20A0-20CF,U+2100-214F,U+2190-2199,U+2200-22FF,U+2713-2717"

FONTS = {
    "Inter_400Regular": "inter/400Regular",
    "Inter_500Medium": "inter/500Medium",
    "Inter_600SemiBold": "inter/600SemiBold",
    "SpaceGrotesk_600SemiBold": "space-grotesk/600SemiBold",
    "SpaceGrotesk_700Bold": "space-grotesk/700Bold",
}


def make(source: Path, name: str, unicodes: list[int], features: list[str]) -> None:
    options = subset.Options(flavor="woff2", layout_features=features, notdef_outline=True)
    font = subset.load_font(str(source), options)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)
    target = OUT / f"{name}.woff2"
    subset.save_font(font, str(target), options)
    print(f"{target.relative_to(ROOT)}: {target.stat().st_size // 1024} KB")


OUT.mkdir(parents=True, exist_ok=True)
for name, folder in FONTS.items():
    source = MODULES / "@expo-google-fonts" / folder / f"{name}.ttf"
    make(source, name, subset.parse_unicodes(TEXT), ["kern", "tnum", "liga", "calt", "ccmp", "locl", "mark", "mkmk"])

used = set()
for file in (ROOT / "src").rglob("*.ts*"):
    used.update(re.findall(r"\bweb: '([a-z0-9_]+)'", file.read_text()))
codes = json.loads((MODULES / "expo-symbols/build/android/symbols.json").read_text())
make(MODULES / "@expo-google-fonts/material-symbols/400Regular/MaterialSymbols_400Regular.ttf", "Symbols", [codes[icon] for icon in sorted(used)], [])
(OUT / "symbols.json").write_text(json.dumps(sorted(used), indent=2) + "\n")
