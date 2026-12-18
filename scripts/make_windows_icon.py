from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets" / "blockworld-icon.webp"
DESTINATION = ROOT / "assets" / "block-world.ico"


def main() -> None:
    if not SOURCE.is_file():
        raise FileNotFoundError(f"Missing icon source: {SOURCE}")

    with Image.open(SOURCE) as source:
        image = source.convert("RGBA")
        if image.width != image.height:
            side = min(image.size)
            left = (image.width - side) // 2
            top = (image.height - side) // 2
            image = image.crop((left, top, left + side, top + side))
        image.save(
            DESTINATION,
            format="ICO",
            sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
        )

    if not DESTINATION.is_file() or DESTINATION.stat().st_size < 1024:
        raise RuntimeError("Windows icon generation did not produce a valid ICO file")
    print(f"Created {DESTINATION} ({DESTINATION.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
