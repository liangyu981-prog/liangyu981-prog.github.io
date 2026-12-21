import json
from pathlib import Path


ROOT = Path(__file__).resolve().parent
ASSET_EXTENSIONS = {
    ".css",
    ".gif",
    ".html",
    ".jpeg",
    ".jpg",
    ".js",
    ".json",
    ".mjs",
    ".mp3",
    ".png",
    ".svg",
    ".task",
    ".tflite",
    ".ttf",
    ".wasm",
    ".wav",
    ".webmanifest",
    ".webp",
    ".woff",
    ".woff2",
}


def main():
    assets = sorted(
        path.relative_to(ROOT).as_posix()
        for path in ROOT.rglob("*")
        if path.is_file()
        and not any(part.startswith(".") for part in path.relative_to(ROOT).parts)
        and path.suffix.lower() in ASSET_EXTENSIONS
    )
    manifest_path = ROOT / "offline-assets.json"
    manifest_path.write_text(
        json.dumps(assets, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Wrote {len(assets)} assets to {manifest_path.name}")


if __name__ == "__main__":
    main()
