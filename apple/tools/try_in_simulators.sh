#!/bin/bash
# Builds both apps, plays them in Apple's simulators and saves pictures. Runs on a Mac with Xcode.
#   bash tools/try_in_simulators.sh <folder for the pictures>
out=$1; dd=$out/../dd; log=$out/log.txt; app=com.luckytg2.koiswirl; bad=0
mkdir -p "$out"
build() { # scheme, configuration, destination, extra settings
  local scheme=$1 conf=$2 dest=$3; shift 3
  xcodebuild -project KoiSwirl.xcodeproj -scheme "$scheme" -configuration "$conf" -destination "$dest" -derivedDataPath "$dd" CODE_SIGNING_ALLOWED=NO "$@" build > /tmp/build.txt 2>&1
  local r=$?; echo "== build $scheme $conf $dest $*: exit $r" >> "$log"; grep -E "error:|warning:" /tmp/build.txt | sort -u | head -40 >> "$log"
  [ $r = 0 ] || { bad=1; tail -15 /tmp/build.txt >> "$log"; }; return $r; }
make() { # name, device type, platform: creates and starts a simulator, prints its id
  local rt id; rt=$(xcrun simctl list runtimes -j | python3 -c "import json,sys;r=[x for x in json.load(sys.stdin)['runtimes'] if x['platform']=='$3' and x['isAvailable']];print(r[-1]['identifier'])")
  id=$(xcrun simctl create "$1" "$2" "$rt"); xcrun simctl bootstatus "$id" -b >/dev/null 2>&1; echo "== $1: $2, $rt" >> "$log"; echo "$id"; }
shot() { xcrun simctl io "$1" screenshot --type=jpeg "$out/$2.jpg" >/dev/null 2>&1 || echo "no picture $2" >> "$log"; }
xcrun simctl list devicetypes | grep -E "iPhone 17|iPad (Pro|mini)|Watch (Series 11|Ultra|SE)" >> "$log"

PLAY='setTimeout(()=>{closePanel(true);start(null);let n=0;setInterval(()=>{if(G.mode==="play"&&wouldCatch()&&++n%4===0)leave()},30)},6000);"ok"'
LEVELS='setTimeout(()=>{openPanel("levelPanel")},6000);"ok"'
try_ios() { # simulator id, prefix
  local id=$1 n=$2
  xcrun simctl install "$id" "$dd/Build/Products/Debug-iphonesimulator/KoiSwirl.app"
  xcrun simctl launch "$id" $app >> "$log"; sleep 14; shot "$id" "$n-1-first"; xcrun simctl terminate "$id" $app
  SIMCTL_CHILD_KOI_SCRIPT=$PLAY xcrun simctl launch "$id" $app >/dev/null; sleep 22; shot "$id" "$n-2-play"; sleep 12; shot "$id" "$n-3-play"
  xcrun simctl terminate "$id" $app
  SIMCTL_CHILD_KOI_SCRIPT=$LEVELS xcrun simctl launch "$id" $app >/dev/null; sleep 12; shot "$id" "$n-4-levels"; xcrun simctl terminate "$id" $app
  echo "saved game: $(cut -c1-420 "$(xcrun simctl get_app_container "$id" $app data)/Library/Application Support/koi-swirl-save.json")" >> "$log" 2>&1
}
if build KoiSwirl Debug "generic/platform=iOS Simulator"; then
  ls -d "$dd"/Build/Products/Debug-iphonesimulator/KoiSwirl.app/{Web,Watch/*} >> "$log" 2>&1
  phone=$(make phone "iPhone 17 Pro" iOS); try_ios "$phone" iphone
  pad=$(make pad "iPad Pro 13-inch (M5)" iOS); try_ios "$pad" ipad
  if build KoiSwirl Debug "generic/platform=iOS Simulator" INFOPLIST_KEY_UISupportedInterfaceOrientations_iPhone=UIInterfaceOrientationLandscapeRight; then try_ios "$phone" iphone-wide; fi
  xcrun simctl shutdown "$phone"; xcrun simctl shutdown "$pad"
fi
if build KoiSwirlWatch Debug "generic/platform=watchOS Simulator"; then
  for w in "watch-small|Apple Watch SE 3 (40mm)" "watch-big|Apple Watch Ultra 3 (49mm)"; do
    n=${w%%|*}; id=$(make "$n" "${w#*|}" watchOS)
    xcrun simctl install "$id" "$dd/Build/Products/Debug-watchsimulator/KoiSwirlWatch.app"
    xcrun simctl launch "$id" $app.watchkitapp >> "$log"; sleep 8; shot "$id" "$n-1-title"; xcrun simctl terminate "$id" $app.watchkitapp
    SIMCTL_CHILD_KOI_DEMO=play xcrun simctl launch "$id" $app.watchkitapp >/dev/null
    for i in 2 3 4 5; do sleep 7; shot "$id" "$n-$i-play"; done
    xcrun simctl shutdown "$id"
  done
fi
# The finished versions, for real devices (without a signature: that needs an Apple account).
build KoiSwirl Release "generic/platform=iOS"
du -sh "$dd/Build/Products/Release-iphoneos/KoiSwirl.app" >> "$log" 2>&1
exit $bad
