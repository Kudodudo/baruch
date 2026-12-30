# PDF-Seiten als JPG ablegen und den Seitentext als JSON ausgeben (Windows, wie pdf.swift am Mac).
import json, os, sys
import pypdfium2

texte = []
pdf = pypdfium2.PdfDocument(sys.argv[1])
for i in range(len(pdf)):
    seite = pdf[i]
    bild = seite.render(scale=1600 / max(seite.get_size())).to_pil().convert('RGB')
    bild.save(os.path.join(sys.argv[2], f'seite{i + 1:04d}.jpg'), quality=85)
    texte.append(seite.get_textpage().get_text_range())
print(json.dumps(texte))
