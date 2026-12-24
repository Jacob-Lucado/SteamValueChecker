#!/bin/bash
# A quick look at the themes: home and the settings page of the Game Junkies app in a few of them, on a phone and a small screen.
set -u; mkdir -p shots; A=com.lucado.gamejunkies; M=$A/com.lucado.svc.MainActivity; CK=$(cat /tmp/gj-cookie)
adb install -r -g app/build/outputs/apk/junkies/debug/app-junkies-debug.apk >/dev/null; adb logcat -c; adb shell settings put global window_animation_scale 0
look() { adb shell am force-stop $A; adb shell am start -W -n $M --es look $1 --es base http://10.0.2.2:3001 --es cookie "svc_session=$CK\;expires=Fri,\ 31\ Dec\ 2027\ 23:59:59\ GMT\;domain=10.0.2.2\;path=/" >/dev/null; sleep 9; adb exec-out screencap -p > shots/l-$1$2.png; }
settings() { adb shell am start -n $M --es show page/settings >/dev/null 2>&1; sleep 4; adb shell input swipe 500 1500 500 700 300; sleep 2; adb exec-out screencap -p > shots/l-$1-settings.png; }
look road ""; settings road; look snow ""; settings snow; look crt ""; look woods ""; look desk ""; look midnight ""
adb shell settings put system font_scale 1.3; adb shell wm size 720x1280; adb shell wm density 320; look lava -small; settings small
adb logcat -d -s AndroidRuntime:E | tee shots/crashes.txt; ! grep -q "$A" shots/crashes.txt
