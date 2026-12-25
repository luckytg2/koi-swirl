# Koi Swirl for iPhone, iPad and Apple Watch

| Folder | What it is |
| --- | --- |
| `KoiSwirl.xcodeproj` | open this in Xcode |
| `iOS` | the iPhone and iPad app: it shows the game and gives it saving, taps and pausing |
| `Web` | a copy of the web game, made by `tools/update_web.py`. Do not edit it by hand |
| `WebExtras` | the two small files that are different in the app |
| `Watch` | the Apple Watch game, written for the watch in Swift |
| `tests`, `tools` | checks, and scripts that copy the newest web game and try the apps in simulators |

It needs iOS or iPadOS 17, or watchOS 10, or newer.

## Put it on your own devices (free)

You need a Mac with Xcode (free in the Mac App Store) and an Apple Account.

1. Install Xcode and open it once. When it asks which platforms to add, tick **iOS** and **watchOS**.
2. In Xcode open **Settings > Accounts** and add your Apple Account.
3. Open `KoiSwirl.xcodeproj`. Click **KoiSwirl** at the top of the left column, then **Signing & Capabilities**. Under **Team** choose your name. Do this for both **KoiSwirl** and **KoiSwirlWatch**.
4. Connect the iPhone or iPad with a cable, unlock it and tap **Trust**.
5. On the device open **Settings > Privacy & Security > Developer Mode**, switch it on and let it restart.
6. At the top of the Xcode window pick your device and press the Play button.
7. If the device says "Untrusted Developer", open **Settings > General > VPN & Device Management** on it and trust your own account.
8. For the watch: it must be paired with that iPhone. Switch on Developer Mode in the watch's own Settings too, pick **KoiSwirlWatch** and your watch at the top of Xcode, and press Play.

With a free account the app stops opening after 7 days. Press Play in Xcode again to renew it. Your progress stays as long as you do not delete the app.

## Put it in the App Store

That needs the Apple Developer Program (a yearly fee). With it, choose **Product > Archive** in Xcode, upload, and fill in the store page.

## After a change to the web game

    python3 tools/update_web.py <folder with the web copy>

Then raise `CURRENT_PROJECT_VERSION` before the next upload to the App Store.
