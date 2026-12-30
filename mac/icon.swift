// Macht aus der Vorlage das App-Symbol: Rand beschnitten (B mittig), abgerundete Kachel nach Apple-Raster.
import AppKit
let a = CommandLine.arguments
let vorlage = NSImage(contentsOfFile: a[1])!.cgImage(forProposedRect: nil, context: nil, hints: nil)!
let f = CGFloat(vorlage.width) / 1254 // Maße unten gelten für 1254 Pixel Breite
let ausschnitt = vorlage.cropping(to: CGRect(x: 83 * f, y: 82 * f, width: 1090 * f, height: 1090 * f))!
let ctx = CGContext(data: nil, width: 1024, height: 1024, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
let kachel = CGRect(x: 100, y: 100, width: 824, height: 824)
ctx.addPath(CGPath(roundedRect: kachel, cornerWidth: 185, cornerHeight: 185, transform: nil))
ctx.clip()
ctx.interpolationQuality = .high
ctx.draw(ausschnitt, in: kachel)
try NSBitmapImageRep(cgImage: ctx.makeImage()!).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[2]))
