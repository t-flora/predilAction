// Turns a list of "repeat-count image-path" lines into an H.264 video.
import AVFoundation
import AppKit

let args = CommandLine.arguments
let lines = try String(contentsOfFile: args[1], encoding: .utf8).split(separator: "\n")
let output = URL(fileURLWithPath: args[2]), fps = Int32(args[3])!
let width = 1920, height = 1080
try? FileManager.default.removeItem(at: output)

let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
    AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height,
    AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
                                AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
                                AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
    AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 1_300_000,
                                      AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel]])
input.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height])
writer.add(input)
guard writer.startWriting() else { fatalError("\(writer.error!)") }
writer.startSession(atSourceTime: .zero)

var frame: Int64 = 0
for line in lines {
    try autoreleasepool {
        let parts = line.split(separator: " ", maxSplits: 1)
        let image = NSBitmapImageRep(data: try Data(contentsOf: URL(fileURLWithPath: String(parts[1]))))!.cgImage!
        var made: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &made)
        let buffer = made!
        CVPixelBufferLockBaseAddress(buffer, [])
        let context = CGContext(data: CVPixelBufferGetBaseAddress(buffer), width: width, height: height, bitsPerComponent: 8,
                                bytesPerRow: CVPixelBufferGetBytesPerRow(buffer), space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
        context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
        CVPixelBufferUnlockBaseAddress(buffer, [])
        for _ in 0..<Int(parts[0])! {
            while !input.isReadyForMoreMediaData { usleep(1000) }
            guard adaptor.append(buffer, withPresentationTime: CMTime(value: frame, timescale: fps)) else { fatalError("\(writer.error!)") }
            frame += 1
        }
    }
}
input.markAsFinished()
writer.endSession(atSourceTime: CMTime(value: frame, timescale: fps))
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
guard writer.status == .completed else { fatalError("\(writer.error!)") }
print("\(output.lastPathComponent): \(Double(frame) / Double(fps)) seconds")
