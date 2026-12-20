// Снимок передаётся по стандартному вводу. Временная копия на диске не нужна.
import Foundation
import Vision
import ImageIO

let bytes = FileHandle.standardInput.readDataToEndOfFile()
guard let source = CGImageSourceCreateWithData(bytes as CFData, nil),
      let props = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString:Any],
      let width = props[kCGImagePropertyPixelWidth] as? Int,
      let height = props[kCGImagePropertyPixelHeight] as? Int,
      width > 0, height > 0, width <= 3600, height <= 3600,
      let picture = CGImageSourceCreateImageAtIndex(source, 0, nil) else { exit(1) }

let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = false
let languages = try request.supportedRecognitionLanguages()
request.recognitionLanguages = ["ru-RU","en-US"].filter { languages.contains($0) }
try VNImageRequestHandler(cgImage:picture).perform([request])
for region in request.results ?? [] {
    if let line = region.topCandidates(1).first {
        print(line.string + (line.confidence < 0.65 ? " □" : ""))
    }
}
