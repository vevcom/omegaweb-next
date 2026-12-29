import SwiftUI
import WebKit
import Capacitor

struct CapacitorView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> CAPBridgeViewController {
        SiteViewController()
    }

    func updateUIViewController(_ viewController: CAPBridgeViewController, context: Context) {}
}

final class SiteViewController: CAPBridgeViewController {
    private var navigationDelegate: SiteNavigationDelegate?

    override func capacitorDidLoad() {
        guard let capacitorDelegate = webView?.navigationDelegate as? WebViewDelegationHandler else { return }
        navigationDelegate = SiteNavigationDelegate(capacitorDelegate)
        webView?.navigationDelegate = navigationDelegate
    }
}

/// Capacitor's own delegate shows the offline page for every page load that ends early, also one that a
/// second tap or a download took the place of. This one tells it of failed connections alone.
final class SiteNavigationDelegate: NSObject, WKNavigationDelegate {
    private let capacitorDelegate: WebViewDelegationHandler

    init(_ capacitorDelegate: WebViewDelegationHandler) {
        self.capacitorDelegate = capacitorDelegate
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        guard isConnectionFailure(error) else { return }
        capacitorDelegate.webView(webView, didFail: navigation, withError: error)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        guard isConnectionFailure(error) else { return }
        capacitorDelegate.webView(webView, didFailProvisionalNavigation: navigation, withError: error)
    }

    override func responds(to selector: Selector!) -> Bool {
        super.responds(to: selector) || capacitorDelegate.responds(to: selector)
    }

    override func forwardingTarget(for selector: Selector!) -> Any? {
        capacitorDelegate
    }

    private func isConnectionFailure(_ error: Error) -> Bool {
        let error = error as NSError
        return error.domain == NSURLErrorDomain && error.code != NSURLErrorCancelled
    }
}
