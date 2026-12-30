// PDF-Seiten als JPG ablegen und den Seitentext als JSON ausgeben.
import AppKit
import PDFKit
let a = CommandLine.arguments
guard let doc = PDFDocument(url: URL(fileURLWithPath: a[1])) else { exit(1) }
var texte: [String] = []
for i in 0..<doc.pageCount {
    let seite = doc.page(at: i)!
    let r = seite.bounds(for: .cropBox)
    let k = 1600 / max(r.width, r.height)
    let bild = seite.thumbnail(of: NSSize(width: r.width * k, height: r.height * k), for: .cropBox)
    let jpg = NSBitmapImageRep(data: bild.tiffRepresentation!)!.representation(using: .jpeg, properties: [.compressionFactor: 0.85])!
    try jpg.write(to: URL(fileURLWithPath: a[2]).appendingPathComponent(String(format: "seite%04d.jpg", i + 1)))
    texte.append(seite.string ?? "")
}
print(String(data: try JSONSerialization.data(withJSONObject: texte), encoding: .utf8)!)
