#!/bin/bash
# Installs the app on the running emulator, walks through every screen and keeps a picture of each. Fails if the app crashes.
set -u; mkdir -p shots; A=com.lucado.svc; M=$A/.MainActivity
adb install -r -g app/build/outputs/apk/svc/debug/app-svc-debug.apk >/dev/null
adb shell settings put global window_animation_scale 0; adb logcat -c
adb shell am start -W -n $M >/dev/null; sleep 5; adb exec-out screencap -p > shots/00-welcome.png; adb shell am force-stop $A
# the sign-in from the app's side: press the button, then come back from the browser with a code
adb shell am start -W -n $M --es base http://10.0.2.2:3000 >/dev/null; sleep 4; adb shell uiautomator dump /sdcard/u.xml >/dev/null; b=$(adb shell cat /sdcard/u.xml | grep -oE 'text="Sign in through Steam"[^>]*bounds="[^"]*"' | grep -oE '[0-9]+' | tail -4 | tr '\n' ' '); set -- $b
adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); sleep 5; adb exec-out screencap -p > shots/00b-browser.png
adb shell am start -W -a android.intent.action.VIEW -d "svcapp://signed-in?code=a-code-from-the-site" >/dev/null; sleep 7; adb exec-out screencap -p > shots/00c-signed-in.png
adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb shell cat /sdcard/u.xml | grep -q "Hi, Test Player" && echo "SIGN-IN WORKS" | tee shots/signin.txt || echo "SIGN-IN FAILED" | tee shots/signin.txt
adb shell am force-stop $A
start() { adb shell am start -W -n $M --es base http://10.0.2.2:3000 --es cookie "svc_session=test\;expires=Fri,\ 31\ Dec\ 2027\ 23:59:59\ GMT\;domain=10.0.2.2\;path=/" >/dev/null; sleep ${1:-9}; }
go() { adb shell am start -n $M --es show "$1" >/dev/null 2>&1; sleep ${3:-3}; adb exec-out screencap -p > "shots/$2.png"; }
start; adb exec-out screencap -p > shots/01-home.png; adb shell input swipe 500 1600 500 500 300; sleep 2; adb exec-out screencap -p > shots/02-home-more.png
go Deals/wishlist 03-wishlist; go game/01900000-aaaa-bbbb-cccc-000000000000 04-game 5; adb shell input swipe 500 1700 500 300 300; sleep 1; adb exec-out screencap -p > shots/05-game-more.png; adb shell input swipe 500 1700 500 300 300; sleep 1; adb exec-out screencap -p > shots/06-game-end.png
i=7; for x in Deals/foryou Deals/free Deals/giveaways Deals/keyshop Deals/codes Deals/bundles Deals/plan Deals/playtests Deals/fortnite Library/games Library/next Library/stats Library/steam Library/inventory Library/canirun Social/feed Social/junkies Social/servers Social/lfg Social/now Social/calendar Social/friends You page/notifications page/alerts page/reminders page/history page/links page/chat page/faq page/tickets page/news page/status page/signins find/hades; do go "$x" "$(printf %02d $i)-${x//\//-}"; i=$((i+1)); done
# a small phone with big text, then a tablet on its side
adb shell settings put system font_scale 1.3; adb shell wm size 720x1280; adb shell wm density 320; adb shell am force-stop $A; start 7
adb exec-out screencap -p > shots/50-small-home.png; for x in Deals/wishlist Deals/keyshop Library/games You page/alerts; do go "$x" "51-small-${x//\//-}"; done; go game/01900000-aaaa-bbbb-cccc-000000000000 52-small-game 4
adb shell settings put system font_scale 1.0; adb shell wm size 2560x1600; adb shell wm density 320; adb shell am force-stop $A; start 7
adb exec-out screencap -p > shots/60-tablet-home.png; for x in Deals/wishlist Library/stats; do go "$x" "61-tablet-${x//\//-}"; done; go game/01900000-aaaa-bbbb-cccc-000000000000 62-tablet-game 4
# the shrunken build people install: does it open, sign in as far as the browser, and stay up?
adb shell wm size reset; adb shell wm density reset; adb uninstall $A >/dev/null; adb install -r -g app/build/outputs/apk/svc/release/app-svc-release.apk >/dev/null
adb shell am start -W -n $M >/dev/null; sleep 6; adb exec-out screencap -p > shots/70-release.png; adb shell am start -W -a android.intent.action.VIEW -d "svcapp://signed-in?code=not-a-real-code" >/dev/null; sleep 3; adb exec-out screencap -p > shots/71-release-badcode.png; adb shell pidof $A > shots/release-pid.txt
adb logcat -d -s AndroidRuntime:E | tee shots/crashes.txt; ! grep -q "$A" shots/crashes.txt
