// Where the main screen's camera goes.
/** name, icon, what's there, the time of day, then where the camera starts and ends and what it looks at. */
export const SHOTS = [
  // the ones with still on are places the live island can't show, so they stay a picture
  { name: "Hometown Plaza", pic: "plaza", ic: "home", say: "Where everybody ends up", h: 15.6, a: [-0.8, 16.2, 22.9], b: [1, 16.35, 22.7], look: [0.25, 16.25, 17.4], fov: 46, crew: true },
  { name: "Longtooth", pic: "saur", ic: "eye", say: "Dinosaurs. Bring a camera and good shoes", still: true },
  { name: "Ironfall", pic: "iron", ic: "boom", say: "Take a Strider. Flatten a war plant", still: true },
  { name: "Highreach", pic: "aerie", ic: "up", say: "No ground. Open your glider", still: true },
  { name: "Colossus", pic: "titan", ic: "city", say: "Giants live here. So does everybody else", still: true },
  { name: "Quarantine", pic: "quar", ic: "skull", say: "The zombie planet. Hold the line", still: true },
  { name: "Boardwalk Bay", pic: "bay", ic: "wheel", say: "Sun, sand and a big wheel", h: 20.6, a: [-152, 3.2, 398], b: [-138, 5, 404], look: [-102, 10, 334], fov: 50 },
  { name: "The Shifts", pic: "dune", ic: "bolt", say: "Walk like you're not there", still: true },
  { name: "Redspire", pic: "dragon", ic: "bolt", say: "She owns a planet. Go and argue", still: true },
  { name: "Neon Heights", pic: "uptown", ic: "city", say: "The city that doesn't sleep", h: 21.4, a: [166, 19, 27], b: [178, 25, 21], look: [226, 38, 20], fov: 58 },
  { name: "Leviathan", pic: "deep", ic: "fish", say: "Take the submarine. Lock the hatch", still: true },
  { name: "Out past the sky", pic: "space", ic: "star", say: "2,400 stars, and a ship you built yourself", still: true },
  { name: "Cloudbreak", pic: "cloud", ic: "up", say: "Eleven rocks in the sky", h: 7.4, a: [-470, 104, 432], b: [-486, 112, 440], look: [-566, 112, 498], fov: 52 },
  { name: "Port Meridian", pic: "port", ic: "star", say: "Shops, ships and a bowl of noodles", still: true },
  { name: "Ember Isle", pic: "ember", ic: "bolt", say: "The volcano's still on", h: 19.1, a: [470, 12, -404], b: [488, 20, -414], look: [575, 44, -520], fov: 54 },
  { name: "Coral Crown", pic: "coral", ic: "fish", say: "Warm water, soft sand", h: 10.5, a: [100, 17, 728], b: [82, 21, 718], look: [88, 2, 640], fov: 54 }
];
