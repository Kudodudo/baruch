// Hülle für Baruch: richtet beim ersten Start das Fehlende ein, startet den Server
// und zeigt die Oberfläche in einem eigenen Fenster. Beim Beenden wird alles wieder gestoppt.
import Cocoa
import WebKit
import CryptoKit

let adresse = URL(string: "http://localhost:8766/")!
let modellURL = URL(string: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin")!
let modellSHA = "@MODELL_SHA@"
let dateien = FileManager.default
let daten = dateien.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Predigt-App")
let ressourcen = Bundle.main.resourceURL!

final class App: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, URLSessionDownloadDelegate, NSWindowDelegate {
    var fenster: NSWindow!, web: WKWebView!, publikum: NSWindow?
    var server: Process?
    var versuche = 0, fehlversuche = 0

    func applicationDidFinishLaunching(_ n: Notification) {
        menue()
        let k = WKWebViewConfiguration()
        k.preferences.javaScriptCanOpenWindowsAutomatically = true
        k.preferences.isElementFullscreenEnabled = true
        web = WKWebView(frame: .zero, configuration: k)
        web.uiDelegate = self
        web.navigationDelegate = self
        fenster = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1440, height: 860), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        fenster.title = "Baruch"
        fenster.contentView = web
        fenster.delegate = self
        fenster.center()
        fenster.setFrameAutosaveName("haupt")
        fenster.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        try? dateien.createDirectory(at: daten, withIntermediateDirectories: true)
        einrichten()
    }

    func meldung(_ titel: String, _ text: String) {
        web.loadHTMLString("<meta charset=utf-8><body style='background:#262524;color:#F1E7D6;font:18px/1.5 -apple-system;display:grid;place-content:center;height:95vh;text-align:center'><h2>\(titel)</h2><p style='max-width:34em'>\(text)</p>", baseURL: nil)
    }

    // ---------- Einrichtung ----------
    func einrichten() {
        // Python kommt von Apples "Command Line Tools"
        if !laeuft("/usr/bin/xcode-select", ["-p"]) {
            _ = laeuft("/usr/bin/xcode-select", ["--install"])
            meldung("Einmalige Einrichtung", "Dein Mac fragt jetzt, ob er die „Command Line Tools“ von Apple laden soll. Bitte auf <b>Installieren</b> klicken und warten. Danach Baruch beenden und neu öffnen.")
            return
        }
        if modell() == nil { return frageNachModell() }
        starte()
    }

    func laeuft(_ programm: String, _ argumente: [String]) -> Bool {
        let p = Process()
        p.executableURL = URL(fileURLWithPath: programm)
        p.arguments = argumente
        p.standardOutput = FileHandle.nullDevice
        p.standardError = FileHandle.nullDevice
        do { try p.run() } catch { return false }
        p.waitUntilExit()
        return p.terminationStatus == 0
    }

    var eigenesModell: URL { daten.appendingPathComponent("ggml-large-v3-turbo.bin") }

    func modell() -> URL? {
        let schonDa = dateien.homeDirectoryForCurrentUser.appendingPathComponent(".cache/whisper-cpp/ggml-large-v3-turbo.bin")
        return [eigenesModell, schonDa].first { dateien.fileExists(atPath: $0.path) }
    }

    func frageNachModell() {
        meldung("Einmalige Einrichtung", "Für das Mithören fehlt noch das Sprachmodell.")
        let a = NSAlert()
        a.messageText = "Sprachmodell laden?"
        a.informativeText = "Einmalig 1,6 GB von huggingface.co (Whisper large-v3-turbo). Danach läuft die App ohne Internet."
        a.addButton(withTitle: "Laden")
        a.addButton(withTitle: "Beenden")
        if a.runModal() != .alertFirstButtonReturn { return NSApp.terminate(nil) }
        meldung("Sprachmodell wird geladen …", "0 %")
        URLSession(configuration: .default, delegate: self, delegateQueue: .main).downloadTask(with: modellURL).resume()
    }

    func urlSession(_ s: URLSession, downloadTask: URLSessionDownloadTask, didWriteData b: Int64, totalBytesWritten da: Int64, totalBytesExpectedToWrite alles: Int64) {
        if alles > 0 { web.evaluateJavaScript("document.querySelector('p') && (document.querySelector('p').textContent = '\(da * 100 / alles) %')") }
    }

    func urlSession(_ s: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo ort: URL) {
        // Nur die erwartete Datei annehmen
        var summe = SHA256()
        if let h = try? FileHandle(forReadingFrom: ort) {
            while let teil = try? h.read(upToCount: 8_000_000), !teil.isEmpty { summe.update(data: teil) }
        }
        guard summe.finalize().map({ String(format: "%02x", $0) }).joined() == modellSHA else {
            return meldung("Das hat nicht geklappt", "Die geladene Datei ist nicht vollständig oder nicht die erwartete. Bitte die App beenden und noch einmal öffnen.")
        }
        do { try dateien.moveItem(at: ort, to: eigenesModell); starte() }
        catch { meldung("Das hat nicht geklappt", error.localizedDescription) }
    }

    func urlSession(_ s: URLSession, task: URLSessionTask, didCompleteWithError fehler: Error?) {
        if let fehler { meldung("Laden abgebrochen", fehler.localizedDescription + "<br>Internet prüfen, dann die App neu öffnen.") }
        s.finishTasksAndInvalidate()
    }

    // ---------- Server ----------
    func starte() {
        meldung("Baruch startet …", "")
        antwortet { schonDa in
            if !schonDa {
                let p = Process()
                p.executableURL = URL(fileURLWithPath: "/usr/bin/python3")
                p.arguments = ["server.py"]
                p.currentDirectoryURL = ressourcen.appendingPathComponent("app")
                var u = ProcessInfo.processInfo.environment
                u["PREDIGT_DATEN"] = daten.path
                u["PREDIGT_MODELL"] = self.modell()!.path
                u["PREDIGT_WHISPER"] = ressourcen.appendingPathComponent("whisper/whisper-server").path
                u["PREDIGT_OCR"] = ressourcen.appendingPathComponent("werkzeug/ocr").path
                u["PREDIGT_PDF"] = ressourcen.appendingPathComponent("werkzeug/pdf").path
                u["PYTHONDONTWRITEBYTECODE"] = "1"
                u["PREDIGT_ELTERN"] = "1"
                p.environment = u
                do { try p.run(); self.server = p }
                catch { return self.meldung("Server startet nicht", error.localizedDescription) }
            }
            self.warte()
        }
    }

    func antwortet(_ fertig: @escaping (Bool) -> Void) {
        var r = URLRequest(url: adresse.appendingPathComponent("folien.json"))
        r.timeoutInterval = 2
        r.cachePolicy = .reloadIgnoringLocalCacheData
        URLSession.shared.dataTask(with: r) { _, antwort, _ in
            DispatchQueue.main.async { fertig((antwort as? HTTPURLResponse)?.statusCode == 200) }
        }.resume()
    }

    func warte() {
        antwortet { da in
            if da { self.web.load(URLRequest(url: adresse, cachePolicy: .reloadIgnoringLocalCacheData)); return }
            self.versuche += 1
            if self.versuche > 60 { return self.meldung("Server antwortet nicht", "Bitte die App beenden und neu öffnen.") }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.warte() }
        }
    }

    func applicationWillTerminate(_ n: Notification) {
        server?.terminate()
        server?.waitUntilExit()
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
    func windowWillClose(_ n: Notification) {
        if n.object as? NSWindow === fenster { NSApp.terminate(nil) }
    }

    // ---------- Mikrofon, Dateiauswahl, Publikumsfenster ----------
    func webView(_ w: WKWebView, requestMediaCapturePermissionFor o: WKSecurityOrigin, initiatedByFrame f: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(o.host == "localhost" && type == .microphone ? .grant : .deny)
    }

    func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let auswahl = NSOpenPanel()
        auswahl.allowsMultipleSelection = p.allowsMultipleSelection
        auswahl.beginSheetModal(for: fenster) { completionHandler($0 == .OK ? auswahl.urls : nil) }
    }

    func webView(_ w: WKWebView, createWebViewWith k: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        publikum?.close()
        let ansicht = WKWebView(frame: .zero, configuration: k)
        ansicht.uiDelegate = self
        let f = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 960, height: 540), styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
        f.title = "Publikum"
        f.isReleasedWhenClosed = false
        f.contentView = ansicht
        f.collectionBehavior = [.fullScreenPrimary]
        publikum = f
        // Gibt es einen zweiten Bildschirm, geht das Bild dort gleich auf Vollbild
        if let zweiter = NSScreen.screens.first(where: { $0 != fenster.screen }) {
            f.setFrame(zweiter.visibleFrame, display: true)
            f.makeKeyAndOrderFront(nil)
            f.toggleFullScreen(nil)
        } else {
            f.center()
            f.makeKeyAndOrderFront(nil)
        }
        return ansicht
    }

    // ---------- Menü ----------
    @objc func neuLaden() { web.reload() }

    func menue() {
        let haupt = NSMenu()
        func menu(_ titel: String, _ eintraege: [(String, Selector, String)]) {
            let kopf = NSMenuItem(), m = NSMenu(title: titel)
            for (name, aktion, taste) in eintraege { m.addItem(withTitle: name, action: aktion, keyEquivalent: taste) }
            kopf.submenu = m
            haupt.addItem(kopf)
        }
        menu("Baruch", [("Baruch beenden", #selector(NSApplication.terminate(_:)), "q")])
        // Ohne dieses Menü gehen Kopieren und Einfügen in Eingabefeldern nicht
        menu("Bearbeiten", [("Widerrufen", Selector(("undo:")), "z"), ("Ausschneiden", #selector(NSText.cut(_:)), "x"), ("Kopieren", #selector(NSText.copy(_:)), "c"),
                            ("Einsetzen", #selector(NSText.paste(_:)), "v"), ("Alles auswählen", #selector(NSText.selectAll(_:)), "a")])
        menu("Darstellung", [("Neu laden", #selector(neuLaden), "r"), ("Vollbild", #selector(NSWindow.toggleFullScreen(_:)), "f"), ("Fenster schließen", #selector(NSWindow.performClose(_:)), "w")])
        NSApp.mainMenu = haupt
    }

    // ---------- Selbsttest (nur mit PREDIGT_PRUEF=Ordner) ----------
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        guard w === web, w.url?.host == "localhost", let ziel = ProcessInfo.processInfo.environment["PREDIGT_PRUEF"] else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) {
            w.evaluateJavaScript("document.querySelector('#fenster').click(); zeige(folien[2] || folien[0], folien[2] ? 2 : 0); 1") { _, f in
                DispatchQueue.main.asyncAfter(deadline: .now() + 4) {
                    w.evaluateJavaScript("JSON.stringify({folien: folien.length, bibel: bibel.length, suche: !!suche, mikrofon: !!navigator.mediaDevices, fehler: '\(f?.localizedDescription ?? "")'})") { wert, _ in
                        try? "\(wert ?? "?")".write(toFile: ziel + "/stand.json", atomically: true, encoding: .utf8)
                        for (name, ansicht) in [("haupt", w), ("publikum", self.publikum?.contentView as? WKWebView)] {
                            ansicht?.takeSnapshot(with: nil) { bild, _ in
                                if let t = bild?.tiffRepresentation, let png = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) {
                                    try? png.write(to: URL(fileURLWithPath: "\(ziel)/\(name).png"))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

let app = NSApplication.shared
let chef = App()
app.delegate = chef
app.setActivationPolicy(.regular)
app.run()
