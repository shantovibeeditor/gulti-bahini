// Map geometry only (no drawing). Rects: x, y, w, h, k = look, one = can be jumped through from below.
const r = (k, x, y, w, h, one) => ({ k, x, y, w, h, one: !!one });
const plank = (k, x, y, w) => r(k, x, y, w, 12, true);

const chhad = {
  id: 'chhad', w: 2800, h: 1400,
  solids: [
    r('street', 0, 1330, 2800, 70),
    // A: teal family building, open garage below
    r('bldgA', 0, 880, 540, 290), r('tank', 90, 690, 120, 100), r('stairs', 370, 775, 130, 105),
    plank('bash', 540, 1090, 160), plank('bash', 580, 960, 120),
    // B: building under construction
    r('slab', 700, 1150, 180, 24), r('slab', 1000, 1150, 200, 24),
    r('slab', 700, 1000, 70, 24), r('slab', 870, 1000, 330, 24),
    r('slab', 700, 850, 340, 24), r('slab', 1140, 850, 60, 24),
    plank('crane', 780, 530, 400), plank('bash', 1040, 700, 150),
    plank('bash', 1200, 930, 160),
    // C: tall building with an open flat in the middle
    r('bldgC', 1360, 640, 460, 210), r('bldgC2', 1360, 990, 460, 180),
    r('loft', 1400, 565, 100, 75), plank('board', 1530, 430, 250),
    plank('bash', 1820, 1070, 160), plank('bash', 1820, 760, 110),
    // D: right side, stair shaft in the middle
    r('bldgD', 1980, 850, 360, 320), r('bldgD2', 2470, 770, 330, 400),
    plank('grill', 2340, 850, 130), plank('grill', 2340, 1040, 130),
    r('tank', 2620, 580, 120, 100), plank('balloon', 2070, 560, 200),
    r('cart', 1180, 1282, 96, 48), r('crate', 240, 1282, 52, 48), r('crate', 2620, 1282, 52, 48),
  ],
  water: [],
  spawns: [[60, 840], [290, 840], [120, 1290], [760, 810], [980, 960], [1100, 1110], [1600, 600], [1700, 950], [1580, 1290], [2100, 810], [2260, 810], [2560, 730], [2720, 1290], [2160, 520], [900, 490]],
  items: [[300, 850], [150, 660], [970, 500], [1090, 1120], [930, 970], [1655, 400], [1590, 955], [1590, 1300], [2170, 530], [2150, 820], [2540, 740], [2400, 1300], [620, 1300], [1120, 670]],
};

const gram = {
  id: 'gram', w: 2800, h: 1400,
  solids: [
    r('mati', 0, 1120, 620, 280), r('mati', 620, 1200, 280, 200),
    r('bed', 900, 1345, 600, 55),
    r('mati', 1500, 1180, 300, 220), r('mati', 1800, 1100, 450, 300), r('mati', 2250, 1190, 550, 210),
    // left tin house: two step roof plus a loft
    r('tinTop', 170, 850, 280, 32), r('tinEave', 130, 882, 360, 26), plank('bash', 130, 1010, 170),
    // machan (watch tower)
    plank('machan', 540, 960, 130), plank('machan', 540, 780, 130),
    // palm, rope bridge, pond bridge, boat
    plank('tal', 700, 640, 150), plank('rope', 900, 640, 540),
    plank('shako', 880, 1120, 260), plank('shako', 1270, 1120, 250), plank('nouka', 1090, 1226, 230),
    plank('bash', 1090, 880, 170),
    // banyan branches
    plank('dal', 1500, 970, 190), plank('dal', 1640, 830, 210), plank('dal', 1480, 700, 200), plank('dal', 1620, 550, 210),
    // right tin house
    r('tinTop', 1930, 830, 240, 32), r('tinEave', 1890, 862, 320, 26), plank('bash', 2040, 985, 170),
    // haystack
    r('khor', 2320, 1080, 160, 110), r('khorTop', 2355, 1020, 90, 60),
    plank('machan', 2530, 940, 140), plank('tal', 2560, 690, 150), plank('bash', 2270, 700, 160),
  ],
  water: [{ x: 900, y: 1240, w: 600, h: 105 }],
  spawns: [[70, 1080], [310, 1080], [310, 810], [600, 740], [760, 1160], [1170, 600], [1200, 1180], [1650, 1140], [1740, 790], [1860, 1060], [2050, 1060], [2050, 790], [2280, 1150], [2600, 1150], [2600, 900]],
  items: [[380, 1090], [310, 820], [600, 930], [775, 610], [1170, 610], [1205, 1195], [1175, 850], [1590, 670], [1725, 520], [2050, 800], [2120, 955], [2400, 990], [2635, 660], [2600, 1160]],
};

// River valley. The look is a baked 3D model (tools/bake/valley.js reads these same rectangles), so move a rectangle only together with a new bake.
const nodi = {
  id: 'nodi', w: 3200, h: 1500,
  solids: [
    // left bank, lower terrace, river bed, right terrace, right bank
    r('mati', 0, 1200, 760, 300), r('mati', 760, 1270, 490, 230), r('bed', 1250, 1445, 700, 55), r('mati', 1950, 1270, 450, 230), r('mati', 2400, 1180, 800, 320),
    // left cliff with a cave under it
    r('pahar', 0, 790, 400, 150), r('pahar', 0, 700, 170, 90), r('pathor', 250, 1150, 80, 50),
    // big tree
    plank('dal', 520, 985, 190), plank('dal', 640, 835, 180), plank('dal', 500, 690, 170),
    // cottage on the lower terrace
    r('chal', 850, 1085, 300, 40),
    // rock arch over the river, with the waterfall
    r('pahar', 1330, 730, 560, 120), r('pahar', 1500, 590, 220, 140), plank('tak', 1190, 930, 130), plank('tak', 1900, 900, 110),
    plank('shako', 1230, 1235, 270), plank('shako', 1700, 1235, 270), plank('nouka', 1500, 1338, 200),
    // two storey house on the right terrace
    r('chal', 2050, 890, 310, 40), r('tola', 2050, 1075, 215, 20),
    // right hill and the dome tower
    r('pahar', 2660, 1040, 200, 140), r('pahar', 2860, 900, 340, 280), r('gombuj', 2930, 715, 180, 36), r('khor', 2480, 1122, 110, 58),
    // in the air
    plank('jhuri', 2470, 660, 170), plank('jhula', 900, 640, 180),
  ],
  water: [{ x: 1250, y: 1358, w: 700, h: 87 }],
  spawns: [[80, 1150], [600, 1160], [300, 750], [80, 660], [610, 945], [800, 1230], [1000, 1230], [1000, 1045], [1420, 690], [1610, 550], [1360, 1195], [1840, 1195], [2140, 1035], [2200, 1230], [2200, 850], [2620, 1140], [2750, 1000], [3010, 860], [2550, 620], [980, 600]],
  items: [[180, 1170], [110, 680], [580, 660], [730, 805], [1000, 1240], [1250, 900], [1600, 1310], [1610, 560], [1840, 700], [2130, 1045], [2210, 860], [2550, 630], [3020, 870], [2535, 1090], [990, 610]],
};

export const MAPS = { nodi, chhad, gram };
