// Sistem sesini ve mikrofonu, Enter'a basılana kadar bir dosyaya kaydeder.
import AVFoundation
import ScreenCaptureKit

final class Watcher: NSObject, SCRecordingOutputDelegate, SCStreamDelegate {
    // Dosya, kayıt durdurulduktan sonra yazılıp tamamlanır; bu akış o anı bildirir.
    let (finished, done) = AsyncStream.makeStream(of: Void.self)

    func recordingOutputDidFinishRecording(_ output: SCRecordingOutput) {
        done.yield()
    }
    func recordingOutput(_ output: SCRecordingOutput, didFailWithError error: Error) {
        fail("Kayıt yazılamadı: \(error.localizedDescription)")
    }
    func stream(_ stream: SCStream, didStopWithError error: Error) {
        fail("Kayıt durdu: \(error.localizedDescription)")
    }
}

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(1)
}

@main
struct Kaydet {
    static func main() async {
        guard CommandLine.arguments.count == 2 else { fail("Kullanım: kaydet <dosya.mp4>") }
        let watcher = Watcher()
        do {
            let content = try await SCShareableContent.current
            guard let display = content.displays.first else { fail("Ekran bulunamadı.") }

            // Görüntü gerekmiyor; en küçük boyutta ve saniyede bir kare tutulur.
            let config = SCStreamConfiguration()
            config.width = 2
            config.height = 2
            config.minimumFrameInterval = CMTime(value: 1, timescale: 1)
            config.capturesAudio = true
            config.captureMicrophone = true

            let stream = SCStream(
                filter: SCContentFilter(display: display, excludingWindows: []),
                configuration: config, delegate: watcher)
            let file = SCRecordingOutputConfiguration()
            file.outputURL = URL(fileURLWithPath: CommandLine.arguments[1])
            file.outputFileType = .mp4
            try stream.addRecordingOutput(SCRecordingOutput(configuration: file, delegate: watcher))
            try await stream.startCapture()

            print("Kayıt başladı. Bitirmek için Enter'a bas.")
            _ = readLine()
            try await stream.stopCapture()

            // Beklemeden çıkılırsa kayit.sh dosyayı henüz yerinde bulamaz.
            DispatchQueue.global().asyncAfter(deadline: .now() + 60) {
                fail("Kayıt dosyası tamamlanamadı.")
            }
            for await _ in watcher.finished { break }
        } catch {
            fail(
                "Kayıt başlamadı: \(error.localizedDescription)\n"
                    + "Sistem Ayarları > Gizlilik ve Güvenlik bölümünde bu uygulamaya "
                    + "'Ekran ve Sistem Sesi Kaydı' ile 'Mikrofon' izni ver.")
        }
    }
}
