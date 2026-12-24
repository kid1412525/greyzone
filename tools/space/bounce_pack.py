# bounce_pack.py IN.png OUT.webp — grey picture of the light volume as WebP (needs Pillow)
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('L'); im.convert('RGB').save(sys.argv[2], quality=93, method=6); print(sys.argv[2], im.size)
