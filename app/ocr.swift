// swift ocr.swift bild1 bild2 ... – liest den Text auf Folienbildern (Apple Vision, bleibt auf dem Mac).
// Ausgabe: JSON-Liste mit einem Text je Bild.
import Foundation
import Vision

let texte: [String] = CommandLine.arguments.dropFirst().map { pfad in
    let anfrage = VNRecognizeTextRequest()
    anfrage.recognitionLevel = .accurate
    anfrage.recognitionLanguages = ["de-DE"]
    anfrage.usesLanguageCorrection = true
    try? VNImageRequestHandler(url: URL(fileURLWithPath: pfad)).perform([anfrage])
    return (anfrage.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: " ")
}
FileHandle.standardOutput.write(try! JSONSerialization.data(withJSONObject: texte))
