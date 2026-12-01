import sys
from PIL import Image, ImageOps, ImageDraw, ImageFont
S, F = sys.argv[1], sys.argv[2]
fo = lambda n: ImageOps.exif_transpose(Image.open(f"{S}/scratchpad/final/fotos/{n}")).convert("RGB")
im = lambda n: Image.open(f"{S}/images/{n}").convert("RGBA")
def flat(i):
    b = Image.new("RGB", i.size, "white"); b.paste(i, mask=i.split()[3]); return b
def square(i, size=600, bg="white"):
    f = min(size / i.width, size / i.height); i = i.resize((round(i.width * f), round(i.height * f)), Image.LANCZOS)
    s = Image.new("RGB", (size, size), bg); s.paste(i, ((size-i.width)//2, (size-i.height)//2)); return s
comp = {
  "comp_arduino": fo("IMG_1059_r.jpg").crop((290, 460, 850, 1260)),
  "comp_l298n": fo("IMG_1072_r.jpg").crop((0, 0, 1050, 1150)),
  "comp_motor": flat(im("24.png")),
  "comp_ldr": flat(im("25.png")),
  "comp_mq2": flat(im("26.png")),
  "comp_ds18b20": flat(im("27.png")),
  "comp_pir": flat(im("28.webp")),
  "comp_servo": fo("IMG_1061_r.jpg").crop((280, 540, 600, 860)),
  "comp_buzzer": fo("IMG_1070_r.jpg").crop((470, 670, 850, 1050)),
  "comp_adaptador": fo("IMG_1075.jpg").crop((0, 0, 1050, 1300)),
  "comp_estructura": fo("IMG_1076_r.jpg"),
}
for k, v in comp.items():
    square(v).save(f"{F}/{k}.jpg", quality=85)
try: font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 44)
except Exception: font = ImageFont.load_default()
def panel(nombres, salida, alto=1000, recortes={}, cols=None):
    ims = []
    for n in nombres:
        i = fo(n)
        if n in recortes: i = i.crop(recortes[n])
        i = i.resize((round(i.width*alto/i.height), alto), Image.LANCZOS); ims.append(i)
    cols = cols or len(ims); filas = (len(ims) + cols - 1) // cols; gap = 16
    anchoCol = max(i.width for i in ims)
    W = sum(i.width for i in ims[:cols]) + gap*(cols-1) if filas == 1 else anchoCol*cols + gap*(cols-1)
    s = Image.new("RGB", (W, alto*filas + gap*(filas-1)), "white")
    d = ImageDraw.Draw(s); x = 0
    for k, i in enumerate(ims):
        if filas == 1: px, py = x, 0; x += i.width + gap
        else: px, py = (k % cols)*(anchoCol+gap), (k // cols)*(alto+gap)
        s.paste(i, (px, py))
        d.rectangle((px+14, py+14, px+86, py+76), fill="white"); d.text((px+50, py+45), f"({'abcd'[k]})", fill="black", font=font, anchor="mm")
    s.thumbnail((2000, 2000), Image.LANCZOS); s.save(f"{F}/{salida}.jpg", quality=84); print(salida, s.size)
cara = (0, 230, 1050, 1400)
panel(["IMG_1076_r.jpg", "IMG_1060_r.jpg", "IMG_1061_r.jpg"], "fig_evid_general", recortes={"IMG_1060_r.jpg": cara, "IMG_1061_r.jpg": cara})
panel(["IMG_1068_r.jpg", "IMG_1064_r.jpg", "IMG_1065_r.jpg", "IMG_1066_r.jpg"], "fig_evid_estaciones", cols=2)
panel(["IMG_1067_r.jpg", "IMG_1073_r.jpg", "IMG_1069_r.jpg", "IMG_1070_r.jpg"], "fig_evid_transmision", cols=2)
panel(["IMG_1059_r.jpg", "IMG_1071_r.jpg", "IMG_1075.jpg"], "fig_evid_electronica")
