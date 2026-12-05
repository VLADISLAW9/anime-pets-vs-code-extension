// Technical atlas extraction: retain the main opaque component in each cell,
// resample with nearest-neighbor and export engine-ready PNG strips and GIFs.
import AppKit
import ImageIO
import UniformTypeIdentifiers

let input = CommandLine.arguments[1]
let output = CommandLine.arguments[2]
let groundedHappy = CommandLine.arguments.contains("--grounded-happy")
let air = CommandLine.arguments.contains("--air")
let heightArgument = CommandLine.arguments.first { $0.hasPrefix("--target-height=") }
let targetHeight = heightArgument.flatMap { Double($0.dropFirst(16)) }
precondition(heightArgument == nil || (targetHeight != nil && targetHeight! >= 1 && targetHeight! <= 56),
    "Target height must be between 1 and 56 pixels")
let scaleArgument = CommandLine.arguments.first { $0.hasPrefix("--scale=") }
let scaleMultiplier = scaleArgument.flatMap { Double($0.dropFirst(8)) } ?? 1.0
precondition(scaleMultiplier.isFinite && scaleMultiplier > 0 && scaleMultiplier <= 1,
    "Scale must be greater than zero and at most one")
let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: input) as CFURL, nil)!
let atlas = CGImageSourceCreateImageAtIndex(source, 0, nil)!
let width = atlas.width, height = atlas.height
var pixels = [UInt8](repeating: 0, count: width * height * 4)
pixels.withUnsafeMutableBytes { bytes in
    let context = CGContext(data: bytes.baseAddress, width: width, height: height,
        bitsPerComponent: 8, bytesPerRow: width * 4, space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    context.draw(atlas, in: CGRect(x: 0, y: 0, width: width, height: height))
}
func image(_ bytes: [UInt8], _ w: Int, _ h: Int) -> CGImage {
    let data = Data(bytes) as CFData
    return CGImage(width: w, height: h, bitsPerComponent: 8, bitsPerPixel: 32,
        bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue),
        provider: CGDataProvider(data: data)!, decode: nil, shouldInterpolate: false,
        intent: .defaultIntent)!
}
func savePNG(_ img: CGImage, _ name: String) {
    let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: name) as CFURL,
        UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(dest, img, nil)
    precondition(CGImageDestinationFinalize(dest))
}
let names = air ? ["held", "fall"] : ["idle", "walk", "run", "sleep", "happy"]
let fps = air ? [6.0, 8.0] : [4.0, 8.0, 10.0, 3.0, 6.0]
let rows = names.count
var atlasScale: Double? = nil
for row in 0..<rows {
    var strip = [UInt8](repeating: 0, count: 256 * 64 * 4)
    var frames: [CGImage] = []
    for col in 0..<4 {
        let x0 = col * width / 4, x1 = (col + 1) * width / 4
        let y0 = row * height / rows, y1 = (row + 1) * height / rows
        let cw = x1 - x0, ch = y1 - y0
        var visited = [Bool](repeating: false, count: cw * ch)
        var main: [Int] = []
        for start in 0..<(cw * ch) {
            if visited[start] { continue }
            visited[start] = true
            let ax = x0 + start % cw, ay = y0 + start / cw
            if pixels[(ay * width + ax) * 4 + 3] < 180 { continue }
            var component = [start], cursor = 0
            while cursor < component.count {
                let p = component[cursor]; cursor += 1
                let x = p % cw, y = p / cw
                for (nx, ny) in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)] {
                    if nx < 0 || nx >= cw || ny < 0 || ny >= ch { continue }
                    let n = ny * cw + nx
                    if visited[n] { continue }
                    visited[n] = true
                    if pixels[((y0 + ny) * width + x0 + nx) * 4 + 3] >= 180 {
                        component.append(n)
                    }
                }
            }
            if component.count > main.count { main = component }
        }
        precondition(main.count > 1000, "Missing sprite")
        let minX = main.map { $0 % cw }.min()!, maxX = main.map { $0 % cw }.max()!
        let minY = main.map { $0 / cw }.min()!, maxY = main.map { $0 / cw }.max()!
        let mask = Set(main)
        let bw = maxX - minX + 1, bh = maxY - minY + 1
        if atlasScale == nil {
            atlasScale = targetHeight.map { $0 / Double(bh) } ??
                (air ? 0.215 * 560.0 : 0.195 * 1402.0) / Double(height)
        }
        let scale = atlasScale! * scaleMultiplier
        let dw = Int((Double(bw) * scale).rounded()), dh = Int((Double(bh) * scale).rounded())
        let left = (64 - dw) / 2
        let bottom = air ? 60 : (row == 4 && col == 2 && !groundedHappy ? 52 : (row == 2 && col % 2 == 1 ? 57 : 60))
        let top = bottom - dh
        precondition(top >= 0 && left >= 0)
        var frame = [UInt8](repeating: 0, count: 64 * 64 * 4)
        for dy in 0..<dh { for dx in 0..<dw {
            let sx = minX + min(bw-1, Int((Double(dx)+0.5) * Double(bw) / Double(dw)))
            let sy = minY + min(bh-1, Int((Double(dy)+0.5) * Double(bh) / Double(dh)))
            if !mask.contains(sy * cw + sx) { continue }
            let si = ((y0 + sy) * width + x0 + sx) * 4
            let fi = ((top + dy) * 64 + left + dx) * 4
            // Unpremultiply before making the extracted silhouette fully opaque.
            let alpha = Int(pixels[si + 3])
            for channel in 0..<3 { frame[fi+channel] = UInt8(min(255, Int(pixels[si+channel]) * 255 / alpha)) }
            frame[fi+3] = 255
        }}
        for y in 0..<64 { for x in 0..<64 { for c in 0..<4 {
            strip[(y * 256 + col * 64 + x) * 4 + c] = frame[(y * 64 + x) * 4 + c]
        }}}
        let img = image(frame, 64, 64)
        frames.append(img)
        if !air && row == 0 && col == 0 { savePNG(img, output + "/preview.png") }
        print("\(names[row])[\(col)]: \(bw)x\(bh) → \(dw)x\(dh), bottom \(bottom)")
    }
    savePNG(image(strip, 256, 64), output + "/" + names[row] + ".png")
    let gif = CGImageDestinationCreateWithURL(URL(fileURLWithPath: output + "/" + names[row] + ".gif") as CFURL,
        UTType.gif.identifier as CFString, 4, nil)!
    CGImageDestinationSetProperties(gif, [kCGImagePropertyGIFDictionary: [kCGImagePropertyGIFLoopCount: 0]] as CFDictionary)
    for frame in frames {
        CGImageDestinationAddImage(gif, frame, [kCGImagePropertyGIFDictionary: [kCGImagePropertyGIFDelayTime: 1 / fps[row]]] as CFDictionary)
    }
    precondition(CGImageDestinationFinalize(gif))
}
