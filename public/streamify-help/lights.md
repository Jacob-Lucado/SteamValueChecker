# Lights

Your room takes on the colors of the song that's playing. It works with WLED strips, Philips Hue and Govee lights. It's part of the Windows app.

Open **Lights** in the app's menu, add your lights, and switch on **Lights follow the music**.

---

## Add your lights

Press **Find my lights**. Your PC and the lights have to be on the same home network.

| Lights | What to do |
|------|------|
| WLED | They show up by themselves. You can also type the address from the WLED app, like `192.168.1.40` |
| Philips Hue | When the bridge is found, press its round button, then press **Link**. Each room gets its own switch |
| Govee | First switch on **LAN Control** in the light's settings in the Govee Home app. Not every Govee light has it |

Press **Try it** next to a light to turn it pink.

## What they do

- **Use the colors of the album cover:** the two strongest colors, shared between your lights. It changes with every song.
- **Pulse with the beat:** a soft pulse with the bass, for WLED and Govee. Hue can't keep up with that, so it only changes color.
- **Glow for raids, subs, cheers and wins:** red for a raid, purple for a sub, gold for bits, and green when chat wins a game. After a few seconds the song's colors come back.

[Actions](Actions) can use your lights too, with the step **Make my lights glow**.

---

## Good to know

- The pulse never goes faster than about twice a second. Leave it off if you or your viewers are sensitive to flashing light.
- The pulse follows all the sound on your PC, the game included.
- While [name that tune](Crowd) hides a song, your lights don't change, so they can't give it away.
- When you switch it off or close Streamify, your lights go back to a warm white.
- Everything is sent straight to your lights. Hue's own website is asked where your bridge is, and nothing else leaves your network.
- A light that stopped answering may have gotten a new address. Remove it and press **Find my lights** again.
