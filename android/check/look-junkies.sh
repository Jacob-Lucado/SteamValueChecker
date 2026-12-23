#!/bin/bash
# The same walk for the Game Junkies app: every screen, a small phone, a tablet and the build people install.
set -u; mkdir -p shots; A=com.lucado.gamejunkies; M=$A/com.lucado.svc.MainActivity; CK=$(cat /tmp/gj-cookie)
adb install -r -g app/build/outputs/apk/junkies/debug/app-junkies-debug.apk >/dev/null; adb logcat -c; adb shell settings put global window_animation_scale 0
adb shell am start -W -n $M >/dev/null; sleep 6; adb exec-out screencap -p > shots/g00-welcome.png; adb shell am force-stop $A
start() { adb shell am start -W -n $M --es base http://10.0.2.2:3001 --es cookie "svc_session=$CK\;expires=Fri,\ 31\ Dec\ 2027\ 23:59:59\ GMT\;domain=10.0.2.2\;path=/" >/dev/null; sleep ${1:-9}; }
go() { adb shell am start -n $M --es show "$1" >/dev/null 2>&1; sleep ${3:-4}; adb exec-out screencap -p > "shots/g$2.png"; }
down() { adb shell input swipe 500 1800 500 500 350; sleep 2; adb exec-out screencap -p > "shots/g$1.png"; }
start; adb exec-out screencap -p > shots/g01-home.png; down 02-home-more; down 03-home-more2
i=10; for x in Discover Squads Messages You u/mothwing messages/mothwing game/1145360 post/1 write find/hades shelf/ trophies/ crews/the-backlog-boys page/crews page/runs page/rate page/week page/alerts page/settings page/name page/saved page/radio; do go "$x" "$i-${x//\//-}" 5; i=$((i+1)); done
go u/mothwing 40-person; down 41-person2; down 42-person3; go You 43-you; down 44-you2; go game/1145360 45-game; down 46-game2; go Discover 47-discover; down 48-discover2
adb shell settings put system font_scale 1.3; adb shell wm size 720x1280; adb shell wm density 320; adb shell am force-stop $A; start 8; adb exec-out screencap -p > shots/g50-small.png; for x in Squads u/mothwing game/1145360 write; do go "$x" "51-small-${x//\//-}"; done
adb shell settings put system font_scale 1.0; adb shell wm size 2560x1600; adb shell am force-stop $A; start 8; adb exec-out screencap -p > shots/g60-tablet.png; go u/mothwing 61-tablet-person
adb shell wm size reset; adb shell wm density reset; adb uninstall $A >/dev/null; adb install -r -g app/build/outputs/apk/junkies/release/app-junkies-release.apk >/dev/null; adb shell am start -W -n $M >/dev/null; sleep 6; adb exec-out screencap -p > shots/g70-release.png; adb shell pidof $A > shots/g-pid.txt
adb logcat -d -s AndroidRuntime:E | tee shots/g-crashes.txt; ! grep -q "$A" shots/g-crashes.txt
