import ARKit
import CoreImage
import ExpoModulesCore
import UIKit

/// Face ID style scan: ARKit face tracking (TrueDepth camera) shows the live front camera, reports how
/// far the head is turned, and saves the current frame as a photo when asked. Nothing leaves the phone;
/// no face geometry is stored, only the photos the person keeps.
public final class FaceScanModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FaceScan")

    Function("isSupported") { () -> Bool in
      ARFaceTrackingConfiguration.isSupported
    }

    View(FaceScanView.self) {
      Events("onPose")

      // A live wireframe of the face (like setting up Face ID). Drawn on screen only, never in photos.
      Prop("mesh") { (view: FaceScanView, on: Bool) in
        view.showMesh = on
      }

      AsyncFunction("capture") { (view: FaceScanView, outputPath: String) -> [String: Any] in
        try view.capture(to: outputPath)
      }

      AsyncFunction("pause") { (view: FaceScanView) in
        view.pause()
      }
    }
  }
}

public final class FaceScanView: ExpoView, ARSCNViewDelegate, ARSessionDelegate {
  private let scene = ARSCNView()
  private let onPose = EventDispatcher()
  private var lastSent: TimeInterval = 0
  private let context = CIContext()
  var showMesh = false {
    didSet { meshNode?.isHidden = !showMesh }
  }
  private var meshNode: SCNNode?

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    scene.automaticallyUpdatesLighting = true
    scene.session.delegate = self
    scene.delegate = self
    addSubview(scene)
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    scene.frame = bounds
  }

  public override func didMoveToWindow() {
    super.didMoveToWindow()
    if window != nil { start() } else { pause() }
  }

  private func start() {
    guard ARFaceTrackingConfiguration.isSupported else { return }
    let config = ARFaceTrackingConfiguration()
    config.isLightEstimationEnabled = true
    scene.session.run(config, options: [.resetTracking, .removeExistingAnchors])
  }

  func pause() {
    scene.session.pause()
  }

  /// The face mesh: ARKit's own face geometry, drawn as soft white lines that follow every expression.
  public func renderer(_ renderer: SCNSceneRenderer, nodeFor anchor: ARAnchor) -> SCNNode? {
    guard anchor is ARFaceAnchor, let device = scene.device, let geometry = ARSCNFaceGeometry(device: device) else {
      return nil
    }
    let material = geometry.firstMaterial
    material?.fillMode = .lines
    material?.lightingModel = .constant
    material?.diffuse.contents = UIColor(white: 1, alpha: 0.55)
    material?.isDoubleSided = false
    let node = SCNNode(geometry: geometry)
    node.isHidden = !showMesh
    meshNode = node
    return node
  }

  public func renderer(_ renderer: SCNSceneRenderer, didUpdate node: SCNNode, for anchor: ARAnchor) {
    guard let face = anchor as? ARFaceAnchor, let geometry = node.geometry as? ARSCNFaceGeometry else { return }
    geometry.update(from: face.geometry)
  }

  /// Head angles in degrees from the face anchor: yaw (turn), pitch (nod), roll (tilt), ~15 times a second.
  public func session(_ session: ARSession, didUpdate frame: ARFrame) {
    let now = frame.timestamp
    guard now - lastSent > 0.066 else { return }
    lastSent = now
    let face = frame.anchors.compactMap { $0 as? ARFaceAnchor }.first
    guard let face, face.isTracked else {
      onPose(["tracked": false, "yaw": 0, "pitch": 0, "roll": 0, "distance": 0, "light": 0])
      return
    }
    // The face in portrait screen space: x right, y up, z towards the person holding the phone.
    // The face's own z axis points out of the nose, so its direction gives the turn and the nod.
    let view = frame.camera.viewMatrix(for: .portrait)
    let local = simd_mul(view, face.transform)
    let m = local.columns
    let nose = simd_normalize(simd_float3(m.2.x, m.2.y, m.2.z))
    let yaw = atan2(nose.x, nose.z) * 180 / .pi
    let pitch = asin(max(-1, min(1, nose.y))) * 180 / .pi
    let roll = atan2(m.0.y, m.0.x) * 180 / .pi
    let distance = -m.3.z
    let light = frame.lightEstimate?.ambientIntensity ?? 1000
    onPose([
      "tracked": true,
      "yaw": Double(yaw),
      "pitch": Double(pitch),
      "roll": Double(roll),
      "distance": Double(distance),
      "light": Double(light),
    ])
  }

  /// Saves the camera's current frame, upright and mirrored like the preview, as a JPEG.
  func capture(to outputPath: String) throws -> [String: Any] {
    guard let frame = scene.session.currentFrame else {
      throw Exception(name: "ERR_NO_FRAME", description: "The camera isn’t ready yet.")
    }
    let image = CIImage(cvPixelBuffer: frame.capturedImage).oriented(.leftMirrored)
    guard let cg = context.createCGImage(image, from: image.extent) else {
      throw Exception(name: "ERR_IMAGE", description: "Couldn’t take the photo.")
    }
    guard let data = UIImage(cgImage: cg).jpegData(compressionQuality: 0.9) else {
      throw Exception(name: "ERR_IMAGE", description: "Couldn’t save the photo.")
    }
    let url = URL(fileURLWithPath: outputPath + ".jpg")
    try data.write(to: url, options: .atomic)
    return ["uri": url.absoluteString, "width": cg.width, "height": cg.height]
  }
}
