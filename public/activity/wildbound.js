// Wildbound: a retro critter-catching adventure, drawn pixel by pixel on a canvas. The world comes from the game's seed,
// so everyone walks the same map and sees each other wandering it. Wild battles run right here in the browser; when the
// Showdown starts, the server referees and this file just shows the battle and sends your picks.
import { SPECIES, TYPES, MOVES, STARTERS, MAX_TEAM, BIOMES, TOWNS, TILE, T, SOLID, WILD_TILE, makeWorld, biomeAt, encounter, critter, stats, movesAt, learnsAt, useMove, first, bestMove, catchChance, xpNeed, xpFrom } from "./wildworld.js";
import { useMenu } from "./gamemenu.js";

const STEP_MS = 165, VIEW_TILES = 21;
const nm = c => c.nick || SPECIES[c.s].name;
const maxHp = c => stats(c.s, c.lv).hp;
const hash = s => { let x = 2166136261; for (const ch of String(s)) x = Math.imul(x ^ ch.charCodeAt(0), 16777619); return x >>> 0; };
const sleep = ms => new Promise(r => setTimeout(r, ms));


// ---------- the art packs ----------
// Everything in the world comes from one atlas cut out of the Pixel Crawler and Pixel Art Top Down packs: ground
// textures, trees, rocks, houses, props, the campfire and the people. Each frame is [x, y, w, h, anchorX, anchorY],
// where the anchor is the spot that stands on the ground.
const ART = {"frames":{"house_wood":[0,0,128,133,64.0,133],"house_teal":[129,0,128,133,64.0,133],"house_log":[258,0,128,133,64.0,133],"bl_jaws":[387,0,109,127,54.5,127],"bl_spike":[497,0,156,123,78.0,123],"bl_bones":[654,0,137,114,68.5,114],"tree_green":[792,0,48,96,24.0,96],"tree_lime":[841,0,48,96,24.0,96],"tree_bare":[890,0,48,96,24.0,96],"tree_ice":[939,0,48,96,24.0,96],"tree_red":[0,134,48,96,24.0,96],"tree_gold":[49,134,48,96,24.0,96],"f_fireplace":[98,134,46,95,23.0,95],"bl_tentacle":[145,134,98,93,49.0,93],"pillar":[244,134,32,77,16.0,77],"pine_teal":[277,134,37,76,18.5,76],"pine_dark":[315,134,37,76,18.5,76],"pine_green":[353,134,37,76,18.5,76],"statue":[391,134,37,72,18.5,72],"bl_meat":[429,134,74,69,37.0,69],"c_mossbark_die0":[504,134,63,62,31.5,62],"c_mossbark_die1":[568,134,63,62,31.5,62],"c_mossbark_die2":[632,134,63,62,31.5,62],"c_mossbark_die3":[696,134,63,62,31.5,62],"c_mossbark_die4":[760,134,63,62,31.5,62],"c_mossbark_die5":[824,134,63,62,31.5,62],"c_cinderbark_die0":[888,134,63,62,31.5,62],"c_cinderbark_die1":[952,134,63,62,31.5,62],"c_cinderbark_die2":[0,231,63,62,31.5,62],"c_cinderbark_die3":[64,231,63,62,31.5,62],"c_cinderbark_die4":[128,231,63,62,31.5,62],"c_cinderbark_die5":[192,231,63,62,31.5,62],"c_crystbark_die0":[256,231,63,62,31.5,62],"c_crystbark_die1":[320,231,63,62,31.5,62],"c_crystbark_die2":[384,231,63,62,31.5,62],"c_crystbark_die3":[448,231,63,62,31.5,62],"c_crystbark_die4":[512,231,63,62,31.5,62],"c_crystbark_die5":[576,231,63,62,31.5,62],"c_tidebark_die0":[640,231,63,62,31.5,62],"c_tidebark_die1":[704,231,63,62,31.5,62],"c_tidebark_die2":[768,231,63,62,31.5,62],"c_tidebark_die3":[832,231,63,62,31.5,62],"c_tidebark_die4":[896,231,63,62,31.5,62],"c_tidebark_die5":[960,231,63,62,31.5,62],"bl_eyes":[0,294,45,62,22.5,62],"bl_rock":[46,294,66,60,33.0,60],"sv_red2":[113,294,56,59,28.0,59],"sv_green2":[170,294,56,59,28.0,59],"sv_blue2":[227,294,56,59,28.0,59],"pillar_broken":[284,294,32,57,16.0,57],"c_mossbark_side0":[317,294,41,57,20.5,57],"c_mossbark_side1":[359,294,41,57,20.5,57],"c_mossbark_side2":[401,294,41,57,20.5,57],"c_mossbark_side3":[443,294,41,57,20.5,57],"c_mossbark_side4":[485,294,41,57,20.5,57],"c_mossbark_side5":[527,294,41,57,20.5,57],"c_mossbark_side6":[569,294,41,57,20.5,57],"c_mossbark_side7":[611,294,41,57,20.5,57],"c_cinderbark_side0":[653,294,41,57,20.5,57],"c_cinderbark_side1":[695,294,41,57,20.5,57],"c_cinderbark_side2":[737,294,41,57,20.5,57],"c_cinderbark_side3":[779,294,41,57,20.5,57],"c_cinderbark_side4":[821,294,41,57,20.5,57],"c_cinderbark_side5":[863,294,41,57,20.5,57],"c_cinderbark_side6":[905,294,41,57,20.5,57],"c_cinderbark_side7":[947,294,41,57,20.5,57],"c_crystbark_side0":[0,357,41,57,20.5,57],"c_crystbark_side1":[42,357,41,57,20.5,57],"c_crystbark_side2":[84,357,41,57,20.5,57],"c_crystbark_side3":[126,357,41,57,20.5,57],"c_crystbark_side4":[168,357,41,57,20.5,57],"c_crystbark_side5":[210,357,41,57,20.5,57],"c_crystbark_side6":[252,357,41,57,20.5,57],"c_crystbark_side7":[294,357,41,57,20.5,57],"c_tidebark_side0":[336,357,41,57,20.5,57],"c_tidebark_side1":[378,357,41,57,20.5,57],"c_tidebark_side2":[420,357,41,57,20.5,57],"c_tidebark_side3":[462,357,41,57,20.5,57],"c_tidebark_side4":[504,357,41,57,20.5,57],"c_tidebark_side5":[546,357,41,57,20.5,57],"c_tidebark_side6":[588,357,41,57,20.5,57],"c_tidebark_side7":[630,357,41,57,20.5,57],"bl_eye":[672,357,51,56,25.5,56],"bl_ruin":[724,357,64,55,32.0,55],"sv_red":[789,357,67,54,33.5,54],"sv_green":[857,357,67,54,33.5,54],"sv_blue":[925,357,67,54,33.5,54],"c_mossbark_atk0":[0,415,41,53,20.5,53],"c_mossbark_atk1":[42,415,41,53,20.5,53],"c_mossbark_atk2":[84,415,41,53,20.5,53],"c_mossbark_atk3":[126,415,41,53,20.5,53],"c_mossbark_atk4":[168,415,41,53,20.5,53],"c_mossbark_atk5":[210,415,41,53,20.5,53],"c_mossbark_hurt0":[252,415,45,53,22.5,53],"c_mossbark_hurt1":[298,415,45,53,22.5,53],"c_mossbark_hurt2":[344,415,45,53,22.5,53],"c_mossbark_hurt3":[390,415,45,53,22.5,53],"c_cinderbark_atk0":[436,415,41,53,20.5,53],"c_cinderbark_atk1":[478,415,41,53,20.5,53],"c_cinderbark_atk2":[520,415,41,53,20.5,53],"c_cinderbark_atk3":[562,415,41,53,20.5,53],"c_cinderbark_atk4":[604,415,41,53,20.5,53],"c_cinderbark_atk5":[646,415,41,53,20.5,53],"c_cinderbark_hurt0":[688,415,45,53,22.5,53],"c_cinderbark_hurt1":[734,415,45,53,22.5,53],"c_cinderbark_hurt2":[780,415,45,53,22.5,53],"c_cinderbark_hurt3":[826,415,45,53,22.5,53],"c_crystbark_atk0":[872,415,41,53,20.5,53],"c_crystbark_atk1":[914,415,41,53,20.5,53],"c_crystbark_atk2":[956,415,41,53,20.5,53],"c_crystbark_atk3":[0,469,41,53,20.5,53],"c_crystbark_atk4":[42,469,41,53,20.5,53],"c_crystbark_atk5":[84,469,41,53,20.5,53],"c_crystbark_hurt0":[126,469,45,53,22.5,53],"c_crystbark_hurt1":[172,469,45,53,22.5,53],"c_crystbark_hurt2":[218,469,45,53,22.5,53],"c_crystbark_hurt3":[264,469,45,53,22.5,53],"c_tidebark_atk0":[310,469,41,53,20.5,53],"c_tidebark_atk1":[352,469,41,53,20.5,53],"c_tidebark_atk2":[394,469,41,53,20.5,53],"c_tidebark_atk3":[436,469,41,53,20.5,53],"c_tidebark_atk4":[478,469,41,53,20.5,53],"c_tidebark_atk5":[520,469,41,53,20.5,53],"c_tidebark_hurt0":[562,469,45,53,22.5,53],"c_tidebark_hurt1":[608,469,45,53,22.5,53],"c_tidebark_hurt2":[654,469,45,53,22.5,53],"c_tidebark_hurt3":[700,469,45,53,22.5,53],"runestone":[746,469,26,52,13.0,52],"f_bed":[773,469,30,52,15.0,52],"chest_open":[804,469,32,49,16.0,49],"well":[837,469,55,49,27.5,49],"wall_plaster0":[893,469,16,48,0,0],"wall_plaster1":[910,469,16,48,0,0],"wall_planks0":[927,469,16,48,0,0],"wall_planks1":[944,469,16,48,0,0],"wall_stone0":[961,469,16,48,0,0],"wall_stone1":[978,469,16,48,0,0],"wall_log0":[995,469,16,48,0,0],"wall_log1":[0,523,16,48,0,0],"f_stove":[17,523,24,48,12.0,48],"arch":[42,523,32,48,16.0,48],"f_bookcase":[75,523,46,47,23.0,47],"c_gnashra_atk0":[122,523,52,47,26.0,47],"c_gnashra_atk1":[175,523,52,47,26.0,47],"c_gnashra_atk2":[228,523,52,47,26.0,47],"c_gnashra_atk3":[281,523,52,47,26.0,47],"c_gnashra_atk4":[334,523,52,47,26.0,47],"c_gnashra_atk5":[387,523,52,47,26.0,47],"c_rimegnash_atk0":[440,523,52,47,26.0,47],"c_rimegnash_atk1":[493,523,52,47,26.0,47],"c_rimegnash_atk2":[546,523,52,47,26.0,47],"c_rimegnash_atk3":[599,523,52,47,26.0,47],"c_rimegnash_atk4":[652,523,52,47,26.0,47],"c_rimegnash_atk5":[705,523,52,47,26.0,47],"crates":[758,523,32,46,16.0,46],"f_clock":[791,523,21,46,10.5,46],"f_door":[813,523,34,45,17.0,45],"c_snapjaw_atk0":[848,523,53,44,26.5,44],"c_snapjaw_atk1":[902,523,53,44,26.5,44],"c_snapjaw_atk2":[956,523,53,44,26.5,44],"c_snapjaw_atk3":[0,572,53,44,26.5,44],"c_snapjaw_atk4":[54,572,53,44,26.5,44],"c_snapjaw_atk5":[108,572,53,44,26.5,44],"c_thornjaw_atk0":[162,572,53,44,26.5,44],"c_thornjaw_atk1":[216,572,53,44,26.5,44],"c_thornjaw_atk2":[270,572,53,44,26.5,44],"c_thornjaw_atk3":[324,572,53,44,26.5,44],"c_thornjaw_atk4":[378,572,53,44,26.5,44],"c_thornjaw_atk5":[432,572,53,44,26.5,44],"c_frostjaw_atk0":[486,572,53,44,26.5,44],"c_frostjaw_atk1":[540,572,53,44,26.5,44],"c_frostjaw_atk2":[594,572,53,44,26.5,44],"c_frostjaw_atk3":[648,572,53,44,26.5,44],"c_frostjaw_atk4":[702,572,53,44,26.5,44],"c_frostjaw_atk5":[756,572,53,44,26.5,44],"bigbush0":[810,572,43,43,21.5,43],"bigbush1":[854,572,43,43,21.5,43],"bigbush2":[898,572,43,43,21.5,43],"bigbush3":[942,572,43,43,21.5,43],"rock_big":[986,572,28,43,14.0,43],"rock_gbig":[0,617,28,43,14.0,43],"c_bulbub_atk0":[29,617,57,43,28.5,43],"c_bulbub_atk1":[87,617,57,43,28.5,43],"c_bulbub_atk2":[145,617,57,43,28.5,43],"c_bulbub_atk3":[203,617,57,43,28.5,43],"c_bulbub_atk4":[261,617,57,43,28.5,43],"c_bulbub_atk5":[319,617,57,43,28.5,43],"c_voltbulb_atk0":[377,617,57,43,28.5,43],"c_voltbulb_atk1":[435,617,57,43,28.5,43],"c_voltbulb_atk2":[493,617,57,43,28.5,43],"c_voltbulb_atk3":[551,617,57,43,28.5,43],"c_voltbulb_atk4":[609,617,57,43,28.5,43],"c_voltbulb_atk5":[667,617,57,43,28.5,43],"c_emberbulb_atk0":[725,617,57,43,28.5,43],"c_emberbulb_atk1":[783,617,57,43,28.5,43],"c_emberbulb_atk2":[841,617,57,43,28.5,43],"c_emberbulb_atk3":[899,617,57,43,28.5,43],"c_emberbulb_atk4":[957,617,57,43,28.5,43],"c_emberbulb_atk5":[0,661,57,43,28.5,43],"bigrock":[58,661,57,42,28.5,42],"bench":[116,661,56,41,28.0,41],"c_gnashra_die0":[173,661,46,41,23.0,41],"c_gnashra_die1":[220,661,46,41,23.0,41],"c_gnashra_die2":[267,661,46,41,23.0,41],"c_gnashra_die3":[314,661,46,41,23.0,41],"c_gnashra_die4":[361,661,46,41,23.0,41],"c_gnashra_die5":[408,661,46,41,23.0,41],"c_rimegnash_die0":[455,661,46,41,23.0,41],"c_rimegnash_die1":[502,661,46,41,23.0,41],"c_rimegnash_die2":[549,661,46,41,23.0,41],"c_rimegnash_die3":[596,661,46,41,23.0,41],"c_rimegnash_die4":[643,661,46,41,23.0,41],"c_rimegnash_die5":[690,661,46,41,23.0,41],"c_snapjaw_die0":[737,661,46,40,23.0,40],"c_snapjaw_die1":[784,661,46,40,23.0,40],"c_snapjaw_die2":[831,661,46,40,23.0,40],"c_snapjaw_die3":[878,661,46,40,23.0,40],"c_snapjaw_die4":[925,661,46,40,23.0,40],"c_snapjaw_die5":[972,661,46,40,23.0,40],"c_thornjaw_die0":[0,705,46,40,23.0,40],"c_thornjaw_die1":[47,705,46,40,23.0,40],"c_thornjaw_die2":[94,705,46,40,23.0,40],"c_thornjaw_die3":[141,705,46,40,23.0,40],"c_thornjaw_die4":[188,705,46,40,23.0,40],"c_thornjaw_die5":[235,705,46,40,23.0,40],"c_frostjaw_die0":[282,705,46,40,23.0,40],"c_frostjaw_die1":[329,705,46,40,23.0,40],"c_frostjaw_die2":[376,705,46,40,23.0,40],"c_frostjaw_die3":[423,705,46,40,23.0,40],"c_frostjaw_die4":[470,705,46,40,23.0,40],"c_frostjaw_die5":[517,705,46,40,23.0,40],"crate":[564,705,26,39,13.0,39],"c_bulbub_hurt0":[591,705,37,39,18.5,39],"c_bulbub_hurt1":[629,705,37,39,18.5,39],"c_bulbub_hurt2":[667,705,37,39,18.5,39],"c_bulbub_hurt3":[705,705,37,39,18.5,39],"c_bulbub_die0":[743,705,46,39,23.0,39],"c_bulbub_die1":[790,705,46,39,23.0,39],"c_bulbub_die2":[837,705,46,39,23.0,39],"c_bulbub_die3":[884,705,46,39,23.0,39],"c_bulbub_die4":[931,705,46,39,23.0,39],"c_bulbub_die5":[978,705,46,39,23.0,39],"c_voltbulb_hurt0":[0,746,37,39,18.5,39],"c_voltbulb_hurt1":[38,746,37,39,18.5,39],"c_voltbulb_hurt2":[76,746,37,39,18.5,39],"c_voltbulb_hurt3":[114,746,37,39,18.5,39],"c_voltbulb_die0":[152,746,46,39,23.0,39],"c_voltbulb_die1":[199,746,46,39,23.0,39],"c_voltbulb_die2":[246,746,46,39,23.0,39],"c_voltbulb_die3":[293,746,46,39,23.0,39],"c_voltbulb_die4":[340,746,46,39,23.0,39],"c_voltbulb_die5":[387,746,46,39,23.0,39],"c_emberbulb_hurt0":[434,746,37,39,18.5,39],"c_emberbulb_hurt1":[472,746,37,39,18.5,39],"c_emberbulb_hurt2":[510,746,37,39,18.5,39],"c_emberbulb_hurt3":[548,746,37,39,18.5,39],"c_emberbulb_die0":[586,746,46,39,23.0,39],"c_emberbulb_die1":[633,746,46,39,23.0,39],"c_emberbulb_die2":[680,746,46,39,23.0,39],"c_emberbulb_die3":[727,746,46,39,23.0,39],"c_emberbulb_die4":[774,746,46,39,23.0,39],"c_emberbulb_die5":[821,746,46,39,23.0,39],"c_gnashra_side0":[868,746,33,39,16.5,39],"c_gnashra_side1":[902,746,33,39,16.5,39],"c_gnashra_side2":[936,746,33,39,16.5,39],"c_gnashra_side3":[970,746,33,39,16.5,39],"c_rimegnash_side0":[0,786,33,39,16.5,39],"c_rimegnash_side1":[34,786,33,39,16.5,39],"c_rimegnash_side2":[68,786,33,39,16.5,39],"c_rimegnash_side3":[102,786,33,39,16.5,39],"c_bulbub_side0":[136,786,34,38,17.0,38],"c_bulbub_side1":[171,786,34,38,17.0,38],"c_bulbub_side2":[206,786,34,38,17.0,38],"c_bulbub_side3":[241,786,34,38,17.0,38],"c_voltbulb_side0":[276,786,34,38,17.0,38],"c_voltbulb_side1":[311,786,34,38,17.0,38],"c_voltbulb_side2":[346,786,34,38,17.0,38],"c_voltbulb_side3":[381,786,34,38,17.0,38],"c_emberbulb_side0":[416,786,34,38,17.0,38],"c_emberbulb_side1":[451,786,34,38,17.0,38],"c_emberbulb_side2":[486,786,34,38,17.0,38],"c_emberbulb_side3":[521,786,34,38,17.0,38],"c_gnashra_hurt0":[556,786,32,38,16.0,38],"c_gnashra_hurt1":[589,786,32,38,16.0,38],"c_gnashra_hurt2":[622,786,32,38,16.0,38],"c_gnashra_hurt3":[655,786,32,38,16.0,38],"c_rimegnash_hurt0":[688,786,32,38,16.0,38],"c_rimegnash_hurt1":[721,786,32,38,16.0,38],"c_rimegnash_hurt2":[754,786,32,38,16.0,38],"c_rimegnash_hurt3":[787,786,32,38,16.0,38],"lantern":[820,786,22,37,11.0,37],"c_snapjaw_side0":[843,786,36,37,18.0,37],"c_snapjaw_side1":[880,786,36,37,18.0,37],"c_snapjaw_side2":[917,786,36,37,18.0,37],"c_snapjaw_side3":[954,786,36,37,18.0,37],"c_snapjaw_front0":[991,786,29,37,14.5,37],"c_snapjaw_front1":[0,826,29,37,14.5,37],"c_snapjaw_front2":[30,826,29,37,14.5,37],"c_snapjaw_front3":[60,826,29,37,14.5,37],"c_snapjaw_hurt0":[90,826,39,37,19.5,37],"c_snapjaw_hurt1":[130,826,39,37,19.5,37],"c_snapjaw_hurt2":[170,826,39,37,19.5,37],"c_snapjaw_hurt3":[210,826,39,37,19.5,37],"c_thornjaw_side0":[250,826,36,37,18.0,37],"c_thornjaw_side1":[287,826,36,37,18.0,37],"c_thornjaw_side2":[324,826,36,37,18.0,37],"c_thornjaw_side3":[361,826,36,37,18.0,37],"c_thornjaw_front0":[398,826,29,37,14.5,37],"c_thornjaw_front1":[428,826,29,37,14.5,37],"c_thornjaw_front2":[458,826,29,37,14.5,37],"c_thornjaw_front3":[488,826,29,37,14.5,37],"c_thornjaw_hurt0":[518,826,39,37,19.5,37],"c_thornjaw_hurt1":[558,826,39,37,19.5,37],"c_thornjaw_hurt2":[598,826,39,37,19.5,37],"c_thornjaw_hurt3":[638,826,39,37,19.5,37],"c_frostjaw_side0":[678,826,36,37,18.0,37],"c_frostjaw_side1":[715,826,36,37,18.0,37],"c_frostjaw_side2":[752,826,36,37,18.0,37],"c_frostjaw_side3":[789,826,36,37,18.0,37],"c_frostjaw_front0":[826,826,29,37,14.5,37],"c_frostjaw_front1":[856,826,29,37,14.5,37],"c_frostjaw_front2":[886,826,29,37,14.5,37],"c_frostjaw_front3":[916,826,29,37,14.5,37],"c_frostjaw_hurt0":[946,826,39,37,19.5,37],"c_frostjaw_hurt1":[0,864,39,37,19.5,37],"c_frostjaw_hurt2":[40,864,39,37,19.5,37],"c_frostjaw_hurt3":[80,864,39,37,19.5,37],"c_bulbub_front0":[120,864,30,37,15.0,37],"c_bulbub_front1":[151,864,30,37,15.0,37],"c_bulbub_front2":[182,864,30,37,15.0,37],"c_bulbub_front3":[213,864,30,37,15.0,37],"c_voltbulb_front0":[244,864,30,37,15.0,37],"c_voltbulb_front1":[275,864,30,37,15.0,37],"c_voltbulb_front2":[306,864,30,37,15.0,37],"c_voltbulb_front3":[337,864,30,37,15.0,37],"c_emberbulb_front0":[368,864,30,37,15.0,37],"c_emberbulb_front1":[399,864,30,37,15.0,37],"c_emberbulb_front2":[430,864,30,37,15.0,37],"c_emberbulb_front3":[461,864,30,37,15.0,37],"c_gnashra_front0":[492,864,29,37,14.5,37],"c_gnashra_front1":[522,864,29,37,14.5,37],"c_gnashra_front2":[552,864,29,37,14.5,37],"c_gnashra_front3":[582,864,29,37,14.5,37],"c_rimegnash_front0":[612,864,29,37,14.5,37],"c_rimegnash_front1":[642,864,29,37,14.5,37],"c_rimegnash_front2":[672,864,29,37,14.5,37],"c_rimegnash_front3":[702,864,29,37,14.5,37],"barrel":[732,864,28,36,14.0,36],"f_armchair":[761,864,23,36,11.5,36],"wizard_run1":[785,864,25,35,13,35],"wizard_run2":[811,864,25,35,13,35],"wizard_run4":[837,864,25,35,13,35],"wizard_run5":[863,864,25,35,13,35],"vase":[889,864,21,34,10.5,34],"wizard_run0":[911,864,26,34,13,34],"wizard_run3":[938,864,25,34,13,34],"bl_tube":[964,864,27,34,13.5,34],"bl_pustule":[0,902,39,34,19.5,34],"flame3":[40,902,23,33,11.5,33],"c_capling_side0":[64,902,30,33,15.0,33],"c_capling_side1":[95,902,30,33,15.0,33],"c_capling_side2":[126,902,30,33,15.0,33],"c_capling_side3":[157,902,30,33,15.0,33],"c_capling_side4":[188,902,30,33,15.0,33],"c_capling_side5":[219,902,30,33,15.0,33],"c_capling_side6":[250,902,30,33,15.0,33],"c_capling_atk0":[281,902,71,33,35.5,33],"c_capling_atk1":[353,902,71,33,35.5,33],"c_capling_atk2":[425,902,71,33,35.5,33],"c_capling_atk3":[497,902,71,33,35.5,33],"c_capling_atk4":[569,902,71,33,35.5,33],"c_capling_atk5":[641,902,71,33,35.5,33],"c_capling_hurt0":[713,902,37,33,18.5,33],"c_capling_hurt1":[751,902,37,33,18.5,33],"c_capling_hurt2":[789,902,37,33,18.5,33],"c_capling_hurt3":[827,902,37,33,18.5,33],"c_tidecap_side0":[865,902,30,33,15.0,33],"c_tidecap_side1":[896,902,30,33,15.0,33],"c_tidecap_side2":[927,902,30,33,15.0,33],"c_tidecap_side3":[958,902,30,33,15.0,33],"c_tidecap_side4":[989,902,30,33,15.0,33],"c_tidecap_side5":[0,937,30,33,15.0,33],"c_tidecap_side6":[31,937,30,33,15.0,33],"c_tidecap_atk0":[62,937,71,33,35.5,33],"c_tidecap_atk1":[134,937,71,33,35.5,33],"c_tidecap_atk2":[206,937,71,33,35.5,33],"c_tidecap_atk3":[278,937,71,33,35.5,33],"c_tidecap_atk4":[350,937,71,33,35.5,33],"c_tidecap_atk5":[422,937,71,33,35.5,33],"c_tidecap_hurt0":[494,937,37,33,18.5,33],"c_tidecap_hurt1":[532,937,37,33,18.5,33],"c_tidecap_hurt2":[570,937,37,33,18.5,33],"c_tidecap_hurt3":[608,937,37,33,18.5,33],"c_zapcap_side0":[646,937,30,33,15.0,33],"c_zapcap_side1":[677,937,30,33,15.0,33],"c_zapcap_side2":[708,937,30,33,15.0,33],"c_zapcap_side3":[739,937,30,33,15.0,33],"c_zapcap_side4":[770,937,30,33,15.0,33],"c_zapcap_side5":[801,937,30,33,15.0,33],"c_zapcap_side6":[832,937,30,33,15.0,33],"c_zapcap_atk0":[863,937,71,33,35.5,33],"c_zapcap_atk1":[935,937,71,33,35.5,33],"c_zapcap_atk2":[0,971,71,33,35.5,33],"c_zapcap_atk3":[72,971,71,33,35.5,33],"c_zapcap_atk4":[144,971,71,33,35.5,33],"c_zapcap_atk5":[216,971,71,33,35.5,33],"c_zapcap_hurt0":[288,971,37,33,18.5,33],"c_zapcap_hurt1":[326,971,37,33,18.5,33],"c_zapcap_hurt2":[364,971,37,33,18.5,33],"c_zapcap_hurt3":[402,971,37,33,18.5,33],"c_rimecap_side0":[440,971,30,33,15.0,33],"c_rimecap_side1":[471,971,30,33,15.0,33],"c_rimecap_side2":[502,971,30,33,15.0,33],"c_rimecap_side3":[533,971,30,33,15.0,33],"c_rimecap_side4":[564,971,30,33,15.0,33],"c_rimecap_side5":[595,971,30,33,15.0,33],"c_rimecap_side6":[626,971,30,33,15.0,33],"c_rimecap_atk0":[657,971,71,33,35.5,33],"c_rimecap_atk1":[729,971,71,33,35.5,33],"c_rimecap_atk2":[801,971,71,33,35.5,33],"c_rimecap_atk3":[873,971,71,33,35.5,33],"c_rimecap_atk4":[945,971,71,33,35.5,33],"c_rimecap_atk5":[0,1005,71,33,35.5,33],"c_rimecap_hurt0":[72,1005,37,33,18.5,33],"c_rimecap_hurt1":[110,1005,37,33,18.5,33],"c_rimecap_hurt2":[148,1005,37,33,18.5,33],"c_rimecap_hurt3":[186,1005,37,33,18.5,33],"sign_e":[224,1005,27,32,13.5,32],"sign_w":[252,1005,27,32,13.5,32],"flame2":[280,1005,22,32,11.0,32],"rogue_run1":[303,1005,18,32,10,32],"rogue_run4":[322,1005,18,32,10,32],"wizard_idle0":[341,1005,25,32,12.0,32],"f_plant":[367,1005,14,32,7.0,32],"c_capling_die0":[382,1005,65,32,32.5,32],"c_capling_die1":[448,1005,65,32,32.5,32],"c_capling_die2":[514,1005,65,32,32.5,32],"c_capling_die3":[580,1005,65,32,32.5,32],"c_capling_die4":[646,1005,65,32,32.5,32],"c_capling_die5":[712,1005,65,32,32.5,32],"c_tidecap_die0":[778,1005,65,32,32.5,32],"c_tidecap_die1":[844,1005,65,32,32.5,32],"c_tidecap_die2":[910,1005,65,32,32.5,32],"c_tidecap_die3":[0,1039,65,32,32.5,32],"c_tidecap_die4":[66,1039,65,32,32.5,32],"c_tidecap_die5":[132,1039,65,32,32.5,32],"c_zapcap_die0":[198,1039,65,32,32.5,32],"c_zapcap_die1":[264,1039,65,32,32.5,32],"c_zapcap_die2":[330,1039,65,32,32.5,32],"c_zapcap_die3":[396,1039,65,32,32.5,32],"c_zapcap_die4":[462,1039,65,32,32.5,32],"c_zapcap_die5":[528,1039,65,32,32.5,32],"c_rimecap_die0":[594,1039,65,32,32.5,32],"c_rimecap_die1":[660,1039,65,32,32.5,32],"c_rimecap_die2":[726,1039,65,32,32.5,32],"c_rimecap_die3":[792,1039,65,32,32.5,32],"c_rimecap_die4":[858,1039,65,32,32.5,32],"c_rimecap_die5":[924,1039,65,32,32.5,32],"cattail0":[990,1039,11,31,5.5,31],"chest":[0,1072,32,31,16.0,31],"flame1":[33,1072,22,31,11.0,31],"knight_run1":[56,1072,17,31,8,31],"knight_run4":[74,1072,17,31,8,31],"rogue_run2":[92,1072,18,31,10,31],"rogue_run5":[111,1072,18,31,10,31],"wizard_idle3":[130,1072,25,31,12.0,31],"peasant_run2":[156,1072,16,31,8,31],"peasant_run5":[173,1072,16,31,8,31],"f_rug":[190,1072,46,31,23.0,31],"f_window":[237,1072,28,31,14.0,31],"knight_run2":[266,1072,18,30,9,30],"knight_run5":[285,1072,18,30,9,30],"rogue_run0":[304,1072,24,30,11,30],"rogue_run3":[329,1072,23,30,11,30],"rogue_idle0":[353,1072,19,30,9.0,30],"wizard_idle1":[373,1072,25,30,12.0,30],"wizard_idle2":[399,1072,25,30,12.0,30],"peasant_run0":[425,1072,16,30,8,30],"peasant_run1":[442,1072,16,30,8,30],"peasant_run3":[459,1072,16,30,8,30],"peasant_run4":[476,1072,16,30,8,30],"peasant_idle0":[493,1072,16,30,8.0,30],"fire_ring0":[510,1072,30,29,15.0,29],"fire_ring1":[541,1072,30,29,15.0,29],"fire_ring2":[572,1072,30,29,15.0,29],"fire_ring3":[603,1072,30,29,15.0,29],"knight_run0":[634,1072,24,29,11,29],"knight_run3":[659,1072,24,29,11,29],"knight_idle0":[684,1072,19,29,11.0,29],"rogue_idle3":[704,1072,19,29,9.0,29],"peasant_idle1":[724,1072,16,29,8.0,29],"peasant_idle3":[741,1072,16,29,8.0,29],"knight_idle3":[758,1072,19,28,11.0,28],"rogue_idle1":[778,1072,19,28,9.0,28],"rogue_idle2":[798,1072,19,28,9.0,28],"peasant_idle2":[818,1072,16,28,8.0,28],"f_shelf":[835,1072,30,28,15.0,28],"bush0":[866,1072,29,27,14.5,27],"bush1":[896,1072,29,27,14.5,27],"bush2":[926,1072,29,27,14.5,27],"bush3":[956,1072,29,27,14.5,27],"cattail1":[986,1072,9,27,4.5,27],"rock_mid":[996,1072,26,27,13.0,27],"rock_gmid":[0,1104,26,27,13.0,27],"pot":[27,1104,25,27,12.5,27],"knight_idle1":[53,1104,19,27,11.0,27],"knight_idle2":[73,1104,19,27,11.0,27],"f_counter":[93,1104,45,27,22.5,27],"plant0":[139,1104,32,26,16.0,26],"plant1":[172,1104,15,26,7.5,26],"crystal0":[188,1104,12,25,6.0,25],"flame0":[201,1104,21,25,10.5,25],"f_table":[223,1104,64,25,32.0,25],"f_sofa":[288,1104,47,25,23.5,25],"f_barrel":[336,1104,14,21,7.0,21],"grass0":[351,1104,16,16,0,0],"grass1":[368,1104,16,16,0,0],"grass2":[385,1104,16,16,0,0],"grass3":[402,1104,16,16,0,0],"grass4":[419,1104,16,16,0,0],"grass5":[436,1104,16,16,0,0],"dirt0":[453,1104,16,16,0,0],"dirt1":[470,1104,16,16,0,0],"dirt2":[487,1104,16,16,0,0],"cob0":[504,1104,16,16,0,0],"cob1":[521,1104,16,16,0,0],"cob2":[538,1104,16,16,0,0],"snow0":[555,1104,16,16,0,0],"snow1":[572,1104,16,16,0,0],"snow2":[589,1104,16,16,0,0],"snow3":[606,1104,16,16,0,0],"sand0":[623,1104,16,16,0,0],"sand1":[640,1104,16,16,0,0],"sand2":[657,1104,16,16,0,0],"sand3":[674,1104,16,16,0,0],"cave0":[691,1104,16,16,0,0],"cave1":[708,1104,16,16,0,0],"cave2":[725,1104,16,16,0,0],"ice0":[742,1104,16,16,0,0],"ice1":[759,1104,16,16,0,0],"water0":[776,1104,16,16,0,0],"water1":[793,1104,16,16,0,0],"water2":[810,1104,16,16,0,0],"water3":[827,1104,16,16,0,0],"waterb0":[844,1104,16,16,0,0],"waterb1":[861,1104,16,16,0,0],"waterb2":[878,1104,16,16,0,0],"waterb3":[895,1104,16,16,0,0],"plant3":[912,1104,9,16,4.5,16],"fence":[922,1104,36,16,18.0,16],"fl_light0":[959,1104,16,16,0,0],"fl_light1":[976,1104,16,16,0,0],"fl_wood0":[993,1104,16,16,0,0],"fl_wood1":[0,1132,16,16,0,0],"fl_carpet0":[17,1132,16,16,0,0],"fl_carpet1":[34,1132,16,16,0,0],"fl_check0":[51,1132,16,16,0,0],"fl_check1":[68,1132,16,16,0,0],"fl_brick0":[85,1132,16,16,0,0],"fl_brick1":[102,1132,16,16,0,0],"plant2":[119,1132,14,15,7.0,15],"crystal1":[134,1132,8,15,4.0,15],"crystal2":[143,1132,10,15,5.0,15],"pebble0":[154,1132,15,10,7.5,10],"pebble1":[170,1132,15,10,7.5,10],"flower0":[186,1132,8,7,4.0,7],"flower1":[195,1132,8,7,4.0,7],"flower2":[204,1132,8,7,4.0,7],"flower3":[213,1132,8,7,4.0,7],"flowers0":[222,1132,7,6,3.5,6],"flowers1":[230,1132,7,6,3.5,6],"flowers2":[238,1132,7,6,3.5,6],"flowers3":[246,1132,7,6,3.5,6]},"counts":{"knight":6,"rogue":6,"wizard":6,"peasant":6,"knight_idle":4,"rogue_idle":4,"wizard_idle":4,"peasant_idle":4,"snapjaw_side":4,"snapjaw_front":4,"snapjaw_atk":6,"snapjaw_hurt":4,"snapjaw_die":6,"thornjaw_side":4,"thornjaw_front":4,"thornjaw_atk":6,"thornjaw_hurt":4,"thornjaw_die":6,"frostjaw_side":4,"frostjaw_front":4,"frostjaw_atk":6,"frostjaw_hurt":4,"frostjaw_die":6,"bulbub_side":4,"bulbub_front":4,"bulbub_atk":6,"bulbub_hurt":4,"bulbub_die":6,"voltbulb_side":4,"voltbulb_front":4,"voltbulb_atk":6,"voltbulb_hurt":4,"voltbulb_die":6,"emberbulb_side":4,"emberbulb_front":4,"emberbulb_atk":6,"emberbulb_hurt":4,"emberbulb_die":6,"gnashra_side":4,"gnashra_front":4,"gnashra_atk":6,"gnashra_hurt":4,"gnashra_die":6,"rimegnash_side":4,"rimegnash_front":4,"rimegnash_atk":6,"rimegnash_hurt":4,"rimegnash_die":6,"capling_side":7,"capling_atk":6,"capling_hurt":4,"capling_die":6,"capling_front":0,"tidecap_side":7,"tidecap_atk":6,"tidecap_hurt":4,"tidecap_die":6,"tidecap_front":0,"zapcap_side":7,"zapcap_atk":6,"zapcap_hurt":4,"zapcap_die":6,"zapcap_front":0,"rimecap_side":7,"rimecap_atk":6,"rimecap_hurt":4,"rimecap_die":6,"rimecap_front":0,"mossbark_side":8,"mossbark_atk":6,"mossbark_hurt":4,"mossbark_die":6,"mossbark_front":0,"cinderbark_side":8,"cinderbark_atk":6,"cinderbark_hurt":4,"cinderbark_die":6,"cinderbark_front":0,"crystbark_side":8,"crystbark_atk":6,"crystbark_hurt":4,"crystbark_die":6,"crystbark_front":0,"tidebark_side":8,"tidebark_atk":6,"tidebark_hurt":4,"tidebark_die":6,"tidebark_front":0}};
const ATLAS_URL = "./art/wild-atlas.png?v=3";
let atlasImg = null, atlasData = null;
function loadAtlas() {
  if (atlasImg) return Promise.resolve();
  return new Promise((res, rej) => {
    const im = new Image(); im.onload = () => {
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
      atlasImg = im; atlasData = g.getImageData(0, 0, im.width, im.height); res();
    }; im.onerror = rej; im.src = ATLAS_URL;
  });
}
/** draw a named sprite with its feet at (x, y) */
function spr(g, name, x, y, { flip = false, scale = 1, alpha = 1 } = {}) {
  const f = ART.frames[name]; if (!f || !atlasImg) return;
  const [sx, sy, w, h, ax, ay] = f;
  if (alpha !== 1) g.globalAlpha = alpha;
  if (flip) { g.save(); g.translate(Math.round(x), 0); g.scale(-1, 1); g.drawImage(atlasImg, sx, sy, w, h, Math.round(-ax * scale), Math.round(y - ay * scale), w * scale, h * scale); g.restore(); }
  else g.drawImage(atlasImg, sx, sy, w, h, Math.round(x - ax * scale), Math.round(y - ay * scale), w * scale, h * scale);
  if (alpha !== 1) g.globalAlpha = 1;
}
const LOOKS = ["knight", "rogue", "wizard", "peasant"];
const VOICE_OF = { knight: ["ian", "sean"], rogue: ["sean", "ian"], wizard: ["sean", "ian"], peasant: ["karen", "meghan"] };
/** a person, running or standing, facing left or right */
function person(g, look, x, y, moving, faceLeft, t, alpha = 1) {
  const n = moving ? ART.counts[look] : ART.counts[look + "_idle"];
  const fr = Math.floor(t / (moving ? 90 : 180)) % n;
  spr(g, `${look}_${moving ? "run" : "idle"}${fr}`, x, y, { flip: !faceLeft, alpha }); // the pack draws people facing left
}

/** a critter from the creature packs: anim is side (idle), front, atk, hurt or die; side views face right unless flipped */
function critName(sp, anim, t, once) {
  let a = anim; if (a === "front" && !ART.counts[sp + "_front"]) a = "side";
  const n = ART.counts[`${sp}_${a}`] || 1, speed = a === "side" || a === "front" ? 150 : 90;
  const i = once ? Math.min(n - 1, Math.floor(t / speed)) : Math.floor(t / speed) % n;
  return `c_${sp}_${a}${i}`;
}
function drawCrit(g, sp, x, y, { anim = "side", t = 0, once = false, flip = false, scale = 1, alpha = 1 } = {}) { spr(g, critName(sp, anim, t, once), x, y, { flip, scale, alpha }); }
/** a small portrait of a critter, for the HUD and menus */
function critIcon(sp, size = 32) {
  const c = document.createElement("canvas"); c.width = c.height = size; c.className = "wb-icon";
  const draw = () => { const g = c.getContext("2d"); g.imageSmoothingEnabled = false; const f = ART.frames[critName(sp, "side", 0)]; if (!f) return; const k = Math.min(size / f[2], size / f[3]); spr(g, critName(sp, "side", 0), size / 2, size - (size - f[3] * k) / 2, { scale: k }); };
  if (atlasImg) draw(); else loadAtlas().then(draw).catch(() => {});
  return c;
}

// The ground: each area's texture from the packs, blended into its neighbors with ragged natural edges, then the
// banks and foam where land meets water, and little details on top. Big areas are drawn in chunks as you get near.
const G_VOID = 0, G_WATER = 1, G_ICE = 2, G_SAND = 3, G_DIRT = 4, G_CAVE = 5, G_COB = 6, G_GRASS = 7, G_SNOW = 8;
function groundOf(A, t, x, y) {
  if (t === T.WALL) return G_VOID;
  if (A.kind !== "world") return A.kind === "ruins" ? G_COB : t === T.STAIRS ? G_CAVE : G_CAVE;
  switch (t) {
    case T.WATER: case T.BRIDGE: return G_WATER;
    case T.ICE: return G_ICE;
    case T.SAND: case T.DRY: return G_SAND;
    case T.PATH: case T.DOOR: return G_DIRT;
    case T.PLAZA: return G_COB;
    case T.SNOW: case T.DRIFT: case T.PINE: return G_SNOW;
    case T.DEADTREE: case T.ROCK: { const b = biomeAt(x, y); return b === "dunes" ? G_SAND : b === "snow" ? G_SNOW : G_GRASS; }
    default: return G_GRASS;
  }
}
function vnoise(seed) {
  const N = 64, v = new Float32Array(N * N); let a = seed >>> 0;
  for (let i = 0; i < v.length; i++) { a = (a * 1664525 + 1013904223) >>> 0; v[i] = a / 4294967296; }
  const at = (x, y) => v[((y & (N - 1)) * N) + (x & (N - 1))];
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const p = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx, q = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx; return p + (q - p) * sy; };
}
const tileHash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
const CHUNK = 32;
/** everything an area needs for drawing: its ground classes, a chunk cache, the things that stand up, and wet tiles */
function prepArea(A, seed) {
  if (A.draw) return A.draw;
  const tc = new Uint8Array(A.w * A.h), wet = new Uint8Array(A.w * A.h);
  for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) {
    tc[y * A.w + x] = groundOf(A, A.tiles[y * A.w + x], x, y);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = A.get(x + dx, y + dy); if (t === T.WATER || t === T.BRIDGE) wet[y * A.w + x] = 1; }
  }
  A.draw = { tc, wet, chunks: new Map(), nx: vnoise(seed + 11 + A.id.length), ny: vnoise(seed + 29 + A.id.length), things: buildThings(A), room: A.kind === "room" ? buildRoom(A) : null };
  return A.draw;
}
function chunkOf(A, cx, cy) {
  const D = A.draw, key = cx + "," + cy;
  let c = D.chunks.get(key); if (c) return c;
  if (D.chunks.size > 40) D.chunks.delete(D.chunks.keys().next().value);
  c = buildChunk(A, cx, cy); D.chunks.set(key, c); return c;
}
function buildChunk(A, cx, cy) {
  const D = A.draw, PW = A.w * TILE, PH = A.h * TILE, S = CHUNK * TILE, ox = cx * S, oy = cy * S;
  const w = Math.min(S, PW - ox), h = Math.min(S, PH - oy);
  // the ground class at each pixel, with a margin so edges know what's next door
  const M = 4, cw = w + 2 * M, ch = h + 2 * M, cls = new Uint8Array(cw * ch);
  const jit = A.kind === "world" ? 10 : 6;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const px = ox + x - M, py = oy + y - M;
    const jx = (D.nx(px / 6, py / 6) - 0.5) * jit, jy = (D.ny(px / 6, py / 6) - 0.5) * jit;
    const tx = Math.max(0, Math.min(A.w - 1, (px + jx) >> 4)), ty = Math.max(0, Math.min(A.h - 1, (py + jy) >> 4));
    cls[y * cw + x] = D.tc[ty * A.w + tx];
  }
  const TEX = { [G_ICE]: ["ice0", "ice1"], [G_SAND]: ["sand0", "sand1", "sand2", "sand3"], [G_DIRT]: ["dirt0", "dirt1", "dirt2"], [G_CAVE]: ["cave0", "cave1", "cave2"], [G_COB]: ["cob0", "cob1", "cob2"], [G_SNOW]: ["snow0", "snow1", "snow2", "snow3"] };
  const src = atlasData.data, SW = atlasData.width;
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d"), img = g.createImageData(w, h), d = img.data;
  const ruins = A.kind === "ruins", cave = A.kind === "cave";
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y + M) * cw + x + M, c = cls[i], o = (y * w + x) * 4, px = ox + x, py = oy + y;
    if (c === G_VOID) {
      // a dungeon wall: dark rock on top, with a lit face where it drops down to the floor
      let face = 0; for (let k = 1; k <= 7; k++) if (cls[i + k * cw] !== undefined && cls[i + k * cw] !== G_VOID) { face = k; break; }
      if (face) { const t = (7 - face) / 7, n = (D.nx(px / 3, py / 2) - 0.5) * 16; const base = ruins ? [98, 96, 110] : [70, 56, 104];
        d[o] = base[0] - t * 30 + n; d[o + 1] = base[1] - t * 30 + n; d[o + 2] = base[2] - t * 30 + n; if (face === 7) { d[o] *= 1.25; d[o + 1] *= 1.25; d[o + 2] *= 1.25; } }
      else { const n = (D.nx(px / 4, py / 4) - 0.5) * 10; d[o] = (ruins ? 30 : 22) + n; d[o + 1] = (ruins ? 29 : 16) + n; d[o + 2] = (ruins ? 36 : 40) + n; if (cave && tileHash(px, py) % 211 === 0) { d[o] = 158; d[o + 1] = 230; d[o + 2] = 255; } }
      d[o + 3] = 255; continue;
    }
    if (c === G_WATER) {
      const up1 = cls[i - cw], up2 = cls[i - 2 * cw], up3 = cls[i - 3 * cw];
      if (up1 !== G_WATER && up1 !== G_ICE) { d[o] = 107; d[o + 1] = 74; d[o + 2] = 43; d[o + 3] = 255; continue; }
      if (up2 !== G_WATER && up2 !== G_ICE) { d[o] = 74; d[o + 1] = 48; d[o + 2] = 32; d[o + 3] = 255; continue; }
      if (up3 !== G_WATER && up3 !== G_ICE) { d[o] = 220; d[o + 1] = 240; d[o + 2] = 255; d[o + 3] = 170; continue; }
      if (cls[i - 1] !== G_WATER || cls[i + 1] !== G_WATER || cls[i + cw] !== G_WATER) { d[o] = 220; d[o + 1] = 240; d[o + 2] = 255; d[o + 3] = 150; continue; }
      d[o + 3] = 0; continue; // open water is drawn underneath, moving
    }
    const tx = px >> 4, ty = py >> 4, hsh = tileHash(tx, ty), b = A.kind === "world" ? biomeAt(tx, ty) : null;
    let name;
    if (c === G_GRASS) name = "grass" + ((b === "forest" || b === "blight" ? 3 : 0) + (hsh % 3));
    else { const list = TEX[c]; name = list[hsh % list.length]; }
    const f = ART.frames[name], so = ((f[1] + (py & 15)) * SW + f[0] + (px & 15)) * 4;
    let r = src[so], gg = src[so + 1], bb = src[so + 2];
    if (b === "blight" && c === G_GRASS) { const avg = (r + gg + bb) / 3; r = avg * 0.9 + 30; gg = avg * 0.55; bb = avg * 0.75 + 12; }
    if (ruins) { const avg = (r + gg + bb) / 3; r = avg * 0.82; gg = avg * 0.84; bb = avg * 0.92; }
    if (A.id === "deep") { r *= 0.75; gg *= 0.85; bb *= 1.1; }
    const lower = j => cls[j] < c && cls[j] !== G_WATER && cls[j] !== G_VOID;
    if (lower(i + cw) || lower(i - 1) || lower(i + 1) || lower(i - cw)) { r *= 0.72; gg *= 0.72; bb *= 0.78; }
    d[o] = r; d[o + 1] = gg; d[o + 2] = bb; d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // little things on the ground
  g.translate(-ox, -oy);
  for (let ty = Math.floor(oy / TILE); ty < Math.ceil((oy + h) / TILE); ty++) for (let tx = Math.floor(ox / TILE); tx < Math.ceil((ox + w) / TILE); tx++) {
    const t = A.tiles[ty * A.w + tx], h0 = tileHash(tx * 7, ty * 13), x = tx * TILE, y = ty * TILE, b = A.kind === "world" ? biomeAt(tx, ty) : A.kind;
    if (t === T.TALL) { if (b === "blight") { spr(g, "bl_pustule", x + 8, y + 14, { scale: 0.35 }); spr(g, "plant2", x + 12, y + 16, { flip: true }); } else { spr(g, "plant2", x + 4 + (h0 % 4), y + 9); spr(g, "plant2", x + 12 - (h0 % 3), y + 16, { flip: true }); if (h0 % 3 === 0) spr(g, "plant3", x + 9, y + 14); } }
    else if (t === T.DRY) { spr(g, "plant1", x + 6, y + 14, { scale: 0.6 }); spr(g, "pebble" + (h0 % 2), x + 11, y + 15); }
    else if (t === T.FLOWER) { spr(g, "flower" + (h0 % 4), x + 5, y + 8); spr(g, "flowers" + ((h0 >> 3) % 4), x + 11, y + 14); }
    else if (t === T.GRASS && h0 % 23 === 0 && A.kind === "world" && !["bramble", "frost", "reed", "camp"].includes(b)) spr(g, b === "blight" ? "bl_pustule" : "flowers" + (h0 % 4), x + 8, y + 10, { scale: b === "blight" ? 0.3 : 1 });
    else if (t === T.REEDS) { spr(g, "cattail" + (h0 % 2), x + 5, y + 15); spr(g, "cattail" + ((h0 >> 2) % 2), x + 11, y + 13, { flip: true }); }
    else if (t === T.DRIFT) { g.fillStyle = "#c7d7ec"; g.fillRect(x + 2, y + 9, 9, 3); g.fillRect(x + 7, y + 4, 7, 3); g.fillStyle = "#ffffff"; g.fillRect(x + 3, y + 8, 7, 1); g.fillRect(x + 8, y + 3, 5, 1); g.fillStyle = "#9ee6ff"; g.fillRect(x + (h0 % 12) + 2, y + (h0 % 9) + 3, 1, 1); }
    else if (t === T.MOSS) { for (let k = 0; k < 6; k++) { const mx = x + ((h0 >> (k * 3)) % 14) + 1, my = y + ((h0 >> (k * 2 + 1)) % 13) + 1; g.fillStyle = A.kind === "ruins" ? "#3b6b3a" : "#2f6f58"; g.fillRect(mx, my, 3, 2); g.fillStyle = A.kind === "ruins" ? "#8fd36f" : "#7ff0c0"; g.fillRect(mx + 1, my, 1, 1); } }
    else if (t === T.BRIDGE) { g.fillStyle = "#5e3d1c"; g.fillRect(x, y + 1, 16, 14); g.fillStyle = "#a8763e"; g.fillRect(x, y + 2, 16, 12); g.fillStyle = "#7d5429"; for (let k = 0; k < 4; k++) g.fillRect(x + k * 4, y + 2, 1, 12); g.fillStyle = "#c99a5c"; g.fillRect(x, y + 2, 16, 1); }
    else if (t === T.STAIRS) { for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? "#3a3048" : "#57496f"; g.fillRect(x + 1, y + 1 + k * 4, 14, 4); } g.fillStyle = "#9ee6ff"; g.fillRect(x + 7, y + 6, 2, 2); }
    else if ((t === T.GRASS || t === T.SNOW || t === T.CAVE) && h0 % 31 === 0) spr(g, "pebble" + (h0 % 2), x + 8, y + 12);
  }
  return cv;
}
/** a house interior: floor, walls with their faces, the doorway mat; furniture stands up separately */
function buildRoom(A) {
  const cv = document.createElement("canvas"); cv.width = A.w * TILE; cv.height = A.h * TILE; const g = cv.getContext("2d");
  g.fillStyle = "#1b1424"; g.fillRect(0, 0, cv.width, cv.height);
  for (let y = 3; y < A.h - 1; y++) for (let x = 1; x < A.w - 1; x++) spr(g, `${A.floor}${tileHash(x, y) % 2}`, x * TILE, y * TILE);
  for (let x = 1; x < A.w - 1; x++) spr(g, `wall_${A.wall}${x % 2}`, x * TILE, 0);
  for (const wx of [3, A.w - 4]) spr(g, "f_window", wx * TILE + 8, 2 * TILE - 2);
  g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(TILE, 3 * TILE, (A.w - 2) * TILE, 3);
  // side and bottom walls: a dark wood frame
  const frame = (x, y, w, h) => { g.fillStyle = "#2a1a10"; g.fillRect(x, y, w, h); g.fillStyle = "#6b4a2b"; g.fillRect(x + 2, y + 2, w - 4, h - 4); g.fillStyle = "#8a5f35"; g.fillRect(x + 2, y + 2, w - 4, 2); };
  frame(0, 0, TILE, A.h * TILE); frame((A.w - 1) * TILE, 0, TILE, A.h * TILE); frame(0, (A.h - 1) * TILE, A.w * TILE, TILE);
  const ex = Math.floor(A.w / 2);
  g.fillStyle = "#3b2614"; g.fillRect(ex * TILE, (A.h - 1) * TILE, TILE, TILE); g.fillStyle = "#c0504d"; g.fillRect(ex * TILE + 2, (A.h - 1) * TILE + 2, 12, 9); g.fillStyle = "#e07a5f"; g.fillRect(ex * TILE + 2, (A.h - 1) * TILE + 2, 12, 2);
  for (const f of A.props.furn) if (f.flat) spr(g, "f_" + f.k, (f.x + f.w / 2) * TILE, (f.y + f.h) * TILE);
  return cv;
}
const HOUSE_W = { sv_red: 4, sv_green: 4, sv_blue: 4 };
/** what stands up in an area: trees, rocks, houses, props, furniture; sorted later by where their feet are */
function buildThings(A) {
  const out = [], hash = (x, y) => ((x * 2654435761) ^ (y * 40503)) >>> 0, P = A.props;
  for (let ty = 0; ty < A.h; ty++) for (let tx = 0; tx < A.w; tx++) {
    const t = A.tiles[ty * A.w + tx], h0 = hash(tx, ty), x = tx * TILE + 8, y = ty * TILE + 14, flip = (h0 & 1) === 1;
    const b = A.kind === "world" ? biomeAt(tx, ty) : A.kind;
    if (t === T.TREE) {
      const big = b === "forest" ? ["tree_green", "tree_gold", "tree_red", "pine_green", "pine_dark"] : b === "lake" ? ["tree_lime", "tree_green"] : b === "blight" ? ["tree_bare", "tree_red"] : ["tree_green", "tree_lime", "tree_gold"];
      if (h0 % 3 === 0 || tx === 0 || ty === 0 || tx === A.w - 1 || ty === A.h - 1) out.push({ x, y, s: big[(h0 >> 3) % big.length], flip });
      else out.push({ x, y: y + 1, s: (b === "forest" ? "bigbush" : "bush") + ((h0 >> 4) % (b === "forest" ? 4 : 2)), flip });
    } else if (t === T.PINE) out.push({ x, y, s: h0 % 4 === 0 ? "tree_ice" : "pine_teal", flip });
    else if (t === T.DEADTREE) out.push(b === "blight" ? { x, y, s: ["bl_tentacle", "bl_eyes", "bl_tube", "bl_jaws"][h0 % 4], scale: 0.5, flip } : { x, y, s: "tree_bare", flip });
    else if (t === T.ROCK) out.push(b === "blight" ? { x, y, s: h0 % 3 ? "bl_rock" : "bl_meat", scale: 0.45, flip } : { x, y, s: b === "snow" ? "rock_gmid" : b === "crag" || b === "dunes" ? (h0 % 3 ? "rock_big" : "bigrock") : "rock_mid", flip });
    else if (t === T.CRYSTAL) { out.push({ x: x - 3, y, s: "crystal0" }); out.push({ x: x + 4, y: y + 1, s: "crystal" + (1 + (h0 % 2)), flip }); }
  }
  for (const hs of P.houses) out.push({ x: hs.x * TILE + (HOUSE_W[hs.kind] ?? 4) * 8 + 1, y: (hs.y + 2) * TILE - 1, s: hs.kind });
  for (const lp of P.lamps) out.push({ x: lp.x * TILE + 8, y: lp.y * TILE + 14, s: "lantern" });
  for (const d of P.decor) out.push({ x: d.x * TILE + (d.w ?? 1) * 8, y: d.y * TILE + 15, s: d.s, scale: d.s.startsWith("bl_") ? 0.5 : 1 });
  for (const sg of P.signs) out.push({ x: sg.x * TILE + 8, y: sg.y * TILE + 15, s: sg.dir === "w" ? "sign_w" : "sign_e" });
  for (const f of P.furn) if (!f.flat) out.push({ x: (f.x + f.w / 2) * TILE, y: (f.y + f.h) * TILE - 1, s: f.k === "barrel" ? "barrel" : f.k === "crates" ? "crates" : f.k === "chest_home" ? "chest" : "f_" + f.k });
  // the Blightmarsh gets extra growths
  if (A.kind === "world") for (let k = 0; k < 90; k++) { const tx = 2 + (hash(k, 7) % 52), ty = 116 + (hash(k, 9) % 26); if (biomeAt(tx, ty) === "blight" && A.get(tx, ty) === T.GRASS && !A.warps.has(tx + "," + ty)) { A.set(tx, ty, T.DEADTREE); out.push({ x: tx * TILE + 8, y: ty * TILE + 14, s: ["bl_eye", "bl_spike", "bl_meat", "bl_bones"][k % 4], scale: 0.45 }); } }
  const rows = Array.from({ length: A.h + 12 }, () => []);
  for (const o of out) rows[Math.max(0, Math.min(A.h + 11, Math.floor(o.y / TILE)))].push(o);
  return rows;
}

export function mountWild(el, { h, sfx, clock, getGame, report }) {
  const first0 = getGame(); if (!first0) return { destroy() {} };
  const seed = first0.seed, WORLD = makeWorld(seed), AREAS = WORLD.areas;
  const SAVE = `svc_wild_${seed}`;
  const canvas = h("canvas", { class: "wb-canvas", tabindex: "0", "aria-label": "Wildbound world. Move with WASD or the arrow keys, hold Shift to run, E to interact." });
  const ctx = canvas.getContext("2d");
  const hud = h("div", { class: "wb-hud" }), over = h("div", { class: "wb-over" }), fade = h("div", { class: "wb-fade" });
  el.replaceChildren(h("div", { class: "wb" }, canvas, hud, fade, over));
  sfx?.preload?.(["grass_shuffle", "punch", "punch_2", "swipe", "gem_collect", "chest_open", "coin_collect", "xylophone_chime_quick", "harpsichord_chime_positive", "pop_2", "splash_quick", "whoosh_1", "munching_food", "creaky_door_short", "foley_footstep_gravel_1"]);

  // ---- your adventure, saved in this browser so a reload doesn't lose it ----
  let save = null; try { save = JSON.parse(localStorage.getItem(SAVE) || "null"); } catch { save = null; }
  const S = save && save.v === 2 ? save : { v: 2, team: [], charms: 5, berries: 2, dex: [], catches: 0, opened: [], gifts: [], beaten: [], area: "world", x: WORLD.start.x, y: WORLD.start.y, stallAt: 0 };
  if (!AREAS[S.area]) { S.area = "world"; S.x = WORLD.start.x; S.y = WORLD.start.y; }
  const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { /* fine */ } };
  const meSeat = () => getGame()?.players?.find(p => p.me);
  let A = AREAS[S.area];
  let me = { x: S.x, y: S.y, fx: S.x, fy: S.y, dir: "down", moving: null, t0: 0, step: 0, ms: STEP_MS }, pal = { x: S.x, y: S.y + 1, fx: S.x, fy: S.y + 1 };
  const ghosts = new Map(); // other players, smoothed
  let mode = "walk", battle = null, dialog = null, place = null, banner = null;
  let lastPos = "", teamSig = "", alive = true, raf = 0, music = null, offAt = 0, warping = false;
  const myHash = hash(meSeat()?.id ?? "me"), myLook = LOOKS[myHash % 4], myVoice = VOICE_OF[myLook][(myHash >> 3) % 2];
  let faceLeft = false;
  const voice = (who, line) => sfx?.sample?.(`vo_${who}_${line}`, { vol: 0.95 });
  sfx?.preload?.(["vo_meghan_completion1", "vo_karen_greeting6", "vo_karen_refusal3", "vo_ian_greeting3", "vo_sean_greeting1", `vo_${myVoice}_confirmation7`]);
  let artReady = false;
  loadAtlas().then(() => { prepArea(A, seed); artReady = true; }).catch(() => { el.querySelector(".wb")?.append(h("div", { class: "rr-loading", text: "The world's art didn't load. Try reopening the game." })); });
  const placeName = () => (A.kind === "world" ? BIOMES[biomeAt(me.x, me.y)] : A.name);
  const keys = new Set();
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const KEYDIR = { w: "up", arrowup: "up", s: "down", arrowdown: "down", a: "left", arrowleft: "left", d: "right", arrowright: "right" };
  let running = false;
  const menu = useMenu({ id: "wild", name: "Wildbound", live: true,
    actions: [{ id: "up", label: "Walk up", key: "w" }, { id: "down", label: "Walk down", key: "s" }, { id: "left", label: "Walk left", key: "a" }, { id: "right", label: "Walk right", key: "d" }, { id: "use", label: "Talk, rest, open", key: "e" }, { id: "run", label: "Run (hold)", key: "shift" }, { id: "map", label: "World map", key: "m" }],
    onOpen: () => keys.clear(), escape: () => { if (bigMap) { bigMap = false; drawHud(true); return true; } if (dialog) { closeDialog(); return true; } return false; } });

  function sendTeam(force) {
    const sig = JSON.stringify(S.team.map(c => [c.s, c.lv])) + S.catches + ":" + S.dex.length;
    if (!force && sig === teamSig) return; teamSig = sig;
    report({ type: "wb-team", team: S.team.map(c => ({ s: c.s, lv: c.lv })), dex: S.dex.length, catches: S.catches });
  }
  const leadIdx = () => S.team.findIndex(c => c.hp > 0);
  const addDex = sp => { if (!S.dex.includes(sp)) S.dex.push(sp); };
  const healAll = () => { for (const c of S.team) c.hp = maxHp(c); persist(); };

  // ---- input ----
  let bigMap = false;
  const onKey = e => {
    if (!alive || e.target?.tagName === "INPUT" || e.target?.tagName === "SELECT") return;
    const k = (e.key ?? "").toLowerCase();
    if (k === "shift") running = e.type === "keydown";
    if (e.type === "keyup") { if (KEYDIR[k]) keys.delete(KEYDIR[k]); return; }
    if (battleKeys(k, e)) return;
    if (dialog && (k === "e" || k === " " || k === "enter")) { e.preventDefault(); closeDialog(); return; }
    if (mode !== "walk") return;
    if (k === "m") { bigMap = !bigMap; drawHud(true); return; }
    if (KEYDIR[k]) { keys.add(KEYDIR[k]); e.preventDefault(); }
    else if (k === "e" || k === " " || k === "enter") { e.preventDefault(); interact(); }
  };
  addEventListener("keydown", onKey); addEventListener("keyup", onKey);

  // touch: a d-pad, a button and a run toggle, only on touch screens
  const touch = matchMedia?.("(pointer: coarse)").matches;
  if (touch) {
    const pad = h("div", { class: "wb-pad" });
    for (const d of ["up", "left", "right", "down"]) {
      const b = h("button", { class: "wb-pd " + d, "aria-label": `Walk ${d}`, text: { up: "▲", down: "▼", left: "◀", right: "▶" }[d] });
      b.addEventListener("pointerdown", e => { e.preventDefault(); keys.add(d); }); for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, () => keys.delete(d));
      pad.append(b);
    }
    const act = h("button", { class: "wb-act", "aria-label": "Interact", text: "A" }); act.addEventListener("click", () => (dialog ? closeDialog() : interact()));
    const run = h("button", { class: "wb-run", "aria-label": "Run", "aria-pressed": "false", text: "🏃" }); run.addEventListener("click", () => { running = !running; run.setAttribute("aria-pressed", String(running)); run.classList.toggle("on", running); });
    el.querySelector(".wb").append(pad, act, run);
  }

  // ---- talking to the world ----
  function say(text) { dialog = text; drawHud(); }
  function closeDialog() { dialog = null; drawHud(); }
  const near = (x, y, d = 1) => Math.abs(me.x - x) <= d && Math.abs(me.y - y) <= d;
  const facing = () => { const [dx, dy] = DIRS[me.dir]; return [me.x + dx, me.y + dy]; };
  const npcNear = () => { const [fx, fy] = facing(); return A.props.npcs.find(n => (n.x === fx && n.y === fy) || (Math.abs(n.x - me.x) + Math.abs(n.y - me.y) === 1)); };
  const chestKey = c => `${A.id}:${c.id}`;
  const TIPS = ["Wild critters hide in tall grass, reeds, snow drifts, dry brush and glowing cave moss.", "Knock a critter's health down before you toss a charm. The weaker it is, the better your odds.",
    "The Glimmer Caves are northeast, past Crag Camp. Go down the stairs inside for the Crystal Depths.", "The Sunken Ruins are at the far south end of the Hollow Woods. Something old sleeps at the bottom.",
    "The Showdown is three on three. Bring a mix of types so nothing walks all over you.", "Hold Shift to run. Press M for the map."];
  const LORE = ["Ember beats Bloom and Frost. Tide beats Ember. Bloom beats Tide.", "Spark is great against Tide and Frost, but Bloom just shrugs it off.", "Frost bites hard against Bloom, but Ember melts it.", "A critter fighting with its own type of move hits a little harder.", "Nobody knows what made the Blightmarsh. The critters there are tougher for it."];
  const pick = list => list[(Date.now() >> 12) % list.length];
  function interact() {
    const P = A.props, [fx, fy] = facing();
    const npc = npcNear();
    if (npc) {
      if (npc.role === "healer") { healAll(); voice(npc.voice, "completion1"); sfx?.sample?.("harpsichord_chime_positive", { vol: 0.5 }); say(`${npc.name}: "All done! Your critters are fully healed. Come back any time."`); return; }
      if (npc.role === "shop") {
        const wait = Math.ceil((S.stallAt + 45_000 - Date.now()) / 1000);
        if (wait > 0) { voice(npc.voice, "refusal3"); say(`${npc.name}: "Sorry, I'm all out! Fresh charms in ${wait} seconds."`); return; }
        S.stallAt = Date.now(); S.charms += 3; S.berries += 1; persist(); voice(npc.voice, "greeting6"); sfx?.sample?.("coin_collect", { vol: 0.5 });
        say(`${npc.name}: "Welcome! Here, on the house: 3 charms and a berry. Good luck out there!"`); return;
      }
      if (npc.role === "gift") {
        const k = `${A.id}:${npc.name}`;
        if (S.gifts.includes(k)) { voice(npc.voice, "farewell9"); say(`${npc.name}: "Good luck out there. The big lake's full of Tidecaps this time of year."`); return; }
        S.gifts.push(k); S.berries += 3; S.charms += 2; persist(); voice(npc.voice, "greeting3"); sfx?.sample?.("coin_collect", { vol: 0.5 });
        say(`${npc.name}: "Hey, a new face! Take these, I've got plenty: 3 berries and 2 charms."`); return;
      }
      if (npc.role === "guide") { voice(npc.voice, "greeting3"); say(`${npc.name}: "Hey! ${pick(TIPS)}"`); return; }
      voice(npc.voice, "greeting1"); say(`${npc.name}: "Hello there. ${pick(LORE)}"`); return;
    }
    const gd = P.guardian;
    if (gd && !S.beaten.includes(A.id) && Math.abs(gd.x - me.x) + Math.abs(gd.y - me.y) <= 1) {
      if (leadIdx() < 0) { say("It stirs, then settles. Your critters are too worn out to face it. Rest first."); return; }
      startWild(critter(gd.s, gd.lv), { guardian: true, name: gd.name }); return;
    }
    const chest = P.chests.find(c => !S.opened.includes(chestKey(c)) && ((c.x === fx && c.y === fy) || (Math.abs(c.x - me.x) + Math.abs(c.y - me.y) === 1)));
    if (chest) {
      S.opened.push(chestKey(chest)); const ch = 2 + (chest.id % 2) + (A.kind === "world" ? 0 : 1), be = 1 + (A.kind === "world" ? 0 : 1); S.charms += ch; S.berries += be; persist();
      sfx?.sample?.("chest_open", { vol: 0.7 }); say(`You opened a chest: ${ch} charms and ${be === 1 ? "a berry" : be + " berries"}!`); return;
    }
    if (P.fire && near(P.fire.x, P.fire.y, 1)) { healAll(); sfx?.sample?.("harpsichord_chime_positive", { vol: 0.6 }); say(S.team.length ? "Your critters warm up by the fire. Everyone's fully healed!" : "The fire crackles. Nice and warm."); return; }
    const bed = P.furn.find(f => f.k === "bed" && fx >= f.x && fx < f.x + f.w && fy >= f.y && fy < f.y + f.h);
    if (bed && A.id === "home") { healAll(); sfx?.sample?.("harpsichord_chime_positive", { vol: 0.5 }); say("You take a quick nap. Your critters curl up too. Everyone's fully healed!"); return; }
    const sign = P.signs.find(sg => sg.x === fx && sg.y === fy);
    if (sign) { say(sign.text); return; }
    const furn = P.furn.find(f => fx >= f.x && fx < f.x + f.w && fy >= f.y && fy < f.y + f.h);
    if (furn) { say({ bookcase: "Rows of old books. One's called \"Critters of the Crags.\" Another is just recipes.", clock: "Tick, tock.", fireplace: "Warm and crackling.", stove: "Something's simmering. Smells good.", shelf: "Jars of berries and a few spare charms (not for you).", plant: "A happy little plant." }[furn.k] ?? null); }
  }
  function hint() {
    const P = A.props, npc = npcNear(), [fx, fy] = facing();
    if (npc) return `Talk to ${npc.name}`;
    if (P.guardian && !S.beaten.includes(A.id) && Math.abs(P.guardian.x - me.x) + Math.abs(P.guardian.y - me.y) <= 1) return `Challenge ${P.guardian.name}`;
    if (P.chests.some(c => !S.opened.includes(chestKey(c)) && Math.abs(c.x - me.x) + Math.abs(c.y - me.y) <= 1)) return "Open the chest";
    if (P.fire && near(P.fire.x, P.fire.y, 1)) return "Rest by the fire";
    if (A.id === "home" && P.furn.some(f => f.k === "bed" && fx >= f.x && fx < f.x + f.w && fy >= f.y && fy < f.y + f.h)) return "Take a nap";
    if (P.signs.some(sg => sg.x === fx && sg.y === fy)) return "Read the sign";
    return null;
  }

  // ---- walking and going places ----
  const blocked = (x, y) => {
    if (x < 0 || y < 0 || x >= A.w || y >= A.h) return true;
    if (SOLID.has(A.tiles[y * A.w + x])) return true;
    const P = A.props;
    if (P.chests.some(c => c.x === x && c.y === y && !S.opened.includes(chestKey(c)))) return true;
    if (P.fire && P.fire.x === x && P.fire.y === y) return true;
    if (P.signs.some(sg => sg.x === x && sg.y === y)) return true;
    if (P.npcs.some(n => n.x === x && n.y === y)) return true;
    if (P.lamps.some(l => l.x === x && l.y === y)) return true;
    if (P.decor.some(d => !d.walk && d.y === y && x >= d.x && x < d.x + (d.w ?? 1))) return true;
    if (P.furn.some(f => !f.flat && x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.h)) return true;
    if (P.guardian && !S.beaten.includes(A.id) && P.guardian.x === x && P.guardian.y === y) return true;
    return false;
  };
  function walk(now) {
    if (me.moving) {
      const k = Math.min(1, (now - me.t0) / me.ms);
      me.fx = me.moving.fx + (me.x - me.moving.fx) * k; me.fy = me.moving.fy + (me.y - me.moving.fy) * k;
      pal.fx = pal.moving ? pal.moving.fx + (pal.x - pal.moving.fx) * k : pal.x; pal.fy = pal.moving ? pal.moving.fy + (pal.y - pal.moving.fy) * k : pal.y;
      if (k < 1) return;
      me.moving = null; pal.moving = null; me.fx = me.x; me.fy = me.y; pal.fx = pal.x; pal.fy = pal.y;
      arrived();
      if (mode !== "walk") return;
    }
    if (mode !== "walk" || dialog || warping || bigMap) return;
    const d = ["up", "down", "left", "right"].find(x => keys.has(x)); if (!d) return;
    me.dir = d; if (d === "left") faceLeft = true; else if (d === "right") faceLeft = false;
    const [dx, dy] = DIRS[d], nx = me.x + dx, ny = me.y + dy;
    if (blocked(nx, ny)) return;
    me.moving = { fx: me.x, fy: me.y }; me.t0 = now; me.step = (me.step + 1) % 4; me.ms = running ? Math.round(STEP_MS * 0.58) : STEP_MS;
    pal.moving = { fx: pal.x, fy: pal.y }; pal.x = me.x; pal.y = me.y;
    me.x = nx; me.y = ny;
  }
  function arrived() {
    S.x = me.x; S.y = me.y;
    const w = A.warps.get(me.x + "," + me.y);
    if (w) { goTo(w.to, w.x, w.y, w.dir); return; }
    const t = A.tiles[me.y * A.w + me.x], pn = placeName();
    if (pn !== place) { place = pn; banner = { text: pn, until: performance.now() + 2500 }; }
    // Encounters come at an even pace: each fight is a set amount of walking through wild ground after the last one
    // (with a little give either way), never back to back, and never a long dry spell while you're in the grass.
    if (A.kind === "room" || getGame()?.phase !== "explore") return;
    const wild = WILD_TILE.has(t), floor = A.kind !== "world" && !wild;
    if (!wild && !floor) return;
    if (wild && Math.random() < 0.35) sfx?.sample?.("grass_shuffle", { vol: 0.25, rate: 0.9 + Math.random() * 0.3 });
    fightSteps -= wild ? 1 : 0.4; // bare cave floor counts for less than the moss
    if (fightSteps > 0 || leadIdx() < 0 || performance.now() - lastFight < 6000) return;
    fightSteps = nextGap(); startWild(encounter(A, me.x, me.y, Math.random));
  }
  const nextGap = () => 11 + Math.floor(Math.random() * 6); // 11 to 16 steps of wild ground between fights
  let fightSteps = nextGap(), lastFight = 0;
  function goTo(to, x, y, dir) {
    const B2 = AREAS[to]; if (!B2) return;
    warping = true; keys.clear(); fade.classList.add("on");
    sfx?.sample?.(B2.kind === "room" || A.kind === "room" ? "creaky_door_short" : "foley_footstep_gravel_1", { vol: 0.5 });
    setTimeout(() => {
      A = B2; S.area = to; me.x = me.fx = x; me.y = me.fy = y; me.moving = null; me.dir = dir ?? "down";
      const [dx, dy] = DIRS[me.dir]; pal.x = pal.fx = x - dx; pal.y = pal.fy = y - dy; pal.moving = null;
      if (blocked(pal.x, pal.y)) { pal.x = pal.fx = x; pal.y = pal.fy = y; }
      S.x = x; S.y = y; persist(); prepArea(A, seed); mm = null;
      place = placeName(); banner = { text: place, until: performance.now() + 2600 };
      report({ type: "wb-pos", x: me.x, y: me.y, a: A.id });
      fade.classList.remove("on"); setTimeout(() => { warping = false; }, 120);
      drawHud(true);
    }, 260);
  }

  // ---- drawing the world ----
  function resize() { const r = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr)); }
  addEventListener("resize", resize);
  function draw(now) {
    const W = canvas.width, H = canvas.height;
    const z = Math.max(2, Math.round(W / (TILE * VIEW_TILES)));
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#120e1c"; ctx.fillRect(0, 0, W, H);
    if (!artReady) { ctx.fillStyle = "#fff3d6"; ctx.font = "16px Inter, sans-serif"; ctx.textAlign = "center"; ctx.fillText("Drawing the world…", W / 2, H / 2); ctx.textAlign = "left"; return; }
    const D = prepArea(A, seed), vw = W / z, vh = H / z, AW = A.w * TILE, AH = A.h * TILE;
    const cx = Math.round(AW < vw ? (AW - vw) / 2 : Math.max(0, Math.min(AW - vw, me.fx * TILE + 8 - vw / 2)));
    const cy = Math.round(AH < vh ? (AH - vh) / 2 : Math.max(0, Math.min(AH - vh, me.fy * TILE + 8 - vh / 2)));
    ctx.save(); ctx.scale(z, z); ctx.translate(-cx, -cy);
    const x0 = Math.max(0, Math.floor(cx / TILE) - 1), x1 = Math.min(A.w - 1, Math.ceil((cx + vw) / TILE) + 1), y0 = Math.max(0, Math.floor(cy / TILE) - 1), y1 = Math.min(A.h - 1, Math.ceil((cy + vh) / TILE) + 1);
    if (D.room) ctx.drawImage(D.room, 0, 0);
    else {
      // moving water underneath, then the ground on top, one chunk at a time
      const wf = Math.floor(now / 260) % 4;
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (D.wet[ty * A.w + tx]) spr(ctx, ((tx * 7 + ty * 3) % 5 === 0 ? "waterb" : "water") + ((wf + tx + ty) % 4), tx * TILE, ty * TILE);
      const S2 = CHUNK * TILE;
      for (let cyy = Math.floor(y0 / CHUNK); cyy <= Math.floor(y1 / CHUNK); cyy++) for (let cxx = Math.floor(x0 / CHUNK); cxx <= Math.floor(x1 / CHUNK); cxx++) ctx.drawImage(chunkOf(A, cxx, cyy), cxx * S2, cyy * S2);
    }
    // everything that stands up, sorted by where its feet are
    const ents = [];
    for (let r = y0; r <= Math.min(A.h + 11, y1 + 9); r++) for (const o of D.things[r] ?? []) if (o.x > cx - 90 && o.x < cx + vw + 90) ents.push({ y: o.y, draw: () => spr(ctx, o.s, o.x, o.y, { flip: o.flip, scale: o.scale ?? 1 }) });
    for (const c of A.props.chests) { const op = S.opened.includes(chestKey(c)); ents.push({ y: c.y * TILE + 15, draw: () => spr(ctx, op ? "chest_open" : "chest", c.x * TILE + 8, c.y * TILE + 15) }); }
    if (A.props.fire) { const f = A.props.fire, k = Math.floor(now / 110) % 4, fx = f.x * TILE + 8, fy = f.y * TILE + 15;
      ents.push({ y: fy, draw: () => { ctx.fillStyle = "rgba(255,170,80,.10)"; ctx.beginPath(); ctx.arc(fx, fy - 6, 34 + (k % 2) * 2, 0, 7); ctx.fill(); spr(ctx, "fire_ring" + k, fx, fy + 2); spr(ctx, "flame" + k, fx, fy - 1); } }); }
    const gd = A.props.guardian;
    if (gd && !S.beaten.includes(A.id)) ents.push({ y: gd.y * TILE + 15, draw: () => { ctx.fillStyle = "rgba(160,230,255,.12)"; ctx.beginPath(); ctx.arc(gd.x * TILE + 8, gd.y * TILE + 2, 22 + Math.sin(now / 300) * 3, 0, 7); ctx.fill(); drawCrit(ctx, gd.s, gd.x * TILE + 8, gd.y * TILE + 15, { t: now, scale: 1.1, flip: me.x < gd.x }); } });
    for (const n of A.props.npcs) ents.push({ y: n.y * TILE + 15, draw: () => person(ctx, n.look, n.x * TILE + 8, n.y * TILE + 15, false, Boolean(n.flip) !== (me.x < n.x), now + n.x * 97) });
    const g = getGame();
    for (const p of g?.players ?? []) {
      if (p.me || p.bot || p.gone || g.phase !== "explore" || (p.area ?? "world") !== A.id) continue;
      let gh = ghosts.get(p.id); if (!gh || gh.a !== A.id) { gh = { a: A.id, x: p.x, y: p.y, px: p.x, py: p.y + 1, left: false }; ghosts.set(p.id, gh); }
      const dx = p.x - gh.x, dy = p.y - gh.y; if (Math.abs(dx) > 0.05) gh.left = dx < 0;
      if (Math.abs(dx) + Math.abs(dy) > 6) { gh.x = p.x; gh.y = p.y; gh.px = p.x; gh.py = p.y; }
      gh.x += dx * 0.18; gh.y += dy * 0.18; gh.px += (gh.x - gh.px) * 0.1; gh.py += (gh.y - gh.py) * 0.1;
      const moving = Math.abs(dx) + Math.abs(dy) > 0.1, look = LOOKS[hash(p.id) % 4];
      ents.push({ y: gh.py * TILE + 14, draw: () => drawCritter(p.lead, gh.px, gh.py, now, 0.85, gh.left) });
      ents.push({ y: gh.y * TILE + 15, draw: () => { person(ctx, look, gh.x * TILE + 8, gh.y * TILE + 15, moving, gh.left, now, 0.9); tag(p.name, gh.x * TILE + 8, gh.y * TILE - 14); } });
    }
    const lead = S.team[leadIdx()];
    if (lead) ents.push({ y: pal.fy * TILE + 14, draw: () => drawCritter(lead.s, pal.fx, pal.fy, now, 1, faceLeft) });
    ents.push({ y: me.fy * TILE + 15, draw: () => { ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(me.fx * TILE + 8, me.fy * TILE + 15, 6, 2.5, 0, 0, 7); ctx.fill(); person(ctx, myLook, me.fx * TILE + 8, me.fy * TILE + 15, Boolean(me.moving) || ["up", "down", "left", "right"].some(d => keys.has(d)), faceLeft, running ? now * 1.6 : now); } });
    ents.sort((a, b) => a.y - b.y).forEach(e => e.draw());
    ctx.restore();
    // light: dark caves with a glow around you, a purple haze in the Blightmarsh, snow falling up north
    const b = A.kind === "world" ? biomeAt(me.x, me.y) : A.kind;
    if (A.kind === "cave" || A.kind === "ruins") { const gr = ctx.createRadialGradient(W / 2, H / 2, 50 * z, W / 2, H / 2, 190 * z); gr.addColorStop(0, "rgba(10,6,24,0)"); gr.addColorStop(1, A.id === "deep" ? "rgba(6,10,30,.82)" : "rgba(10,6,24,.75)"); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
    if (b === "blight") { ctx.fillStyle = "rgba(90,20,60,.18)"; ctx.fillRect(0, 0, W, H); }
    if (b === "snow" || b === "frost") { ctx.fillStyle = "rgba(255,255,255,.9)"; for (let i = 0; i < 46; i++) { const sx = ((i * 97 + now * 0.02 * (1 + (i % 3))) % W), sy = ((i * 53 + now * 0.04 * (1 + (i % 2))) % H); ctx.fillRect(sx, sy, z, z); } }
    if (b === "dunes") { ctx.fillStyle = "rgba(255,200,120,.08)"; ctx.fillRect(0, 0, W, H); }
    if (banner && now < banner.until) {
      const a = Math.min(1, (banner.until - now) / 500);
      ctx.globalAlpha = a; ctx.font = `${12 * z}px "Bebas", Impact, sans-serif`; ctx.textAlign = "center"; const tw = ctx.measureText(banner.text).width;
      ctx.fillStyle = "rgba(14,12,28,.8)"; ctx.fillRect(W / 2 - tw / 2 - 10 * z, 10 * z, tw + 20 * z, 17 * z); ctx.fillStyle = "#fff3d6"; ctx.fillText(banner.text, W / 2, 23 * z); ctx.globalAlpha = 1; ctx.textAlign = "left";
    }
    function drawCritter(sp, x, y, t, a, left) { ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(x * TILE + 8, y * TILE + 14, 7, 2.5, 0, 0, 7); ctx.fill(); drawCrit(ctx, sp, x * TILE + 8, y * TILE + 15, { anim: "side", t, flip: Boolean(left), scale: 0.75, alpha: a }); }
    function tag(text, x, y) { ctx.font = "7px Inter, sans-serif"; ctx.textAlign = "center"; const w = ctx.measureText(text).width + 6; ctx.fillStyle = "rgba(14,12,28,.75)"; ctx.fillRect(Math.round(x - w / 2), Math.round(y - 7), Math.ceil(w), 9); ctx.fillStyle = "#fff"; ctx.fillText(text, x, y); ctx.textAlign = "left"; }
  }

  // ---- the HUD over the world ----
  let hudSig = "";
  function drawHud(force) {
    const g = getGame(); if (!g) return;
    if (force) hudSig = "";
    const left = Math.max(0, Math.ceil(((g.exploreUntil || 0) - clock()) / 1000));
    const sig = [mode, dialog, left, S.charms, S.berries, S.dex.length, JSON.stringify(S.team.map(c => [c.s, c.lv, c.hp, c.xp])), meSeat()?.ready, hint(), g.phase, bigMap, A.id, Math.floor(performance.now() / 1000)].join("|");
    if (sig === hudSig) return; hudSig = sig;
    if (g.phase !== "explore") { hud.replaceChildren(); return; }
    const team = h("div", { class: "wb-team" }, ...S.team.map((c, i) => {
      const mx = maxHp(c), pct = Math.round((c.hp / mx) * 100), ic = critIcon(c.s, 32);
      return h("div", { class: "wb-tc" + (i === leadIdx() ? " lead" : "") + (c.hp <= 0 ? " out" : "") }, ic,
        h("div", {}, h("b", { text: `${nm(c)} ` }, h("small", { text: `Lv ${c.lv}` })), h("div", { class: "wb-hp" }, h("i", { style: { width: pct + "%", background: pct > 50 ? "#5fd067" : pct > 20 ? "#ffd23f" : "#ff5a5a" } })), h("small", { text: `${c.hp}/${mx} HP` })));
    }));
    const mm = String(Math.floor(left / 60)), ss = String(left % 60).padStart(2, "0");
    const ready = meSeat()?.ready;
    const side = h("div", { class: "wb-stats" },
      h("div", { class: "wb-clock" + (left <= 30 ? " soon" : "") }, h("small", { text: "Showdown in" }), h("b", { text: `${mm}:${ss}` })),
      h("div", { class: "wb-bag" }, h("span", { title: "Charms (catch critters)", text: `🔮 ${S.charms}` }), h("span", { title: "Berries (heal in battle)", text: `🫐 ${S.berries}` }), h("span", { title: "Critters seen and caught", text: `📖 ${S.dex.length}` })),
      h("button", { class: "btn small" + (ready ? " on" : ""), disabled: ready, text: ready ? "Ready ✓" : "Ready for the Showdown", onclick: () => report({ type: "wb-ready" }) }));
    const hn = hint();
    hud.replaceChildren(team, side, minimap(),
      hn && !dialog ? h("div", { class: "wb-hint" }, h("kbd", { text: touch ? "A" : "E" }), hn) : null,
      dialog ? h("div", { class: "wb-dialog", role: "status", onclick: closeDialog }, dialog, h("small", { text: touch ? "Tap to close" : "E to close" })) : null,
      leadIdx() < 0 && S.team.length ? h("div", { class: "wb-hint warn", text: "Your critters are worn out. Rest by a fire or visit a clinic." }) : null,
      bigMap ? worldMap() : null);
  }
  // the minimap in the corner, and the big map on M
  const MMCOL = { [T.GRASS]: "#6fbf4f", [T.TALL]: "#3f8f3a", [T.PATH]: "#d8b77a", [T.DOOR]: "#d8b77a", [T.PLAZA]: "#bdb7aa", [T.WATER]: "#3f8fd6", [T.BRIDGE]: "#a8763e", [T.TREE]: "#2f6b35", [T.PINE]: "#2c6b4f", [T.SNOW]: "#eef5fb", [T.DRIFT]: "#cfe0ee", [T.ICE]: "#bfe6f7",
    [T.CAVE]: "#4b3f63", [T.MOSS]: "#3f8f6a", [T.CRYSTAL]: "#9ee6ff", [T.ROCK]: "#6d6a7a", [T.REEDS]: "#7a9a3a", [T.SAND]: "#ead59f", [T.DRY]: "#c9b06b", [T.HOUSE]: "#c0504d", [T.FLOWER]: "#6fbf4f", [T.DEADTREE]: "#5a4636", [T.WALL]: "#16111f", [T.FLOOR]: "#b98b5a", [T.STAIRS]: "#ffd23f", [T.EXIT]: "#ffd23f" };
  const mmBase = new Map();
  let mm = null;
  function areaPicture(X) {
    if (mmBase.has(X.id)) return mmBase.get(X.id);
    const c = document.createElement("canvas"); c.width = X.w; c.height = X.h; const g = c.getContext("2d");
    for (let y = 0; y < X.h; y++) for (let x = 0; x < X.w; x++) { const t = X.tiles[y * X.w + x]; g.fillStyle = X.kind === "world" && biomeAt(x, y) === "blight" && t === T.GRASS ? "#6b4a5e" : MMCOL[t] ?? "#333"; g.fillRect(x, y, 1, 1); }
    mmBase.set(X.id, c); return c;
  }
  function minimap() {
    if (A.kind === "room") return null;
    if (!mm) mm = h("canvas", { class: "wb-mm" + (A.kind === "world" ? " world" : ""), width: String(A.w), height: String(A.h), "aria-hidden": "true", onclick: () => { bigMap = true; drawHud(true); } });
    const g = mm.getContext("2d"); g.drawImage(areaPicture(A), 0, 0);
    for (const p of getGame()?.players ?? []) if (!p.me && !p.bot && !p.gone && (p.area ?? "world") === A.id) { g.fillStyle = "#ffffff"; g.fillRect(p.x - 1, p.y - 1, 3, 3); }
    g.fillStyle = "#ff3b6b"; g.fillRect(me.x - 1, me.y - 1, 3, 3);
    return mm;
  }
  function worldMap() {
    const X = AREAS.world, c = h("canvas", { width: String(X.w * 4), height: String(X.h * 4), "aria-label": "Map of the world" }), g = c.getContext("2d");
    g.imageSmoothingEnabled = false; g.drawImage(areaPicture(X), 0, 0, X.w * 4, X.h * 4);
    g.font = "bold 18px Inter, sans-serif"; g.textAlign = "center";
    const label = (text, x, y, col = "#fff3d6") => { g.lineWidth = 4; g.strokeStyle = "rgba(14,12,28,.85)"; g.strokeText(text, x * 4, y * 4); g.fillStyle = col; g.fillText(text, x * 4, y * 4); };
    for (const [k, x, y] of [["snow", 70, 30], ["lake", 30, 60], ["forest", 100, 124], ["crag", 168, 52], ["dunes", 166, 110], ["blight", 26, 128], ["meadow", 120, 92]]) label(BIOMES[k], x, y, "#cfe8ff");
    for (const tw of TOWNS) label("⌂ " + tw.name, tw.x, tw.y - tw.ry - 1);
    label("⛰ Glimmer Caves", 172, 36, "#ffd23f"); label("⛫ Sunken Ruins", 96, 137, "#ffd23f");
    for (const p of getGame()?.players ?? []) if (!p.me && !p.bot && !p.gone && (p.area ?? "world") === "world") { g.fillStyle = "#ffffff"; g.fillRect(p.x * 4 - 4, p.y * 4 - 4, 8, 8); }
    const wx = A.id === "world" ? me.x : null;
    if (wx !== null) { g.fillStyle = "#ff3b6b"; g.beginPath(); g.arc(me.x * 4, me.y * 4, 7, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke(); }
    return h("div", { class: "wb-bigmap", role: "dialog", "aria-label": "World map", onclick: () => { bigMap = false; drawHud(true); } }, c, h("small", { text: A.id === "world" ? "You're the red dot. Press M or tap to close." : `You're inside ${A.name}. Press M or tap to close.` }));
  }
  // ---------- battles ----------
  // One battle screen for wild fights and the Showdown. The scene is a little canvas; panels and buttons are HTML.
  function battleUI(kind) {
    const scene = h("canvas", { class: "wb-scene", width: "240", height: "135", "aria-hidden": "true" });
    const foeP = h("div", { class: "wb-panel foe" }), myP = h("div", { class: "wb-panel mine" }), msg = h("div", { class: "wb-msg", role: "status", "aria-live": "polite" }), menuEl = h("div", { class: "wb-menu" });
    const timer = h("div", { class: "wb-timer" });
    const root = h("div", { class: "wb-battle " + kind }, h("div", { class: "wb-stage" }, scene, foeP, myP, timer), msg, menuEl);
    over.replaceChildren(root);
    const B = { kind, root, scene, foeP, myP, msg, menuEl, timer, mine: null, foe: null, shown: { mine: 0, foe: 0 }, fx: { mine: null, foe: null }, adv: null, bg: bgKey() };
    return B;
  }
  function panel(el, c, shownHp, isMine, extra) {
    const mx = maxHp(c), pct = Math.max(0, Math.round((shownHp / mx) * 100)), ty = TYPES[SPECIES[c.s].type];
    el.replaceChildren(h("div", { class: "wb-ptop" }, h("b", { text: nm(c) }), h("span", { class: "wb-type", style: { background: ty.color }, text: ty.name.toUpperCase() }), h("span", { class: "wb-lv", text: `Lv ${c.lv}` })),
      h("div", { class: "wb-hp big" }, h("i", { style: { width: pct + "%", background: pct > 50 ? "#5fd067" : pct > 20 ? "#ffd23f" : "#ff5a5a" } })),
      isMine ? h("div", { class: "wb-pbot" }, h("small", { text: `${Math.max(0, Math.round(shownHp))} / ${mx} HP` }), c.xp !== undefined ? h("div", { class: "wb-xp" }, h("i", { style: { width: Math.round(((c.xp ?? 0) / xpNeed(c.lv)) * 100) + "%" } })) : null) : null,
      extra ?? null);
  }
  // battle backdrops, built from the same art as the world: the ground of where you are, things on the horizon
  const BACKDROP = {
    meadow: { sky: ["#8fd3ff", "#d6f1ff"], tile: "grass", n: 3, far: ["tree_green", "tree_lime", "bigbush0", "tree_gold"] },
    lake: { sky: ["#a9dcff", "#e2f4ff"], tile: "sand", n: 4, far: ["tree_lime", "cattail0", "cattail1", "bush0"], water: true },
    forest: { sky: ["#3d6b45", "#7fae6a"], tile: "grass", n: 3, off: 3, far: ["tree_green", "pine_dark", "tree_red", "pine_green", "tree_gold"] },
    snow: { sky: ["#b9d8f5", "#eef7ff"], tile: "snow", n: 4, far: ["pine_teal", "tree_ice", "pine_teal"] },
    cave: { sky: ["#1e1733", "#3a2d5a"], tile: "cave", n: 3, far: ["rock_gbig", "crystal0", "rock_gmid", "crystal0"] },
    village: { sky: ["#ffb36b", "#ffe1a3"], tile: "cob", n: 3, far: ["house_wood", "tree_green", "house_teal"] },
    arena: { sky: ["#f08a4b", "#ffd08a"], tile: "sand", n: 4, far: ["pillar", "statue", "pillar_broken", "pillar"] },
    crag: { sky: ["#c9a27e", "#efd6b4"], tile: "grass", n: 3, far: ["rock_big", "tree_bare", "bigrock", "rock_gbig"] },
    dunes: { sky: ["#ffb86b", "#ffe8b0"], tile: "sand", n: 4, far: ["tree_bare", "rock_big", "pillar_broken"] },
    blight: { sky: ["#3b1d33", "#7a3a52"], tile: "grass", n: 3, off: 3, far: ["bl_eyes", "bl_tentacle", "tree_bare", "bl_spike", "bl_eye"] },
    deep: { sky: ["#0c1430", "#1d3360"], tile: "cave", n: 3, far: ["crystal0", "rock_gbig", "crystal0", "crystal0"] },
    ruins: { sky: ["#1c1a24", "#3a3646"], tile: "cob", n: 3, far: ["pillar", "statue", "pillar_broken", "runestone"] }
  };
  const bgCache = new Map();
  function backdrop(kind) {
    if (bgCache.has(kind)) return bgCache.get(kind);
    const D = BACKDROP[kind] ?? BACKDROP.meadow, cv = document.createElement("canvas"); cv.width = 240; cv.height = 135; const g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
    const sky = g.createLinearGradient(0, 0, 0, 84); sky.addColorStop(0, D.sky[0]); sky.addColorStop(1, D.sky[1]); g.fillStyle = sky; g.fillRect(0, 0, 240, 84);
    if (kind === "arena" || kind === "village") { g.fillStyle = "#fff1b8"; g.beginPath(); g.arc(196, 56, 17, 0, 7); g.fill(); }
    if (kind === "cave") { g.fillStyle = "#9ee6ff"; for (let i = 0; i < 8; i++) { const x = 10 + i * 31; g.beginPath(); g.moveTo(x - 4, 0); g.lineTo(x + 4, 0); g.lineTo(x, 10 + (i % 3) * 7); g.fill(); } }
    // the horizon line of trees or stones, a little smaller for distance
    for (let i = 0, x = -6; x < 250; i++) { const n = D.far[i % D.far.length], f = ART.frames[n], k = n.startsWith("house") ? 0.45 : n.startsWith("bl_") ? 0.32 : 0.7; spr(g, n, x + f[2] * k / 2, 84, { scale: k, alpha: 0.92, flip: i % 2 === 1 }); x += f[2] * k + 4 + (i * 7) % 11; }
    g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(0, 0, 240, 84);
    for (let y = 80; y < 135; y += 16) for (let x = 0; x < 240; x += 16) spr(g, D.tile + ((((x * 7 + y * 3) >> 4) % D.n) + (D.off ?? 0)), x, y);
    if (D.water) for (let x = 0; x < 240; x += 16) spr(g, "water" + ((x >> 4) % 4), x, 72);
    g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, 80, 240, 2);
    bgCache.set(kind, cv); return cv;
  }
  function drawScene(B, now) {
    const g = B.scene.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.drawImage(backdrop(B.bg), 0, 0);
    // the two spots the critters stand on
    const plat = (x, y, w) => { g.fillStyle = "rgba(0,0,0,.22)"; g.beginPath(); g.ellipse(x, y + 2, w, w / 4, 0, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.ellipse(x, y - 1, w - 5, w / 4 - 3, 0, 0, 7); g.fill(); };
    plat(64, 114, 42); plat(178, 80, 36);
    const put = (who, x, y, flip) => {
      const c2 = B[who]; if (!c2) return;
      const fx = B.fx[who]; let dx = 0, alpha = 1, anim = "side", t = now, once = false;
      if (fx) {
        const k = (now - fx.t) / fx.ms;
        if (k >= 1 && fx.kind !== "gone") B.fx[who] = null;
        else if (fx.kind === "lunge") { dx = Math.sin(Math.min(1, k) * Math.PI) * 12 * (flip ? -1 : 1); anim = "atk"; t = now - fx.t; once = true; }
        else if (fx.kind === "hit") { anim = "hurt"; t = now - fx.t; once = true; dx = Math.sin(k * 30) * 2; }
        else if (fx.kind === "faint") { anim = "die"; t = now - fx.t; once = true; alpha = Math.max(0, 1 - Math.max(0, k - 0.6) * 2.5); }
        else if (fx.kind === "in") dx = (1 - k) * (flip ? 70 : -70);
        else if (fx.kind === "shake") dx = Math.sin(k * Math.PI * 6) * 4;
      }
      if (fx?.kind === "gone" || (c2.hp <= 0 && !fx)) return;
      if (fx?.kind === "charm") { g.fillStyle = "#c8b6ff"; g.beginPath(); g.arc(x, y - 10, 7, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.fillRect(x - 2, y - 14, 3, 3); return; }
      g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.ellipse(x + dx, y, 16, 4, 0, 0, 7); g.fill();
      drawCrit(g, c2.s, Math.round(x + dx), y, { anim, t, once, flip, scale: 1.6, alpha });
    };
    put("mine", 64, 114, false); put("foe", 178, 80, true);
  }
  function refreshPanels(B) {
    if (B.foe) panel(B.foeP, B.foe, B.shown.foe, false, B.foeExtra ?? null);
    if (B.mine) panel(B.myP, B.mine, B.shown.mine, true);
  }
  async function tweenHp(B, who, to) {
    const from = B.shown[who], t0 = performance.now(), ms = 450;
    while (alive && B.root.isConnected) { const k = Math.min(1, (performance.now() - t0) / ms); B.shown[who] = from + (to - from) * k; refreshPanels(B); if (k >= 1) break; await sleep(30); }
  }
  // a line of text; waits a moment or until you press a key or tap
  function line(B, text, ms = 1100) {
    B.msg.textContent = text; B.menuEl.replaceChildren();
    return new Promise(res => { let done = false; const fin = () => { if (done) return; done = true; B.adv = null; res(); }; B.adv = fin; setTimeout(fin, ms); });
  }
  function battleKeys(k, e) {
    const B = battle; if (!B || !over.firstChild) return false;
    if ((k === " " || k === "enter" || k === "e") && B.adv) { e.preventDefault(); B.adv(); return true; }
    const n = Number(k); if (n >= 1 && n <= 6) { const b = B.menuEl.querySelectorAll("button:not(:disabled)")[n - 1]; if (b) { e.preventDefault(); b.click(); return true; } }
    return mode === "battle";
  }

  // ---- wild battles ----
  function bgKey() {
    if (A.kind !== "world") return A.id === "deep" ? "deep" : A.kind === "ruins" ? "ruins" : "cave";
    const b = biomeAt(me.x, me.y); return ["bramble", "reed", "camp"].includes(b) ? "meadow" : b === "frost" ? "snow" : b;
  }
  async function startWild(foe, opts = {}) {
    mode = "battle"; keys.clear(); addDex(foe.s); persist();
    sfx?.sample?.("whoosh_1", { vol: 0.5 });
    const B = battleUI("wild"); battle = B; B.bg = bgKey(); B.guardian = Boolean(opts.guardian);
    const ai = leadIdx(); B.act = ai; B.mine = S.team[ai]; B.foe = foe; B.shown = { mine: B.mine.hp, foe: foe.hp };
    B.me = { c: B.mine, st: { atk: 0, def: 0 } }; B.them = { c: foe, st: { atk: 0, def: 0 } };
    B.fx.foe = { kind: "in", t: performance.now(), ms: 500 }; B.fx.mine = { kind: "in", t: performance.now(), ms: 500 };
    refreshPanels(B); drawHud();
    await line(B, opts.guardian ? `${opts.name[0].toUpperCase() + opts.name.slice(1)} rises to face you!` : `A wild ${SPECIES[foe.s].name} appeared!`, 1300);
    await line(B, `Go, ${nm(B.mine)}!`, 800);
    wildMenu(B);
  }
  function endWild(text) { lastFight = performance.now(); mode = "walk"; battle = null; over.replaceChildren(); persist(); sendTeam(); if (text) say(text); drawHud(); canvas.focus({ preventScroll: true }); }
  function wildMenu(B) {
    B.msg.textContent = `What will ${nm(B.mine)} do?`;
    B.menuEl.replaceChildren(
      h("button", { class: "wb-b fight", text: "Fight", onclick: () => moveMenu(B) }),
      h("button", { class: "wb-b charm", text: `Charm (${S.charms})`, disabled: S.charms <= 0, onclick: () => throwCharm(B) }),
      h("button", { class: "wb-b berry", text: `Berry (${S.berries})`, disabled: S.berries <= 0 || B.mine.hp >= maxHp(B.mine), onclick: () => eatBerry(B) }),
      h("button", { class: "wb-b swap", text: "Swap", disabled: S.team.filter((c, i) => c.hp > 0 && i !== B.act).length === 0, onclick: () => swapMenu(B, false) }),
      h("button", { class: "wb-b run", text: "Run", onclick: () => runAway(B) }));
    B.menuEl.querySelector("button")?.focus({ preventScroll: true });
  }
  function moveButtons(B, c, pick, back) {
    const btns = movesAt(c.s, c.lv).map(m => { const M = MOVES[m], ty = TYPES[M.type];
      return h("button", { class: "wb-b mv", style: { "--tc": ty.color }, title: M.text ?? `${ty.name} move, power ${M.power}, ${M.acc}% accuracy`, onclick: () => pick(m) },
        h("b", { text: M.name }), h("small", { text: M.power ? `${ty.name} · ${M.power}` : M.text ?? "Status" })); });
    B.menuEl.replaceChildren(...btns, back ? h("button", { class: "wb-b back", text: "Back", onclick: back }) : null);
    B.menuEl.querySelector("button")?.focus({ preventScroll: true });
  }
  function moveMenu(B) { B.msg.textContent = "Pick a move."; moveButtons(B, B.mine, m => wildTurn(B, { mv: m }), () => wildMenu(B)); }
  function swapMenu(B, forced) {
    B.msg.textContent = forced ? "Who's next?" : "Swap to which critter?";
    B.menuEl.replaceChildren(...S.team.map((c, i) => h("button", { class: "wb-b", disabled: c.hp <= 0 || i === B.act, onclick: () => (forced ? sendIn(B, i, true) : wildTurn(B, { swap: i })) },
      h("b", { text: nm(c) }), h("small", { text: `Lv ${c.lv} · ${c.hp}/${maxHp(c)} HP` }))), forced ? null : h("button", { class: "wb-b back", text: "Back", onclick: () => wildMenu(B) }));
    B.menuEl.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
  }
  async function sendIn(B, i, forced) {
    B.act = i; B.mine = S.team[i]; B.me = { c: B.mine, st: { atk: 0, def: 0 } }; B.shown.mine = B.mine.hp; B.fx.mine = { kind: "in", t: performance.now(), ms: 450 }; refreshPanels(B);
    await line(B, `Go, ${nm(B.mine)}!`, 800);
    if (forced) wildMenu(B);
  }
  async function attack(B, who, mv) {
    const a = who === "mine" ? B.me : B.them, d = who === "mine" ? B.them : B.me, dw = who === "mine" ? "foe" : "mine";
    B.fx[who] = { kind: "lunge", t: performance.now(), ms: 320 };
    const r = useMove(a, d, mv, Math.random, who === "mine" ? `the wild ${SPECIES[B.foe.s].name}` : nm(B.mine));
    await line(B, r.lines[0], 700);
    if (r.hit) { B.fx[dw] = { kind: "hit", t: performance.now(), ms: 420 }; sfx?.sample?.(r.mult > 1 ? "punch_2" : "punch", { vol: 0.5 }); await tweenHp(B, dw, d.c.hp); }
    for (const l of r.lines.slice(1)) { if (/fainted/.test(l)) { B.fx[dw] = { kind: "faint", t: performance.now(), ms: 600 }; sfx?.sample?.("pop_2", { vol: 0.5 }); } await line(B, l, 1000); }
    return r;
  }
  async function foeAttacks(B) { const mv = Math.random() < 0.65 ? bestMove(B.them, B.me, Math.random) : movesAt(B.foe.s, B.foe.lv)[Math.floor(Math.random() * movesAt(B.foe.s, B.foe.lv).length)]; return attack(B, "foe", mv); }
  async function wildTurn(B, pick) {
    B.menuEl.replaceChildren();
    if (pick.swap !== undefined) { await line(B, `Come back, ${nm(B.mine)}!`, 700); await sendIn(B, pick.swap, false); const r = await foeAttacks(B); return afterTurn(B, r, null); }
    const meFirst = first(B.me, B.them, Math.random);
    let rMine = null, rFoe = null;
    if (meFirst) { rMine = await attack(B, "mine", pick.mv); if (!rMine.fainted) rFoe = await foeAttacks(B); }
    else { rFoe = await foeAttacks(B); if (!rFoe.fainted) rMine = await attack(B, "mine", pick.mv); }
    return afterTurn(B, rFoe, rMine);
  }
  async function afterTurn(B, rFoe, rMine) {
    if (B.foe.hp <= 0) return winWild(B);
    if (B.mine.hp <= 0) {
      if (leadIdx() < 0) { await line(B, "You're out of critters that can battle! You hurry back to the campfire…", 1800); healAll(); endWild("Your critters are rested and ready again."); goTo("world", 96, 84, "down"); return; }
      return swapMenu(B, true);
    }
    wildMenu(B);
  }
  async function gainXp(B, c, amount) {
    c.xp = (c.xp ?? 0) + amount; await line(B, `${nm(c)} gained ${amount} XP!`, 900);
    while (c.xp >= xpNeed(c.lv) && c.lv < 40) {
      c.xp -= xpNeed(c.lv); const was = maxHp(c); c.lv++; c.hp = Math.min(maxHp(c), c.hp + (maxHp(c) - was));
      sfx?.sample?.("xylophone_chime_quick", { vol: 0.6 }); refreshPanels(B);
      await line(B, `${nm(c)} grew to level ${c.lv}!`, 1100);
      for (const m of learnsAt(c.s, c.lv)) await line(B, `${nm(c)} learned ${MOVES[m].name}!`, 1100);
    }
    refreshPanels(B);
  }
  async function winWild(B) {
    const xp = xpFrom(B.foe.lv);
    await gainXp(B, B.mine, xp);
    // the rest of the team picks up a little too
    for (const c of S.team) if (c !== B.mine && c.hp > 0) { c.xp = (c.xp ?? 0) + Math.floor(xp / 3); while (c.xp >= xpNeed(c.lv) && c.lv < 40) { c.xp -= xpNeed(c.lv); c.lv++; } }
    if (B.guardian) { S.beaten.push(A.id); S.charms += 5; S.berries += 3; persist(); voice(myVoice, "completion1"); endWild(`The guardian is calm now. You found 5 charms and 3 berries where it slept.`); return; }
    endWild(null);
  }
  async function throwCharm(B) {
    B.menuEl.replaceChildren(); S.charms--; persist();
    await line(B, "You tossed a charm!", 700);
    B.fx.foe = { kind: "charm", t: performance.now(), ms: 2600 }; sfx?.sample?.("glass_ping_small", { vol: 0.5 });
    const chance = catchChance(B.foe), ok = Math.random() < chance, wobbles = ok ? 3 : Math.max(0, Math.min(2, Math.floor(chance * 4 + Math.random())));
    for (let i = 0; i < wobbles; i++) { await line(B, "…", 550); }
    B.fx.foe = null;
    if (!ok) { B.fx.foe = { kind: "shake", t: performance.now(), ms: 400 }; await line(B, ["Oh no, it broke free!", "Almost had it!", "It shook the charm off!"][wobbles] ?? "It broke free!", 1000); const r = await foeAttacks(B); return afterTurn(B, r, null); }
    sfx?.sample?.("gem_collect", { vol: 0.7 });
    B.fx.foe = { kind: "gone", t: performance.now(), ms: 1e9 };
    S.catches++; addDex(B.foe.s);
    const caught = { s: B.foe.s, lv: B.foe.lv, xp: 0, hp: B.foe.hp, nick: null };
    await line(B, `Gotcha! ${SPECIES[caught.s].name} is yours!`, 1300);
    if (B.guardian) { S.beaten.push(A.id); persist(); }
    if (S.team.length < MAX_TEAM) { S.team.push(caught); await line(B, `${SPECIES[caught.s].name} joined your team.`, 1000); return endWild(null); }
    // the team's full: swap someone out, or let it go
    B.msg.textContent = `Your team is full. Send someone home to make room for ${SPECIES[caught.s].name}?`;
    B.menuEl.replaceChildren(...S.team.map((c, i) => h("button", { class: "wb-b", onclick: () => { S.team[i] = caught; endWild(`${nm(c)} headed home, and ${SPECIES[caught.s].name} joined your team.`); } }, h("b", { text: `Send ${nm(c)} home` }), h("small", { text: `Lv ${c.lv}` }))),
      h("button", { class: "wb-b back", text: `Let ${SPECIES[caught.s].name} go`, onclick: () => endWild(`${SPECIES[caught.s].name} scampered back into the wild. It still counts in your book!`) }));
    B.menuEl.querySelector("button")?.focus({ preventScroll: true });
  }
  async function eatBerry(B) {
    B.menuEl.replaceChildren(); S.berries--; const heal = Math.max(20, Math.round(maxHp(B.mine) * 0.45)); B.mine.hp = Math.min(maxHp(B.mine), B.mine.hp + heal); persist();
    sfx?.sample?.("munching_food", { vol: 0.5 }); await line(B, `${nm(B.mine)} munched a berry!`, 800); await tweenHp(B, "mine", B.mine.hp);
    const r = await foeAttacks(B); return afterTurn(B, r, null);
  }
  async function runAway(B) {
    B.menuEl.replaceChildren();
    if (B.guardian) { await line(B, "There's no running from this one!", 1000); return wildMenu(B); }
    const fast = stats(B.mine.s, B.mine.lv).spd >= stats(B.foe.s, B.foe.lv).spd;
    if (fast || Math.random() < 0.6) { sfx?.sample?.("whoosh_1", { vol: 0.4 }); await line(B, "You got away safely!", 900); return endWild(null); }
    await line(B, "Couldn't get away!", 900); const r = await foeAttacks(B); return afterTurn(B, r, null);
  }

  // ---------- the starter pick ----------
  let pickedLocal = null;
  function pickScreen(g) {
    const left = Math.max(0, Math.ceil((g.pickUntil - clock()) / 1000));
    const mine = meSeat()?.starter ?? pickedLocal;
    const card = (sp, i) => { const ty = TYPES[SPECIES[sp].type], ic = critIcon(sp, 96);
      return h("button", { class: "wb-start" + (mine === sp ? " on" : ""), "aria-pressed": String(mine === sp), onclick: () => { pickedLocal = sp; S.team = [critter(sp, 5)]; S.team[0].xp = 0; addDex(sp); persist(); report({ type: "wb-pick", q: i }); sfx?.sample?.("pop_2", { vol: 0.6 }); render(true); } },
        ic, h("b", { text: SPECIES[sp].name }), h("span", { class: "wb-type", style: { background: ty.color }, text: ty.name.toUpperCase() }), h("small", { text: SPECIES[sp].blurb })); };
    over.replaceChildren(h("div", { class: "wb-pick" }, h("h2", { text: "Choose your partner" }),
      h("p", { text: "Ember beats Bloom, Bloom beats Tide, Tide beats Ember. You'll have five minutes to explore and catch more before the Showdown." }),
      h("div", { class: "wb-starts" }, ...STARTERS.map(card)), h("p", { class: "wb-count", text: mine ? `Good pick! Heading out in ${left}s…` : `${left}s to choose` }),
      h("small", { class: "wb-credits", text: "World art: Pixel Crawler by Anokolisa and Pixel Art Top Down by Cainos. Voices: Super Dialogue Audio Pack by Dillon Becker (CC BY 4.0)." })));
  }

  // ---------- the Showdown ----------
  let sd = null; // the battle screen for the Showdown, if one's showing
  function showdown(g) {
    const bt = g.battle;
    if (g.breakUntil || !bt || g.bye) return standings(g);
    if (!sd || sd.id !== bt.id) {
      const B = battleUI("pvp"); B.bg = "arena"; sd = { id: bt.id, B, turn: -1, playing: false };
      B.mine = { ...bt.mine[bt.act], xp: undefined }; B.foe = { ...bt.foe }; B.shown = { mine: B.mine.hp, foe: B.foe.hp }; B.fx.foe = { kind: "in", t: performance.now(), ms: 500 }; B.fx.mine = { kind: "in", t: performance.now(), ms: 500 };
      B.foeExtra = h("small", { class: "wb-left", text: `${bt.foeName} · ${"●".repeat(bt.foeLeft)}${"○".repeat(bt.foeTotal - bt.foeLeft)}` });
      battle = B; refreshPanels(B); sfx?.sample?.("whoosh_1", { vol: 0.5 });
      const fh = hash(bt.foeName); sd.foeVoice = VOICE_OF[LOOKS[fh % 4]][(fh >> 3) % 2]; voice(sd.foeVoice, "confirmation7");
    }
    if (sd.turn !== bt.turn && !sd.playing) playTurn(bt);
  }
  async function playTurn(bt) {
    const s = sd, B = s.B; s.playing = true;
    const firstTime = s.turn === -1; s.turn = bt.turn;
    B.foeExtra = h("small", { class: "wb-left", text: `${bt.foeName} · ${"●".repeat(bt.foeLeft)}${"○".repeat(bt.foeTotal - bt.foeLeft)}` });
    if (firstTime) { await line(B, bt.lines[0] ?? `${bt.foeName} wants to battle!`, 1300); }
    else {
      // replay what happened: the text, with the health bars catching up as it goes
      const newMine = bt.mine[bt.act], swappedMine = B.mine.s !== newMine.s || B.mine.lv !== newMine.lv, swappedFoe = B.foe.s !== bt.foe.s || B.foe.lv !== bt.foe.lv;
      for (const l of bt.lines) {
        if (/used /.test(l)) { const mineUsed = l.startsWith(nm(B.mine)); B.fx[mineUsed ? "mine" : "foe"] = { kind: "lunge", t: performance.now(), ms: 320 }; }
        await line(B, l, 950);
        if (/used /.test(l)) {
          const mineUsed = l.startsWith(nm(B.mine));
          if (mineUsed && !swappedFoe) { if (bt.foe.hp < B.shown.foe) { B.fx.foe = { kind: "hit", t: performance.now(), ms: 420 }; sfx?.sample?.("punch", { vol: 0.5 }); } B.foe.hp = bt.foe.hp; await tweenHp(B, "foe", bt.foe.hp); }
          if (!mineUsed && !swappedMine) { if (newMine.hp < B.shown.mine) { B.fx.mine = { kind: "hit", t: performance.now(), ms: 420 }; sfx?.sample?.("punch", { vol: 0.5 }); } B.mine.hp = newMine.hp; await tweenHp(B, "mine", newMine.hp); }
        }
        if (/fainted/.test(l)) { const mineF = l.startsWith(nm(B.mine)); B.fx[mineF ? "mine" : "foe"] = { kind: "faint", t: performance.now(), ms: 600 }; await sleep(500); }
        if (/sent out|called back/.test(l)) {
          if (l.startsWith(bt.foeName)) { B.foe = { ...bt.foe }; B.shown.foe = bt.foe.hp; B.fx.foe = { kind: "in", t: performance.now(), ms: 450 }; }
          else { B.mine = { ...newMine }; B.shown.mine = newMine.hp; B.fx.mine = { kind: "in", t: performance.now(), ms: 450 }; }
          refreshPanels(B);
        }
      }
      B.mine = { ...newMine }; B.foe = { ...bt.foe }; B.shown = { mine: newMine.hp, foe: bt.foe.hp }; refreshPanels(B);
    }
    s.playing = false;
    const now = getGame()?.battle;
    if (now && now.id === s.id && now.turn !== s.turn) return playTurn(now); // more happened while we were showing this
    pvpMenu(now ?? bt);
  }
  function pvpMenu(bt) {
    const B = sd?.B; if (!B) return;
    if (bt.over) {
      B.menuEl.replaceChildren();
      B.msg.textContent = bt.won === true ? "You won this battle! 🏆" : bt.won === false ? `${bt.foeName} won this one. Next round!` : "A draw!";
      if (!sd.ended) { sd.ended = true; sfx?.play?.(bt.won ? "win" : "lose"); setTimeout(() => (bt.won ? voice(myVoice, "confirmation6") : bt.won === false ? voice(sd.foeVoice, "confirmation6") : null), 700); }
      return;
    }
    if (bt.waiting) { B.msg.textContent = `Waiting for ${bt.foeName}…`; B.menuEl.replaceChildren(); return; }
    const c = bt.mine[bt.act];
    B.msg.textContent = `What will ${nm(c)} do?`;
    const fight = () => { B.msg.textContent = "Pick a move."; moveButtons(B, c, m => { report({ type: "wb-move", mv: m }); B.menuEl.replaceChildren(); B.msg.textContent = `Waiting for ${bt.foeName}…`; }, () => pvpMenu(getGame()?.battle ?? bt)); };
    const swap = () => {
      B.msg.textContent = "Swap to which critter?";
      B.menuEl.replaceChildren(...bt.mine.map((m, i) => h("button", { class: "wb-b", disabled: m.hp <= 0 || i === bt.act, onclick: () => { report({ type: "wb-swap", q: i }); B.menuEl.replaceChildren(); B.msg.textContent = `Waiting for ${bt.foeName}…`; } }, h("b", { text: nm(m) }), h("small", { text: `Lv ${m.lv} · ${m.hp}/${m.max} HP` }))),
        h("button", { class: "wb-b back", text: "Back", onclick: () => pvpMenu(getGame()?.battle ?? bt) }));
      B.menuEl.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
    };
    B.menuEl.replaceChildren(h("button", { class: "wb-b fight", text: "Fight", onclick: fight }), h("button", { class: "wb-b swap", text: "Swap", disabled: bt.mine.filter((m, i) => m.hp > 0 && i !== bt.act).length === 0, onclick: swap }));
    B.menuEl.querySelector("button")?.focus({ preventScroll: true });
  }
  let standSig = "";
  function standings(g) {
    const sig = JSON.stringify([g.round, g.breakUntil > 0, g.bye, g.fights, g.players.map(p => [p.wins, p.losses])]);
    if (sig === standSig && over.firstChild?.classList?.contains("wb-stand")) return; standSig = sig; sd = null; battle = null;
    const rows = [...g.players].sort((a, b) => b.wins - a.wins || b.score - a.score).map(p => h("li", { class: p.me ? "me" : "" },
      h("span", { class: "wb-st-team" }, ...p.team.map(c => { const ic = critIcon(c.s, 32); ic.title = `${SPECIES[c.s].name}, Lv ${c.lv}`; return ic; })),
      h("b", { text: p.name }), h("small", { text: `${p.wins}–${p.losses} · 📖 ${p.dex}` })));
    const title = g.breakUntil ? (g.round + 1 >= g.rounds ? "That's the last round!" : `Round ${g.round + 1} done. Next round soon…`) : g.bye ? "You sit this round out. Here's how the others are doing:" : "Showdown";
    over.replaceChildren(h("div", { class: "wb-stand" }, h("h2", { text: `⚔️ Showdown · Round ${Math.min(g.round + 1, g.rounds)} of ${g.rounds}` }), h("p", { text: title }),
      h("ul", { class: "wb-fights" }, ...g.fights.map(f => h("li", { text: f.over ? (f.winner ? `${f.winner} won (${f.a} vs ${f.b})` : `${f.a} and ${f.b} drew`) : `${f.a} vs ${f.b}: battling…` }))),
      h("ol", { class: "wb-table" }, ...rows)));
  }

  // ---------- keeping in step with the game ----------
  let lastPhase = null;
  function render(force) {
    const g = getGame(); if (!g) return;
    if (g.phase !== lastPhase) {
      const was = lastPhase; lastPhase = g.phase;
      if (g.phase === "explore") {
        over.replaceChildren(); mode = "walk";
        if (!S.team.length) { const sp = meSeat()?.starter ?? STARTERS[0]; S.team = [critter(sp, 5)]; S.team[0].xp = 0; addDex(sp); persist(); }
        sendTeam(true); place = placeName(); banner = { text: place, until: performance.now() + 2500 };
        if (sfx?.loop && !music) music = sfx.loop("bgm_day", 0.22);
        if (was === "pick") { voice(myVoice, "confirmation7"); }
        if (was === "pick") say("Welcome to Brambleton! Wild critters hide in tall grass, reeds, snow and cave moss. Weaken one, then toss a charm. Hold Shift to run, press M for the map, and step through doors to go inside.");
        canvas.focus({ preventScroll: true });
      }
      if (g.phase === "showdown") { sendTeam(true); mode = "showdown"; keys.clear(); dialog = null; battle = null; sd = null; music?.set(0.12, 2); }
    }
    if (g.phase === "pick") { if (force || !over.firstChild) pickScreen(g); return; }
    if (g.phase === "showdown") showdown(g);
  }
  function loop(now) {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    if (!el.isConnected) { if (!offAt) offAt = now; else if (now - offAt > 4000) { destroy(); } return; }
    offAt = 0;
    if (canvas.width < 2 || Math.abs(canvas.getBoundingClientRect().width * Math.min(2, devicePixelRatio || 1) - canvas.width) > 2) resize();
    render(false);
    if (getGame()?.phase === "explore" && mode === "walk") walk(now);
    draw(now);
    if (battle?.root?.isConnected) drawScene(battle, now);
    if (getGame()?.phase === "explore") { drawHud(); const pos = me.x + "," + me.y; if (pos !== lastPos && (!loop.sent || now - loop.sent > 280)) { lastPos = pos; loop.sent = now; report({ type: "wb-pos", x: me.x, y: me.y, a: A.id }); } }
    else hud.replaceChildren();
    if (getGame()?.phase === "pick" && Math.floor(now / 500) !== loop.tick) { loop.tick = Math.floor(now / 500); pickScreen(getGame()); }
  }
  raf = requestAnimationFrame(loop);
  canvas.addEventListener("pointerdown", () => canvas.focus({ preventScroll: true }));
  function destroy() {
    if (!alive) return; alive = false; cancelAnimationFrame(raf);
    removeEventListener("keydown", onKey); removeEventListener("keyup", onKey); removeEventListener("resize", resize);
    music?.stop(); menu.done(); persist();
  }
  return { destroy };
}
