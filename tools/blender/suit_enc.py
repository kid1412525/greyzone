"""PNG of suit.py → WebP (Pillow): python3 tools/blender/suit_enc.py"""
import os
try:
    from PIL import Image
except ImportError:
    import site, sys; sys.path.append(site.getusersitepackages()); from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); B = os.environ.get('GZ_ARM_BUILD') or os.path.join(H, '_build', 'arm'); O = os.environ.get('GZ_ARM_OUT') or os.path.join(H, '..', '..', 'public', 'models', 'arms')
for n, q in (('glove_color', 86), ('glove_normal', 88), ('glove_orm', 84), ('sleeve_color', 84), ('sleeve_normal', 86), ('sleeve_orm', 82)):
    p = os.path.join(O, 'suit_' + n + '.webp'); Image.open(os.path.join(B, 'suit_' + n + '.png')).save(p, quality=q, method=6); print(n, os.path.getsize(p) // 1024, 'KB')
