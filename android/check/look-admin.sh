#!/bin/bash
# The owner's desk app: every screen, a real notification while on duty, a small phone and the build that gets installed.
set -u; mkdir -p shots; A=com.lucado.admin; M=$A/com.lucado.svc.MainActivity; CK=$(cat /tmp/gj-cookie)
adb install -r -g app/build/outputs/apk/admin/debug/app-admin-debug.apk >/dev/null; adb logcat -c; adb shell settings put global window_animation_scale 0
adb shell am start -W -n $M >/dev/null; sleep 6; adb exec-out screencap -p > shots/d00-welcome.png; adb shell am force-stop $A
start() { adb shell am start -W -n $M --es base http://10.0.2.2:3001 --es cookie "svc_session=$CK\;expires=Fri,\ 31\ Dec\ 2027\ 23:59:59\ GMT\;domain=10.0.2.2\;path=/" >/dev/null; sleep ${1:-8}; }
shot() { adb exec-out screencap -p > "shots/d$1.png"; }
go() { adb shell am start -n $M --es show "$1" >/dev/null 2>&1; sleep ${3:-4}; shot "$2"; }
start; shot 01-waiting; adb shell cmd statusbar expand-notifications; sleep 2; shot 02-first-ring; adb shell cmd statusbar collapse; sleep 1
i=10; for x in live/1 ticket/1 ticket/2 idea/1 team/general All Team Status page/reports page/giveaways page/errors page/settings page/appeals; do go "$x" "$i-${x//\//-}" 4; i=$((i+1)); done
go live/1 30-live 4; adb shell input tap 400 $(( $(adb shell wm size | sed 's/.*x//;q' | tr -d '\r') - 170 )); sleep 1; adb shell input text "On%sit"; sleep 1; shot 31-typing
adb shell am start -n $M --es show Inbox >/dev/null; sleep 3; adb shell input tap 960 330; sleep 5; shot 32-duty; adb shell dumpsys activity services $A | grep -m1 "isForeground" > shots/d-duty.txt
adb shell input keyevent HOME; sleep 2; curl -s -X POST http://127.0.0.1:3001/api/public/live/send -H "Content-Type: application/json" -H "X-Requested-With: dashboard" -H "X-Chat: $(printf 'b%.0s' $(seq 40))" -d '{"body":"hello, can I talk to a person?","name":"Riley","page":"/booster"}' > shots/d-sent.txt; sleep 7; shot 33-heads-up; adb shell cmd statusbar expand-notifications; sleep 2; shot 34-ring; adb shell cmd statusbar collapse
adb shell settings put system font_scale 1.3; adb shell wm size 720x1280; adb shell wm density 320; adb shell am force-stop $A; start 8; shot 50-small; for x in live/1 ticket/1 Status page/settings; do go "$x" "51-small-${x//\//-}"; done
adb shell settings put system font_scale 1.0; adb shell wm size 2560x1600; adb shell am force-stop $A; start 8; shot 60-tablet
adb shell wm size reset; adb shell wm density reset; adb uninstall $A >/dev/null; adb install -r -g app/build/outputs/apk/admin/release/app-admin-release.apk >/dev/null; adb shell am start -W -n $M >/dev/null; sleep 6; shot 70-release; adb shell pidof $A > shots/d-pid.txt
adb logcat -d -s AndroidRuntime:E | tee shots/d-crashes.txt; ! grep -q "$A" shots/d-crashes.txt
