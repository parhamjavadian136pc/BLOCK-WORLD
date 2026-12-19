from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets" / "blockworld-icon.webp"
RES = ROOT / "android" / "app" / "src" / "main" / "res"

if not SOURCE.is_file():
    raise SystemExit(f"Main game artwork not found: {SOURCE}")

art = Image.open(SOURCE).convert("RGBA")
resampling = getattr(Image, "Resampling", Image).LANCZOS

# Legacy density-specific launchers for Android versions below adaptive icons.
for density, size in (("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)):
    folder = RES / f"mipmap-{density}"
    folder.mkdir(parents=True, exist_ok=True)
    icon = art.resize((size, size), resampling)
    icon.save(folder / "ic_launcher.png", optimize=True)
    icon.save(folder / "ic_launcher_round.png", optimize=True)

# Adaptive icon foreground: leave a generous safe margin so the logo remains visible
# when launchers apply circular, squircle, or other masks.
foreground = Image.new("RGBA", (432, 432), (0, 0, 0, 0))
safe = art.resize((318, 318), resampling)
foreground.alpha_composite(safe, ((432 - 318) // 2, (432 - 318) // 2))
drawable = RES / "drawable-nodpi"
drawable.mkdir(parents=True, exist_ok=True)
foreground.save(drawable / "ic_launcher_foreground.png", optimize=True)

values = RES / "values"
values.mkdir(parents=True, exist_ok=True)
(values / "ic_launcher_background.xml").write_text(
    '<resources><color name="ic_launcher_background">#23351f</color></resources>\n',
    encoding="utf-8",
)

adaptive = RES / "mipmap-anydpi-v26"
adaptive.mkdir(parents=True, exist_ok=True)
adaptive_xml = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
'''
(adaptive / "ic_launcher.xml").write_text(adaptive_xml, encoding="utf-8")
(adaptive / "ic_launcher_round.xml").write_text(adaptive_xml, encoding="utf-8")
print("Generated BLOCK WORLD main-art launcher icons for legacy and adaptive Android launchers.")
