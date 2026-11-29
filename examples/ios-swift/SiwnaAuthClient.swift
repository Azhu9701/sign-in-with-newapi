import AuthenticationServices
import Foundation

final class SiwnaAuthClient: NSObject {
    func startAuthorize(
        authorizationEndpoint: String,
        app: String,
        callbackScheme: String,
        state: String,
        presentationAnchor: ASWebAuthenticationPresentationContextProviding,
        completion: @escaping (Result<URL, Error>) -> Void
    ) {
        var comps = URLComponents(string: authorizationEndpoint)!
        comps.queryItems = [
            URLQueryItem(name: "app", value: app),
            URLQueryItem(name: "redirect_uri", value: "\(callbackScheme)://siwna/callback"),
            URLQueryItem(name: "state", value: state)
        ]
        let session = ASWebAuthenticationSession(url: comps.url!, callbackURLScheme: callbackScheme) { url, error in
            if let error = error { completion(.failure(error)); return }
            guard let url = url else { return }
            completion(.success(url))
        }
        session.presentationContextProvider = presentationAnchor
        session.start()
    }
}
