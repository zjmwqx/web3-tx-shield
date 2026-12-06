"""Build the local Edge artwork and static policy from the packaged UI and policy."""
from html import escape
from pathlib import Path
import json
import re

from PIL import Image, ImageDraw, ImageFilter, ImageFont


root = Path(__file__).resolve().parents[1]
store = root / "store/edge"
store.mkdir(parents=True, exist_ok=True)
extension = root / "packages/chrome-extension"
version = json.loads((extension / "manifest.json").read_text(encoding="utf-8"))["version"]
screens = root / "output/playwright" / ("v" + version)
logo = Image.open(extension / "icons/128.png").convert("RGBA")
resize = Image.Resampling.LANCZOS
logo.resize((300, 300), resize).save(store / "logo-300.png", optimize=True)


def font(size, bold=False):
    return ImageFont.truetype("segoeuib.ttf" if bold else "segoeui.ttf", size)


tile = Image.new("RGB", (440, 280), "#15191f")
icon = logo.resize((70, 70), resize)
tile.paste(icon, (33, 29), icon)
ImageDraw.Draw(tile).multiline_text(
    (31, 117), "Web3 TX &\nApproval Shield", font=font(38, True), spacing=1, fill="#edf1f5"
)
tile.save(store / "small-tile-440x280.png", optimize=True)

captions = [
    ("safe-transfer", ("Read a transfer", "before you sign."),
     ("Check the recipient and raw token amount.", "Copy the decoded fields into an audit note.")),
    ("permit2", ("Spot an unlimited", "token approval."),
     ("Review the spender, allowance and expiry", "in a Permit2 request, all on your device.")),
]
for name, title, description in captions:
    image = Image.new("RGB", (1280, 800), "#10151c")
    draw = ImageDraw.Draw(image)
    draw.rectangle((665, 0, 1280, 800), fill="#1b212c")
    draw.line((665, 0, 665, 800), fill="#343c4b")
    icon = logo.resize((50, 50), resize)
    image.paste(icon, (70, 71), icon)
    draw.text((136, 73), "Web3 TX & Approval Shield", font=font(25, True), fill="#d6dce6")
    for i, line in enumerate(title):
        draw.text((66, 260 + i * 68), line, font=font(61, True), fill="#edf1f5")
    for i, line in enumerate(description):
        draw.text((70, 445 + i * 35), line, font=font(24), fill="#bdc7d5")

    raw = Image.open(screens / (name + ".png")).convert("RGB")
    w, h = 516, round(raw.height * 516 / raw.width)
    x, y = 714, (800 - h) // 2
    shadow = Image.new("RGBA", image.size)
    ImageDraw.Draw(shadow).rounded_rectangle((x-2, y+4, x+w+2, y+h+8), radius=13, fill=(0, 0, 0, 100))
    image = Image.alpha_composite(image.convert("RGBA"), shadow.filter(ImageFilter.GaussianBlur(12)))
    ImageDraw.Draw(image).rounded_rectangle((x-2, y-2, x+w+1, y+h+1), radius=10, fill="#454f60")
    mask = Image.new("L", (w, h))
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w-1, h-1), radius=8, fill=255)
    image.paste(raw.resize((w, h), resize), (x, y), mask)
    image.convert("RGB").save(store / (name + "-1280x800.png"), optimize=True)

# PRIVACY.md uses a heading and paragraphs with inline emphasis.
blocks = []
for part in (root / "PRIVACY.md").read_text(encoding="utf-8").strip().split("\n\n"):
    if part.startswith("# "):
        blocks.append("<h1>" + escape(part[2:]) + "</h1>")
    else:
        blocks.append("<p>" + re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", escape(part)) + "</p>")
privacy = store / "privacy/index.html"
privacy.parent.mkdir(exist_ok=True)
privacy.write_text("""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>TX Shield privacy policy</title><style>
body{max-width:42rem;margin:3rem auto;padding:0 1.25rem;font:1rem/1.65 system-ui,sans-serif;color:#1c2430;background:#fff}
h1{line-height:1.2}
</style></head><body><main>
""" + "\n".join(blocks) + "\n</main></body></html>\n", encoding="utf-8")
