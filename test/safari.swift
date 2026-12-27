// The game in Safari's own engine, without Xcode. It has faults Chrome does not have, so run it before publishing.
// Build: swiftc -O -o /tmp/wk test/safari.swift   Run: see below. Page tests are plain JS files with top-level await.
import Cocoa
import WebKit
// wk <url> <w> <h> <outdir> <js file> : runs the js in Safari's engine at a phone size; snap(name), log(text) are available
let a = CommandLine.arguments, W = Double(a[2])!, H = Double(a[3])!
class D: NSObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
  var v: WKWebView!, started = false
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler r: @escaping (Any?, String?) -> Void) {
    if m.name == "log" { print("\(m.body)"); fflush(stdout); r(nil, nil); return }
    v.takeSnapshot(with: nil) { i, e in if let t = i?.tiffRepresentation, let b = NSBitmapImageRep(data: t) { try? b.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[4] + "/\(m.body).png")) } else { print("snap failed", e ?? "") }; r(nil, nil) }
  }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    if started { return }; started = true
    w.callAsyncJavaScript(try! String(contentsOfFile: a[5], encoding: .utf8), arguments: [:], in: nil, in: .page) { r in if case .failure(let e) = r { print("FAILED", (e as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? e) } else { print("done") }; exit(0) }
  }
}
let app = NSApplication.shared; app.setActivationPolicy(.prohibited)
let d = D(), c = WKWebViewConfiguration(); c.websiteDataStore = .nonPersistent(); c.mediaTypesRequiringUserActionForPlayback = []
c.userContentController.addScriptMessageHandler(d, contentWorld: .page, name: "snap"); c.userContentController.addScriptMessageHandler(d, contentWorld: .page, name: "log")
c.userContentController.addUserScript(WKUserScript(source: "window.snap=n=>webkit.messageHandlers.snap.postMessage(n);window.log=t=>webkit.messageHandlers.log.postMessage(String(t));addEventListener('error',e=>log('PAGE ERROR '+e.message));addEventListener('unhandledrejection',e=>log('REJECTED '+(e.reason&&e.reason.message||e.reason)));Object.defineProperty(navigator,'maxTouchPoints',{get:()=>5});window.ontouchstart=null;" + (ProcessInfo.processInfo.environment["PRE"] ?? ""), injectionTime: .atDocumentStart, forMainFrameOnly: true))
let v = WKWebView(frame: NSRect(x: 0, y: 0, width: W, height: H), configuration: c); d.v = v; v.navigationDelegate = d
v.customUserAgent = ProcessInfo.processInfo.environment["AGENT"] ?? "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1"
let s = NSSelectorFromString("_setWindowOcclusionDetectionEnabled:"); if v.responds(to: s) { v.perform(s, with: nil) }
let win = NSWindow(contentRect: NSRect(x: -4000, y: -4000, width: W, height: H), styleMask: .borderless, backing: .buffered, defer: false); win.contentView = v; win.orderBack(nil)
v.load(URLRequest(url: URL(string: a[1])!)); DispatchQueue.main.asyncAfter(deadline: .now() + 55) { print("TIMEOUT"); exit(1) }; app.run()
