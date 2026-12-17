// Change the look and feel of the world from here.
export const SITE = { small: 'BRICK', name: 'Atlas' };

export const GLOBE = {
  radius: 10,
  tileDeg: 2.1,          // size of one terrain brick (smaller = more detail, slower)
  landmarkUnit: 0.075,   // world size of one landmark "stud unit" (a landmark is about 7 units wide)
  minSeparation: 0.054,  // radians kept between neighbouring landmarks (just enough for two to stand side by side)
  seed: 7,
};

export const COLORS = {
  ocean: ['#4fa9c6', '#5cb5cf', '#69bfd3', '#78c8d8', '#4a9dbd'],
  grass: ['#86bd62', '#97c86b', '#a9d176', '#78b05a', '#b6d57f'],
  sand:  ['#e9d287', '#f0dc98', '#e2c876', '#f4e3a6'],
  snow:  ['#eef1ee', '#e3e9e8', '#f7f8f5'],
  rock:  ['#a8aca6', '#bcc0b9', '#979b96'],
};
