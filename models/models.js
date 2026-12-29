"use strict";
/* THE MODELS. Each is one block here and one folder with three pictures. To add one, copy a block and make its pictures.

   id, name   the folder's name, and what the menu says
   lo, hi     the corners of the frame the pictures were drawn in: left, bottom and right, top
   eye        where they were drawn from: height, distance. A point (x, y, z) in the drawing lands on the picture through these
   glass      the picture on the tube: centre x, centre y, half width, half height, and how far back it is
   spots      what can be clicked: x, y, z, width, height of  power, menuB, drive, close, small
   lamps      where the power lamp and the disk lamp are: x, y, z
   badge      the maker's lettering: x, y, z, size, colour, and "plate" for a dark plate behind it
   signs      colours of the signs on the power and menu keys, and a scale
   glow       how strongly the picture lights the case;  shine, how much of the room shows on the glass
   screen     "amber" gives an amber tube unless the person chooses full colour

   case.jpg   the case with everything switched off          clear.jpg  white where it is solid, darker where you see through
   light.jpg  eight small pictures of how light falls on the case: the picture's four corners (bottom row), then the power lamp,
              the disk lamp and the tube's own heater (top row) */
const MODELS = [
  { id: "smoke", name: "Smoke", lo: [-1.06, -1.12], hi: [1.06, 1.16], eye: [3.7, 5], glass: [0, 0, .764, .567, -.046],
    spots: { power: [-.80, -.90, .09, .125, .10], menuB: [-.665, -.90, .09, .125, .10], drive: [.60, -.90, .09, .54, .19], close: [-.757, .612, -.05, .042, .062], small: [-.713, .612, -.05, .042, .062] },
    lamps: [[-.565, -.90, .08], [.405, -.948, .08]], badge: [-.50, -.925, .08, .078, "#e9e6df"], signs: ["#37352f", "#37352f", 1], glow: 1, shine: .42 },
  { id: "office", name: "Office", lo: [-1.06, -1.19], hi: [1.06, 1.22], eye: [3.7, 5], glass: [0, 0, .719, .533, -.046],
    spots: { power: [-.80, -.975, .098, .125, .10], menuB: [-.665, -.975, .098, .125, .10], drive: [.60, -.965, .09, .54, .17], close: [-.86, .682, 0, .05, .07], small: [-.81, .682, 0, .05, .07] },
    lamps: [[-.565, -.975, .10], [.405, -1.005, .10]], badge: [-.50, -1.000, .10, .070, "#4a4337"], signs: ["#4a4337", "#4a4337", 1], glow: 1.1, shine: .40 },
  { id: "portable", name: "Portable", lo: [-1.05, -.83], hi: [1.05, 1.09], eye: [3.7, 5], glass: [-.185, .010, .699, .518, -.046],
    spots: { power: [.697, -.205, .01, .135, .11], menuB: [.847, -.205, .01, .135, .11], drive: [.772, .075, 0, .31, .23], close: [-.90, .622, -.02, .05, .07], small: [-.85, .622, -.02, .05, .07] },
    lamps: [[.772, -.318, -.02], [.667, .010, 0]], badge: [.618, -.545, -.022, .055, "#e4e2dc"], signs: ["#5a1c05", "#2f2e2b", 1], glow: 1.1, shine: .30, screen: "amber" },
];
