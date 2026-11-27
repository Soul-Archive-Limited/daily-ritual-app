import CoreGraphics
import ExpoModulesCore
import UIKit
import Vision

/// Reads a face photo on the device: Vision finds the face and its landmarks, then the skin areas
/// (cheeks, chin, forehead, under the eyes) are measured in CIE Lab. Nothing is sent anywhere.
/// The numbers are for tracking change over time with the same light and angle, not a diagnosis.
public final class SkinReadModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SkinRead")

    AsyncFunction("readAsync") { (uri: String) -> [String: Any] in
      guard let url = URL(string: uri), let data = try? Data(contentsOf: url), let image = UIImage(data: data),
        let cg = Self.upright(image, maxSide: 1024)
      else {
        throw Exception(name: "ERR_IMAGE", description: "Couldn’t read that photo.")
      }
      return try Self.read(cg)
    }
  }

  // MARK: - Pixels

  struct Lab { var l: Double; var a: Double; var b: Double }

  static func toLab(_ r: Double, _ g: Double, _ b: Double) -> Lab {
    func lin(_ c: Double) -> Double { c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4) }
    let R = lin(r), G = lin(g), B = lin(b)
    let x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047
    let y = 0.2126 * R + 0.7152 * G + 0.0722 * B
    let z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883
    func f(_ t: Double) -> Double { t > 0.008856 ? cbrt(t) : 7.787 * t + 16.0 / 116.0 }
    return Lab(l: 116 * f(y) - 16, a: 500 * (f(x) - f(y)), b: 200 * (f(y) - f(z)))
  }

  /// The face area in Lab, with box sums so any point can be compared with its neighbourhood.
  final class Face {
    let w: Int, h: Int
    var L: [Double], A: [Double], B: [Double]
    var sL: [Double], sA: [Double]
    init?(_ cg: CGImage, _ rect: CGRect) {
      w = Int(rect.width)
      h = Int(rect.height)
      var data = [UInt8](repeating: 0, count: w * h * 4)
      guard w > 0, h > 0, let ctx = CGContext(
        data: &data, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
        space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
      else { return nil }
      // Draw so the face rectangle (y from the top) lands at the origin.
      ctx.draw(cg, in: CGRect(x: -rect.minX, y: -(CGFloat(cg.height) - rect.maxY), width: CGFloat(cg.width), height: CGFloat(cg.height)))
      L = .init(repeating: 0, count: w * h)
      A = L
      B = L
      for i in 0..<(w * h) {
        let c = SkinReadModule.toLab(Double(data[i * 4]) / 255, Double(data[i * 4 + 1]) / 255, Double(data[i * 4 + 2]) / 255)
        L[i] = c.l
        A[i] = c.a
        B[i] = c.b
      }
      sL = Face.sums(L, w, h)
      sA = Face.sums(A, w, h)
    }
    static func sums(_ v: [Double], _ w: Int, _ h: Int) -> [Double] {
      var s = [Double](repeating: 0, count: (w + 1) * (h + 1))
      for y in 0..<h {
        var row = 0.0
        for x in 0..<w {
          row += v[y * w + x]
          s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + row
        }
      }
      return s
    }
    /// Mean of a square around x, y.
    func box(_ s: [Double], _ x: Int, _ y: Int, _ r: Int) -> Double {
      let x0 = max(0, x - r), x1 = min(w, x + r + 1), y0 = max(0, y - r), y1 = min(h, y + r + 1)
      let n = Double((x1 - x0) * (y1 - y0))
      return (s[y1 * (w + 1) + x1] - s[y0 * (w + 1) + x1] - s[y1 * (w + 1) + x0] + s[y0 * (w + 1) + x0]) / n
    }
    /// Points inside a part of the face, as fractions of it (y from the top).
    func pts(_ fx: ClosedRange<Double>, _ fy: ClosedRange<Double>, step: Int = 2) -> [(Int, Int)] {
      var out: [(Int, Int)] = []
      var y = Int(Double(h) * fy.lowerBound)
      while y < min(h, Int(Double(h) * fy.upperBound)) {
        var x = Int(Double(w) * fx.lowerBound)
        while x < min(w, Int(Double(w) * fx.upperBound)) {
          out.append((x, y))
          x += step
        }
        y += step
      }
      return out
    }
  }

  private static func mean(_ v: [Double]) -> Double { v.isEmpty ? 0 : v.reduce(0, +) / Double(v.count) }
  private static func clamp(_ v: Double) -> Double { max(0, min(100, v)) }

  // MARK: - Reading

  private static func read(_ cg: CGImage) throws -> [String: Any] {
    let request = VNDetectFaceRectanglesRequest()
    #if targetEnvironment(simulator)
      // The simulator has no Neural Engine or GPU path for Vision.
      request.usesCPUOnly = true
    #endif
    try VNImageRequestHandler(cgImage: cg, orientation: .up).perform([request])
    // The biggest face; its box runs from about the brows to the chin.
    guard let obs = request.results?.max(by: { $0.boundingBox.width < $1.boundingBox.width }) else { return ["face": false] }
    let bb = obs.boundingBox
    let W = Double(cg.width), H = Double(cg.height)
    let rect = CGRect(x: bb.minX * W, y: (1 - bb.maxY) * H, width: bb.width * W, height: bb.height * H)
      .integral.intersection(CGRect(x: 0, y: 0, width: W, height: H))
    guard rect.width >= 120, let f = Face(cg, rect) else { return ["face": false] }

    let cheeks = f.pts(0.16...0.36, 0.52...0.72) + f.pts(0.64...0.84, 0.52...0.72)
    let chin = f.pts(0.40...0.60, 0.86...0.96)
    let forehead = f.pts(0.32...0.68, 0.02...0.12)
    let nose = f.pts(0.44...0.56, 0.42...0.62)
    let at = { (p: (Int, Int)) in p.1 * f.w + p.0 }
    let rBig = max(6, f.w / 8), rSmall = max(3, f.w / 25)
    let skin = cheeks + chin
    guard skin.count > 200 else { return ["face": false] }

    // Redness: mean a* of cheeks and chin (about 5 on pale, calm skin to 30 on flushed skin).
    let redness = clamp((mean(skin.map { f.A[at($0)] }) - 5) / 25 * 100)
    // Even tone: how far each point sits from its wider neighbourhood, so light that changes slowly
    // across the face doesn't count; freckles and blotches do.
    let dev = mean(cheeks.map { abs(f.L[at($0)] - f.box(f.sL, $0.0, $0.1, rBig)) })
    let evenness = clamp(100 - (dev - 1.5) * 11)
    // Marks: points clearly darker or redder than their close surroundings.
    let marks = cheeks.filter { p in
      f.L[at(p)] < f.box(f.sL, p.0, p.1, rSmall) - 6 || f.A[at(p)] > f.box(f.sA, p.0, p.1, rSmall) + 5
    }.count
    let spots = clamp(Double(marks) / Double(max(1, cheeks.count)) * 500)
    // Shine: bright, colourless glints above their surroundings on forehead, nose and cheeks.
    let shiny = forehead + nose + cheeks
    let glints = shiny.filter { p in
      let l = f.L[at(p)], a = f.A[at(p)], b = f.B[at(p)]
      return l > f.box(f.sL, p.0, p.1, rSmall) + 8 && l > 70 && sqrt(a * a + b * b) < 16
    }.count
    let shine = clamp(Double(glints) / Double(max(1, shiny.count)) * 900)
    // Under-eye shadow: each side against the cheek just below it, so side light doesn't count.
    let side = { (x: ClosedRange<Double>) in
      mean(f.pts(x, 0.52...0.60).map { f.L[at($0)] }) - mean(f.pts(x, 0.43...0.50).map { f.L[at($0)] })
    }
    let circles = clamp((side(0.24...0.40) + side(0.60...0.76)) / 2 * 5)

    return [
      "face": true,
      "redness": redness.rounded(),
      "evenness": evenness.rounded(),
      "spots": spots.rounded(),
      "shine": shine.rounded(),
      "circles": circles.rounded(),
      "light": clamp(mean(skin.map { f.L[at($0)] })).rounded(),
    ]
  }

  /// The photo the right way up, no bigger than `maxSide`.
  private static func upright(_ image: UIImage, maxSide: CGFloat) -> CGImage? {
    let scale = min(1, maxSide / max(image.size.width, image.size.height))
    let size = CGSize(width: image.size.width * scale, height: image.size.height * scale)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    return UIGraphicsImageRenderer(size: size, format: format).image { _ in
      image.draw(in: CGRect(origin: .zero, size: size))
    }.cgImage
  }
}
