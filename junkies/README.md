# Game Junkies

The social network for people who can't stop playing. Live at https://steamvaluechecker.com/junkies

Link Steam and your shelves, trophies, playtime and 100% clears fill themselves in. You only fix what it got wrong.

- **Timeline:** posts, replies, reposts, quotes, polls, pictures, YouTube clips, hashtags, mentions, saved posts and messages
- **Your page:** skins (or wear a game you own), a mood, a song, a Top 8, blurbs and a comment wall
- **From Steam:** shelves that sort themselves, a trophy case, levels, a year of playing, and games to rate
- **Runs:** pick a game and a date, and Steam keeps score
- **Deals:** your wishlist, picks for you, free games, bundles, keys and what your library is worth, plus a Prices tab on every game
- **Squads:** find people for a game, now or at a set time
- **Tonight:** pick who's around and get a game everyone owns, with the reason why
- **Cups:** tournaments for 4 to 32 players or teams, with a bracket that draws itself
- **Recaps:** gaming sessions from Lucado Booster and music from Streamify, posted as cards
- **Crews:** groups with their own timeline, mods, and the games members share
- **Your year in games:** the whole year as a story, with a poster at the end (`/junkies/year`)
- **Your week and stickers:** a Sunday recap to share, and badges you earn by playing
- **Arcade:** a rap sheet, your top nine, a taste match and a daily guessing game
- **Admin panel:** reports, people, posts, the daily game, switches and blocked words

## What's here

| Folder | What it does |
| --- | --- |
| `server/store.js` | Tables, the shelf rules, the timeline, and Steam's store data |
| `server/routes.js` | The API, including the admin panel's |
| `server/pages.js` | Serves the site and gives every link its own title and picture |
| `web/` | The site itself. Plain JavaScript and CSS, no build step |

It runs inside Steam Value Checker, which hands it accounts, Steam links and the community feed. It can't run on its own yet.

Made by [Jacob Lucado](https://x.com/intent/follow?screen_name=twit_user69).
