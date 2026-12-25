#!/bin/bash
# Uses the app like a person with bad luck: every page while the site is down, slow, empty or half-broken, thousands of random taps, turning the phone, and coming back later.
set -u; F=$1; mkdir -p shots; R=shots/use.txt; : > $R
if [ $F = junkies ]; then A=com.lucado.gamejunkies; CK=$(cat /tmp/gj-cookie); node check/chaos.mjs 3001 3002 >/dev/null & P="Discover Squads Messages You u/mothwing messages/mothwing game/1145360 post/1 write find/hades shelf/ trophies/ crews/the-backlog-boys page/crews page/runs page/rate page/week page/alerts page/settings page/name page/saved page/radio"
else A=com.lucado.svc; CK=test; node check/chaos.mjs 3000 3002 >/dev/null & P="Home game/01900000-aaaa-bbbb-cccc-000000000000 Deals/wishlist Deals/foryou Deals/free Deals/giveaways Deals/keyshop Deals/codes Deals/bundles Deals/plan Deals/playtests Deals/fortnite Library/games Library/next Library/stats Library/steam Library/inventory Library/canirun Social/feed Social/junkies Social/servers Social/lfg Social/now Social/calendar Social/friends You page/notifications page/alerts page/reminders page/history page/links page/chat page/faq page/tickets page/news page/status page/signins find/hades"; fi
C=$!; M=$A/com.lucado.svc.MainActivity
adb install -r -g app/build/outputs/apk/$F/debug/app-$F-debug.apk >/dev/null; adb shell settings put global window_animation_scale 0; adb logcat -c; adb logcat -v brief AndroidRuntime:E ActivityManager:E '*:S' > shots/raw.txt & L=$!
mode() { curl -s "http://127.0.0.1:3002/__mode?m=$1" >/dev/null; NOW=$1; }
start() { adb shell am start -W -n $M --es base http://10.0.2.2:3002 --es cookie "svc_session=$CK\;expires=Fri,\ 31\ Dec\ 2027\ 23:59:59\ GMT\;domain=10.0.2.2\;path=/" >/dev/null; sleep 6; }
crashed() { n=$(grep -c "FATAL EXCEPTION\|ANR in $A" shots/raw.txt); if [ $n -gt ${SEEN:-0} ]; then SEEN=$n; echo "CRASH ($NOW) $1: $(grep -A14 'FATAL EXCEPTION\|ANR in' shots/raw.txt | tail -14 | grep -E 'Exception|Error|ANR|com.lucado' | head -4 | cut -c1-260 | tr '\n' ' ')" >> $R; start; fi; }
for m in fail empty odd twice long drop slow; do
  mode $m; adb shell am force-stop $A; adb shell run-as $A rm -rf files/pages; start; i=0
  for x in $P; do adb shell am start -n $M --es show "$x" >/dev/null 2>&1; [ $m = slow ] && sleep 2 || sleep 1.6; adb exec-out screencap -p > "shots/$m-$(printf %02d $i)-${x//\//-}.png"; crashed "$x"; i=$((i+1)); done
done
# turned on its side, then half the size, with big letters
mode ok; adb shell am force-stop $A; start; adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 2; i=0
for x in $P; do adb shell am start -n $M --es show "$x" >/dev/null 2>&1; sleep 1.6; adb exec-out screencap -p > "shots/side-$(printf %02d $i)-${x//\//-}.png"; crashed "$x"; i=$((i+1)); done
adb shell settings put system user_rotation 0
# random taps: with everything fine, then with a site that acts up
adb shell cmd statusbar send-disable-flag statusbar-expansion; for k in $(adb shell ime list -s); do adb shell ime disable $k >/dev/null; done
for m in ok odd fail; do mode $m; adb shell am force-stop $A; start; i=0; for x in $P; do adb shell am start -n $M --es show "$x" >/dev/null 2>&1; sleep 1.3; adb shell monkey -p $A -s $((i*7+3)) --pct-syskeys 0 --pct-anyevent 0 --pct-appswitch 0 --pct-nav 0 --pct-majornav 0 --pct-touch 78 --pct-motion 22 --throttle 60 --ignore-crashes --ignore-timeouts --ignore-security-exceptions 70 >/dev/null 2>&1; [ $m = ok ] && adb exec-out screencap -p > "shots/tap-$(printf %02d $i)-${x//\//-}.png"; crashed "taps on $x"; i=$((i+1)); done; done
# Android closed it in the background: does it come back?
mode ok; adb shell am force-stop $A; start; adb shell am start -n $M --es show "$(echo $P | cut -d' ' -f3)" >/dev/null 2>&1; sleep 2; adb shell input keyevent HOME; sleep 2; adb shell am kill $A; sleep 1; adb shell am start -W -n $M >/dev/null; sleep 4; adb exec-out screencap -p > shots/zz-back.png; crashed "coming back"
kill $L $C; echo done >> $R; cat $R; ls shots | wc -l
