// Picture boards: a daily whose yards draw a picture. Each entry takes the place of that day's board when the
// puzzle files load (ui/puzzles.js). Pure data plus isPic(), with no DOM: records.js and the Worker import it too.
// col = each yard's color, names = what Sniff calls it, pic = how many yards draw the picture (they come first;
// the rest are background), dark = yards where a paw without an outline gets the white edge.
export const PICS = {
  'kd:2027-01-01': { n: 8, r: 'ddaaafffgdaaaaffgdabaccfgdaaacffadaaaaffaaaaaaafeaaaaaaheeehhhhh', s: '60351472', g: 'easy', lv: 1, st: 8, pic: 3, dark: [1],
    col: ['#FFDC4E', '#3E3648', '#FF9238', '#C6ECFC', '#3C84C6', '#9AD6F6', '#7CBCEC', '#4C9ADA'],
    names: ['yellow', 'black', 'orange', 'pale blue', 'dark blue', 'sky blue', 'blue', 'sea blue'] },
  'd:2027-01-01': { n: 10, r: 'jjjjjjjjjjjjaaaaaajjhaabbbbaajaabbccbbaaabbccccbbaabccddccbaabcddddcfaeeedggdcffeeeeigffffeeeegggfff', s: '9207358146', g: 'easy', lv: 2, st: 13, pic: 6, dark: [],
    col: ['#FF7B86', '#FFB061', '#FFE36B', '#86DD8C', '#FFFFFF', '#DFE3F8', '#C6ECFC', '#7CBCEC', '#AFC9FA', '#9AD6F6'],
    names: ['pink', 'orange', 'yellow', 'green', 'white', 'lavender', 'pale blue', 'deep blue', 'periwinkle', 'sky blue'] },
  'hd:2027-01-01': { n: 10, r: 'jjjaaaafhhjjjaaaafffjjaaaaaaffjjjbbbbiifjjjbbccciigggbbbbiiiggddddddiiggeeeeddeigeeeeeedeieeeeeeeeei', s: '9741538602', g: 'hard', lv: 5, st: 22, pic: 5, dark: [0],
    col: ['#4A4760', '#FFFFFF', '#FF9A3D', '#F0506A', '#E4EEFB', '#A9B4F3', '#73A4E3', '#8CCDE9', '#B9D9FB', '#8DBBF0'],
    names: ['black', 'white', 'orange', 'red', 'frosty white', 'lavender', 'deep blue', 'teal', 'pale blue', 'sky blue'] },
  'xd:2027-01-01': { n: 10, r: 'hhhhaajjjjhihaaaajjjhihbbbbgjghffbccbgggfffbccbgggfffbbbbgggffdbbbbdggfddddddddgfdfeeeegdgffffeegggg', s: '4180537962', g: 'hard', lv: 5, st: 26, pic: 5, dark: [],
    col: ['#FF7480', '#FBFBFF', '#6BD0F7', '#E0485E', '#FFB53C', '#8292E0', '#6474C8', '#525FAF', '#FFE98A', '#8B7AD2'],
    names: ['pink', 'white', 'light blue', 'red', 'orange', 'periwinkle', 'blue', 'navy', 'yellow', 'purple'] },
};
export const isPic = (id) => Object.hasOwn(PICS, id);
