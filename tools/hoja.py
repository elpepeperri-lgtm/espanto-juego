# Junta varias capturas en una sola hoja (para revisarlas de un vistazo). Uso: python -I tools/hoja.py salida.jpg a.jpg b.jpg ...
import sys
from PIL import Image
out, fs = sys.argv[1], sys.argv[2:]
ims = [Image.open(f).convert('RGB') for f in fs]
w = 600; ims = [i.resize((w, int(i.height * w / i.width))) for i in ims]
cols = 2; rows = (len(ims) + 1) // 2; h = max(i.height for i in ims)
sheet = Image.new('RGB', (w * cols, h * rows), (20, 20, 20))
for k, i in enumerate(ims): sheet.paste(i, ((k % cols) * w, (k // cols) * h))
sheet.save(out, quality=85)
