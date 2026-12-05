const PEOPLE={rachel:{name:"Rachel",home:"Gaithersburg, MD"},brittany:{name:"Brittney",home:"St. Pete, FL"}};
const gf=(from,to)=>"https://www.google.com/travel/flights?q="+encodeURIComponent(`Flights to ${to} from ${from} on 2027-02-10 through 2027-02-13 nonstop`);

/* scene: palette for the painted postcard (sky top, sky bottom, land, accent) + motif */
const DEST=[
{id:"pr",name:"Puerto Rico",where:"El Yunque, Fajardo & the karst country",
 tagline:"Rainforest, a glowing bay, and a cave window over a valley",
 scene:{sky:["#F6C58B","#E77B6A"],land:"#1E5B3E",land2:"#2F7A4F",motif:"rainforest"},
 passport:false,
 pitch:"No passport, the cheapest flights for both of you, and the only tropical rainforest in the US national forest system. Puerto Rico has 17 bird species found nowhere else, and a good birder can see most of them in a few days. The timing is lucky too: the new moon is Feb 6, so the moon is only a thin crescent the night you kayak, and the bioluminescent bay glows brightest in the dark.",
 tags:["No passport","17 endemic birds","Bio bay kayak","Cave hike","Monkey island boat"],
 flights:{rachel:{from:"BWI",to:"SJU",air:"Southwest, Spirit, Frontier; United from IAD",ft:"3h 45m",dd:"~7h 30m",lo:240,hi:380},
          brittany:{from:"TPA",to:"SJU",air:"Southwest, Spirit, Frontier, JetBlue",ft:"2h 40m",dd:"~5h 30m",lo:170,hi:290}},
 lodging:{total:600,desc:"2-bedroom casita near Río Grande / Luquillo, 3 nights (~$200/night, February is high season)"},
 car:{total:260,desc:"Compact car, 4 days + gas & tolls (AutoExpreso toll pass from the rental company)"},
 daily:"$70–110/day each (bio bay kayak ~$65, Cueva Ventana tour ~$25, El Morro $10)",
 watch:"El Yunque no longer needs a reservation: the La Coca gate on PR-191 opens at 8am, first come first served, and shuts when about 200 cars are inside, so arrive by 7:45. Mt. Britton's tower and the upper peak trails are closed for work through about April 2027, and La Mina and Big Tree trails have been closed for years, so check the forest's alerts page the week before. Bio bay kayak tours cancel in heavy rain; book Thursday and keep Friday night as a backup.",
 birds:"Puerto Rican tody, Puerto Rican emerald, green mango, Puerto Rican woodpecker, Puerto Rican spindalis, Puerto Rican lizard-cuckoo, Puerto Rican tanager, Puerto Rican bullfinch, Puerto Rican oriole, Puerto Rican parrot (wild flock at Río Abajo), Puerto Rican owl at dusk, plus wintering warblers from home.",
 cute:"Coquí tree frogs singing every night, iguanas sunning on every wall, maybe wild parrots, and an optional boat ride around Cayo Santiago, an island of free-roaming monkeys off Humacao (you circle it; nobody lands).",
 spots:"El Yunque's PR-191 road stops and Yokahú Tower for todies and tanagers; Río Abajo State Forest (by Cueva Ventana) for the reintroduced Puerto Rican parrots, best early; Las Cabezas mangroves for herons and white-cheeked pintail. A half-day with a local bird guide is worth it to pick up the owl and the harder endemics.",
 book:["Bio bay kayak tour for Thu Feb 11 (Laguna Grande, Fajardo), 2–3 weeks ahead", "Cueva Ventana guided-tour time slot for Fri (tours are required now)", "Rental car at SJU, since February sells out", "Optional: a dawn bird guide for El Yunque or Río Abajo", "Optional for Brittney: a boat around Cayo Santiago, the monkey island, if you swap it in for the west-side day"],
 days:[
  ["Wed Feb 10", "Morning flights land around midday. Pick up the car, 40 minutes east to your casita near Luquillo. Sunset walk on Luquillo beach, dinner at the Luquillo kioskos (the row of food stalls), coquí frogs singing all night."],
  ["Thu Feb 11", "At the El Yunque gate by 7:45 to beat the car cap. Bird the road pull-offs and Yokahú Tower while it's cool, then a short trail to a waterfall swim (Juan Diego Falls) and lunch in Río Grande. Nap. Night: guided kayak into Laguna Grande bio bay, which glows blue-green with every paddle stroke."],
  ["Fri Feb 12", "Early drive west (about 1h 45m). Dawn in Río Abajo State Forest listening for the wild Puerto Rican parrot flock, then the guided Cueva Ventana hike: a cave mouth framing the whole Río Grande de Arecibo valley. Lunch in the karst country. Swap option for Brittney: stay east for Las Cabezas mangroves and a boat around Cayo Santiago, the monkey island."],
  ["Sat Feb 13", "Check out early and spend the morning in Old San Juan, 15 minutes from the airport: El Morro fort (opens 9am), the blue cobblestones, mofongo for lunch. Afternoon flights home."]
 ],
 photoq:"El Yunque rainforest Cueva Ventana Puerto Rico",
 w:{cute:2,monkeys:2,birds:2,caves:2,wild:2,culture:2,nightlife:1,hot:1,mild:1,cheap:2,easydrive:1,driving:1,noBorder:3,biolum:3,pack:1,mix:2}},

{id:"yuc",name:"Yucatán",where:"Valladolid, Río Lagartos & the cenotes",
 tagline:"Swim in cave cenotes, then boat past thousands of flamingos",
 scene:{sky:["#BFE3E8","#7CC3C9"],land:"#2E6C49",land2:"#D86A8E",motif:"flamingo"},
 passport:true,
 pitch:"Fly into Cancún but skip it entirely. Two hours inland, Valladolid is a colonial town ringed by cenotes: limestone caves full of clear water you can swim in. An hour north, Río Lagartos holds one of the biggest flamingo concentrations in the Americas all winter, plus two birds that live almost nowhere else: the Mexican sheartail hummingbird and the Yucatan wren. The lowest total cost of any option.",
 tags:["Flamingos","Spider monkeys","Cave swims","Maya ruins","Cheapest lodging","Passport"],
 flights:{rachel:{from:"IAD",to:"CUN",air:"United nonstop IAD 8:17am, lands 12:10pm (~$750 RT with the Sat 4:55pm home, checked Dec 4). Southwest BWI 8:40am lands 12:45pm, ~$900 RT",ft:"3h 55m",dd:"~10h (incl. 2h drive)",lo:650,hi:900},
          brittany:{from:"TPA",to:"CUN",air:"Breeze nonstop TPA 11:00am, lands 12:56pm, within an hour of Rachel (~$310 RT, checked Dec 4)",ft:"1h 55m",dd:"~8h (incl. 2h drive)",lo:310,hi:450}},
 lodging:{total:330,desc:"Boutique hotel or colonial house in Valladolid, 3 nights (~$110/night)"},
 car:{total:260,desc:"Compact car with full Mexican liability insurance, 4 days + gas & ~$30 toll each way"},
 daily:"$50–80/day each (birding boat ~$100–140 per boat, Chichén Itzá ~$40, cenotes $5–10)",
 watch:"Valladolid runs on Central time, an hour behind Cancún, so add that hour when you plan the drive to your flights. The 180D toll road is fast and easy; avoid driving after dark and pay at gas stations in pesos, counting your change. Buy the rental's full liability insurance up front, since quotes without it are fake-cheap. Land together: Rachel's United 8:17am from Dulles lands 12:10pm and Brittney's Breeze lands 12:56pm, so you meet at the airport around 1pm. Rachel's Sat United home leaves 4:55pm, after the monkey walk.",
 birds:"American flamingo, Mexican sheartail, Yucatan wren, roseate spoonbill, reddish egret, boat-billed heron, Yucatan jay, Yucatan woodpecker, turquoise-browed motmot, orange oriole, yellow-lored parrot.",
 cute:"Spider and howler monkeys in the Punta Laguna village reserve, coatis (striped-tail raccoon cousins) wandering the ruins, flamingos by the thousand, crocodiles and iguanas.",
 spots:"Río Lagartos by boat at sunrise and the scrub at the edge of town (sheartail, wren); Ek Balam's grounds right at opening; the Dzitnup cenote road outside Valladolid. Ask for a birding guide, not the standard flamingo loop, so the boat stops for the specialties.",
 book:["Rental car from CUN with full insurance included", "Sunrise birding boat at Río Lagartos for Thu, with a bird-specialist guide", "Valladolid hotel (2 rooms or a 2-bed suite)", "Flights home leaving Cancún after 3pm on Sat, so the monkey walk fits", "Punta Laguna monkey walk with a village guide, Sat 7am (cash, ~$15 each plus guide tip)", "Passports valid for the whole trip; Mexico's entry form is now digital"],
 days:[
  ["Wed Feb 10", "Land in Cancún around midday, pick up the car, 2 hours on the toll road to Valladolid (set your watch back an hour). First swim at Cenote Zací, right in town. Dinner on the main square."],
  ["Thu Feb 11", "Leave at 5:45am for Río Lagartos (1h 10m). Sunrise birding boat: flamingos, spoonbills, crocodiles and the sheartail. Look at the pink salt ponds at Las Coloradas (photos only, no swimming). On the way back, climb Ek Balam's big pyramid and swim in its cenote, with coatis wandering the grounds."],
  ["Fri Feb 12", "Chichén Itzá right at 8am opening, before the tour buses arrive from Cancún around 10:30. Afternoon in the cave cenotes Xkekén and Samulá, where a shaft of light hits the water."],
  ["Sat Feb 13", "Monkey morning. Leave Valladolid at 6am for Punta Laguna (about 50 minutes), where a village guide walks you to the spider monkey troops while they feed, with howlers calling overhead and a quiet lagoon at the end. Leave by 9am for Cancún (about 2 hours, and the clock jumps an hour ahead). Be at the airport 3 hours before your flight. If your flights must leave earlier, do the walk Friday at 4pm instead and drive back before dark."]
 ],
 photoq:"Rio Lagartos flamingos Valladolid cenote Samula",
 w:{cute:2,monkeys:3,gator:1,birds:3,caves:3,wild:2,culture:2,hot:2,cheap:3,driving:2,pack:2,swimcave:3,flamingo:3}},

{id:"jam",name:"Jamaica",where:"Montego Bay hills, Cockpit Country & Black River",
 tagline:"Hummingbirds landing on your finger, caves, and a river safari",
 scene:{sky:["#FFE29A","#F2A65A"],land:"#245C2E",land2:"#3E8A3E",motif:"hills"},
 passport:true,
 pitch:"Skip the all-inclusive strip. Jamaica has more endemic birds than any other Caribbean island (about 30), and at Rocklands Bird Sanctuary the national bird, the doctor bird hummingbird, will drink from a feeder in your hand. Add a crocodile river safari, a cave, waterfalls, and a glowing lagoon at night under a dark new-moon sky.",
 tags:["~30 endemic birds", "Hand-feed hummingbirds", "Caves", "River safari", "Passport"],
 flights:{rachel:{from:"BWI",to:"MBJ",air:"Southwest (twice daily)",ft:"3h 40m",dd:"~8h 30m",lo:360,hi:520},
          brittany:{from:"TPA",to:"MBJ",air:"Breeze (Wed & Sat only, which fits these dates)",ft:"2h 05m",dd:"~6h 45m",lo:220,hi:360}},
 lodging:{total:420,desc:"Hillside villa or guesthouse above Montego Bay, 3 nights (~$140/night)"},
 car:{total:450,desc:"Local driver-guide for 2 days instead of a rental (driving is on the left)"},
 daily:"$60–100/day each (Rocklands ~$20, Black River safari ~$30, Luminous Lagoon ~$40, rafting ~$75)",
 watch:"Hurricane Melissa hit western Jamaica hard in October 2025. Most attractions had reopened by spring 2026, with YS Falls back in January and the Black River safari boats running again by March, but confirm each stop is open when you book. Brittney's Breeze flight only runs Wednesdays and Saturdays, which lines up exactly with Feb 10 and Feb 13.",
 birds:"Red-billed streamertail (doctor bird), Jamaican tody, Jamaican mango, orangequit, Jamaican woodpecker, yellow-billed and black-billed parrots, Jamaican lizard-cuckoo, chestnut-bellied cuckoo, arrowhead warbler, Jamaican spindalis, Jamaican owl at dusk.",
 cute:"Hummingbirds landing on your finger, crocodiles on the Black River, bats in the caves, and an optional ride where the horses swim out into the sea near Montego Bay (check it's running).",
 spots:"Rocklands Bird Sanctuary (feeding in the afternoon); Cockpit Country around Windsor and Barbecue Bottom Road with a local guide for parrots and cuckoos; the Black River morass for herons, egrets and crocodiles.",
 book:["Brittney's Breeze fare early: only two flights a week", "Driver-guide for Thu and Fri", "Dawn bird guide for Rachel on Thu or Fri", "Luminous Lagoon night boat (Glistening Waters) and Martha Brae rafting"],
 days:[
  ["Wed Feb 10", "Rachel lands late morning or midday and Brittney about 1:30pm. Straight to Rocklands Bird Sanctuary, 25 minutes from the airport, for the late-afternoon feeding, when doctor birds and orangequits come to your hand."],
  ["Thu Feb 11", "South-coast day with your driver (about 1h 45m each way): YS Falls in the morning, then the Black River safari through the mangroves (crocodiles, egrets, herons). Optional rum tour at Appleton Estate on the way back."],
  ["Fri Feb 12", "Dawn bird walk for Rachel in the Cockpit Country foothills with a local guide while Brittney sleeps in. Then Green Grotto Caves and Martha Brae bamboo rafting near Falmouth. After dark, swim or boat in the Luminous Lagoon at Glistening Waters."],
  ["Sat Feb 13", "Breakfast with a view, short ride to MBJ for midday flights home."]
 ],
 photoq:"Rocklands Bird Sanctuary Jamaica doctor bird YS Falls",
 w:{cute:2,handbird:3,gator:1,birds:3,caves:2,wild:3,culture:1,hot:2,mix:2,nodrive:2,biolum:2,handsoff:1}},

{id:"cr",name:"Costa Rica",where:"Arenal Volcano & La Fortuna",
 tagline:"A real volcano, hot springs, sloths, and the best birding on this list",
 scene:{sky:["#CFE5DA","#8EC2A9"],land:"#1F4D35",land2:"#3B7356",motif:"volcano"},
 passport:true,
 pitch:"The strongest pick for birding (over 900 species in a country the size of West Virginia) and for cute animals: sloths, tree frogs, monkeys and toucans. Base at La Fortuna under Arenal Volcano for hanging bridges through the canopy, a lava-field hike, and natural hot springs at night. The catch is flights: Rachel's is the longest on the list and Brittney's Tampa nonstop flies only Wednesdays and Saturdays.",
 tags:["900+ bird species", "Sloths", "Volcano", "Hot springs", "Hanging bridges", "Passport"],
 flights:{rachel:{from:"IAD",to:"SJO",air:"United",ft:"~4h 45m",dd:"~8h 30m",lo:450,hi:650},
          brittany:{from:"TPA",to:"SJO",air:"Breeze (Wed & Sat only, which fits these dates)",ft:"3h 15m",dd:"~6h 45m",lo:250,hi:400}},
 lodging:{total:420,desc:"2 nights in La Fortuna, 1 near the airport (~$140/night; February is peak dry season)"},
 car:{total:360,desc:"Small SUV with the mandatory insurance, 3 days + gas"},
 daily:"$70–110/day each (bird guide ~$60–80, hanging bridges ~$30, hot springs $30–70)",
 watch:"Breeze flies Tampa–San José only Wed and Sat (about 6:40am out, landing around 9am), which lines up exactly with Feb 10 and 13. Pick a United flight for Rachel that lands by early afternoon so you reach La Fortuna before dark, since Costa Rican roads are hard at night. Rental quotes rarely include the mandatory insurance; budget for it. Rachel's flight is over the 4-hour goal.",
 birds:"Keel-billed toucan, collared aracari, crested guan, great curassow, snowcap and other hummingbirds, sunbittern on the rivers, Montezuma oropendola, many tanagers. Resplendent quetzal is possible around Poás on the drive, not at Arenal.",
 cute:"Sloths (a guided sloth walk in La Fortuna almost always finds a few), red-eyed tree frogs and poison-dart frogs on the night walk, howler monkeys, coatis and toucans.",
 spots:"Arenal Observatory Lodge grounds at dawn (sells day passes to non-guests); Mistico Hanging Bridges for canopy-level birds; La Paz Waterfall Gardens' hummingbird garden on the drive; the cloud forest near Vara Blanca for a shot at a quetzal.",
 book:["Brittney's Breeze fare: only two flights a week","Guided sloth walk and night frog walk in La Fortuna","SUV rental with insurance included in the quote","6am bird guide at Arenal Observatory Lodge","Hot springs entry (Ecotermales sells timed slots)"],
 days:[
  ["Wed Feb 10", "Brittney lands around 9am, Rachel around midday. Lunch near the airport, then straight to La Fortuna (about 3 hours) to arrive before dark. Evening soak in the hot springs."],
  ["Thu Feb 11", "6am guided birding on the Arenal Observatory Lodge grounds. Mistico Hanging Bridges, then the 1968 lava-flow trail in Arenal Volcano National Park. Night walk for red-eyed frogs and sloths."],
  ["Fri Feb 12", "Morning sloth walk, then La Fortuna Waterfall. After lunch, drive back over the mountains via La Paz Waterfall Gardens' hummingbird garden (about 2½ hours, plus the visit) and stay in Alajuela near the airport."],
  ["Sat Feb 13", "Early flights home: Brittney's Breeze leaves around 9am; Rachel's United later in the day."]
 ],
 photoq:"Arenal Volcano La Fortuna hanging bridges toucan",
 w:{cute:3,sloth:3,monkeys:2,handbird:1,birds:3,wild:3,mild:3,pack:2,driving:2,hotsprings:3,stretch:1,caves:0}},

{id:"nola",name:"New Orleans",where:"Bayou birding, the swamp & Cajun country",
 tagline:"The day after Mardi Gras: a quiet city, swamps and a heron rookery",
 scene:{sky:["#4B3A78","#C25A8C"],land:"#2A2448",land2:"#E3B341",motif:"city"},
 passport:false,
 pitch:"Mardi Gras is Tuesday Feb 9, so you arrive on Ash Wednesday as the city exhales: no parade crowds, hotel prices back to normal, beads still in the oak trees. Spend the days on swamps, with the Barataria boardwalk, a small-boat swamp tour, and a day trip to Lake Martin, a cypress rookery where egrets and herons are starting to nest. Nights are for music and great food. The shortest travel day for both of you, with no passport.",
 tags:["Day after Mardi Gras", "Gator swamp tour", "Rookery birding", "No passport", "Shortest flights", "Cool weather"],
 flights:{rachel:{from:"BWI",to:"MSY",air:"Southwest, Frontier",ft:"2h 45m",dd:"~5h 45m",lo:240,hi:400},
          brittany:{from:"TPA",to:"MSY",air:"Southwest, Spirit",ft:"1h 45m",dd:"~4h 30m",lo:180,hi:320}},
 lodging:{total:600,desc:"Small hotel in the Marigny, Quarter or Garden District, 3 nights (~$200/night once Mardi Gras is over)"},
 car:{total:110,desc:"One-day rental for the Lake Martin trip; streetcar and rideshare otherwise"},
 daily:"$80–120/day each (swamp tour ~$50, great food everywhere)",
 watch:"Feb 10 is Ash Wednesday: Carnival ended at midnight, so you miss the parades but also the crowds and the Mardi Gras prices. Some hotels still have Mardi Gras minimum stays that include Tuesday night, so pick one whose package doesn't cover Feb 10. Mid-February highs are around 65°F; pack layers.",
 birds:"Great and snowy egrets, little blue and tricolored herons, anhinga, black-crowned night-heron, American white pelican, wintering ducks, red-shouldered hawk, pileated woodpecker. Roseate spoonbills start returning to Lake Martin in late winter, so they're a maybe.",
 cute:"Alligators on the swamp tours (some carry a baby gator you can hold), turtles stacked on logs, raccoons on the bayou, and Audubon Zoo as a rainy-day backup.",
 spots:"Barataria Preserve boardwalks (Jean Lafitte park, 30 minutes from town); Lake Martin's levee road and a small-boat tour on the lake; City Park's lagoons for an easy in-town walk.",
 book:["Hotel starting Wed Feb 10 (check it isn't inside a Mardi Gras minimum stay)", "Small-boat swamp tour for Fri", "Lake Martin boat tour and a one-day rental car for Thu", "A cooking class or food tour for Wed evening, optional"],
 days:[
  ["Wed Feb 10", "Fly in by midday on Ash Wednesday. Afternoon on the boardwalks of the Barataria Preserve, 30 minutes away (herons, gators, turtles on logs). Dinner in the Marigny and live music on Frenchmen Street."],
  ["Thu Feb 11", "Pick up the rental car at 6am and drive to Lake Martin near Breaux Bridge (about 2h 15m). Morning boat tour among the rookery's egrets and herons, then boudin and crawfish étouffée, and zydeco at a café in Breaux Bridge if anything is on."],
  ["Fri Feb 12", "Morning small-boat swamp tour through cypress and gators (some carry a baby gator to hold). Afternoon in the Garden District, then Audubon Zoo or City Park. Dinner somewhere old and fancy."],
  ["Sat Feb 13", "Beignets, then fly home."]
 ],
 photoq:"New Orleans Barataria Preserve Lake Martin rookery swamp tour",
 w:{cute:1,gator:3,culture:3,nightlife:3,cold:3,noBorder:3,nodrive:2,birds:1,wild:1,festival:2,mix:1,shortflight:1}}
];

const QUIZ=[
 {id:"morning",q:"Pick the morning you'd be most excited about.",opts:[
  {t:"A sunrise boat through thousands of flamingos",s:"Pink everywhere, crocodiles on the bank",w:{flamingo:3,birds:1}},
  {t:"A misty forest trail hunting a bird I've never seen",s:"Binoculars up, coffee in a thermos",w:{birds:2,mild:1,wild:1}},
  {t:"Climbing into a cave with old drawings on the walls",s:"Shafts of light, cool rock",w:{caves:3}},
  {t:"Beignets, then a brass band on a street corner",s:"Music, food, old neighborhoods",w:{festival:3,culture:1}}]},
 {id:"birding",q:"How big a part of this trip should birding be?",opts:[
  {t:"The main event. I'd hire a guide for a dawn outing.",w:{birds:3}},
  {t:"A great bonus, a few good spots",w:{birds:1.5}},
  {t:"Not a priority",w:{birds:-1,culture:1}}]},
 {id:"critters",q:"Which animal moment would make your day?",optional:true,opts:[
  {t:"A sloth napping right above the trail",s:"Bonus: tiny red-eyed frogs at night",w:{cute:1,sloth:3}},
  {t:"Monkeys swinging through the trees",w:{cute:1,monkeys:3}},
  {t:"A hummingbird drinking from my hand",w:{cute:1,handbird:3}},
  {t:"Holding a baby gator on a swamp boat",w:{cute:1,gator:3}}]},
 {id:"water",q:"Pick one water experience.",opts:[
  {t:"Swim in an underground cave pool",s:"Cenotes",w:{swimcave:3}},
  {t:"Kayak a bay that glows when you paddle",s:"Bioluminescence",w:{biolum:3}},
  {t:"Soak in hot springs under a volcano",w:{hotsprings:3}},
  {t:"I'd rather stay dry",w:{dry:1,cold:1}}]},
 {id:"weather",q:"What weather do you want in February?",opts:[
  {t:"Hot and sunny, 80s",w:{hot:2}},
  {t:"Warm days, cool misty mornings",w:{mild:2}},
  {t:"Jacket weather is fine (60s)",w:{cold:2}},
  {t:"Don't care",w:{}}]},
 {id:"passport",q:"Passport and customs?",opts:[
  {t:"I'd rather skip it",w:{noBorder:2.5}},
  {t:"No problem either way",w:{}}]},
 {id:"budget",q:"How do you feel about cost?",opts:[
  {t:"As cheap as possible",w:{cheap:3,stretch:-2}},
  {t:"Around $1,000 for flight + my half of lodging",w:{cheap:1}},
  {t:"I'll stretch for the right place",w:{stretch:2}}]},
 {id:"drive",q:"Who's driving?",opts:[
  {t:"I'll happily drive a rental anywhere",w:{driving:2}},
  {t:"Short, easy drives only",w:{easydrive:2}},
  {t:"Someone else, please",w:{nodrive:2,handsoff:1}}]},
 {id:"pace",q:"What pace?",opts:[
  {t:"Pack it in, I'll rest at home",w:{pack:2}},
  {t:"Big mornings, slow afternoons",w:{mix:2}},
  {t:"Night owl: food, music, people",w:{nightlife:2,culture:1}}]},
 {id:"travel",q:"How much does travel time matter to you?",opts:[
  {t:"A lot. Shorter is better.",w:{_travel:3}},
  {t:"Somewhat",w:{_travel:1.5}},
  {t:"Not much if the place is great",w:{}}]},
 {id:"been",q:"Which of these have you already done?",multi:true,hint:"Pick any. These get pushed down your list so you find something new.",opts:DEST.map(d=>({t:d.name,s:d.where,dest:d.id}))}
];

/* door-to-door minutes, for the travel-time question */
const DD={pr:{rachel:450,brittany:330},yuc:{rachel:600,brittany:480},jam:{rachel:510,brittany:405},cr:{rachel:510,brittany:405},nola:{rachel:345,brittany:270}};

const cost=(d,p)=>{const f=d.flights[p];const share=Math.round((d.lodging.total+d.car.total)/2);return{lo:f.lo+share,hi:f.hi+share,mid:Math.round((f.lo+f.hi)/2)+share,share}};

function score(answers,person){
  const res={};
  for(const d of DEST){
    let s=0;
    for(const q of QUIZ){
      const a=answers[q.id]; if(a==null) continue;
      if(q.multi){ for(const i of a){ if(q.opts[i].dest===d.id) s-=12; } continue; }
      const w=q.opts[a].w;
      for(const k in w){
        if(k==="_travel"){ const all=DEST.map(x=>DD[x.id][person]); const mn=Math.min(...all),mx=Math.max(...all); s+=w[k]*(1-(DD[d.id][person]-mn)/(mx-mn)); }
        else s+=w[k]*((d.w[k]||0)/3)*1.0;
      }
    }
    /* gentle budget nudge: cheaper always helps a little, as Rachel asked */
    const c=cost(d,person).mid; s+= (1100-c)/400;
    res[d.id]=s;
  }
  return res;
}
const ranked=sc=>{const ids=Object.keys(sc).sort((a,b)=>sc[b]-sc[a]);const mx=sc[ids[0]],mn=sc[ids[ids.length-1]];return ids.map(id=>({id,s:sc[id],pct:Math.round(55+45*((sc[id]-mn)/((mx-mn)||1)))}))};
const D=id=>DEST.find(d=>d.id===id);

/* ---------- state ---------- */
const S={who:null,tab:"quiz",step:0,answers:{rachel:{},brittany:{},},votes:{rachel:null,brittany:null},remote:false,api:null,key:null,timer:null};
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
(function load(){const l=store.get("tripfinder");if(l){S.who=l.who||null;S.answers=Object.assign(S.answers,l.answers||{});S.votes=Object.assign(S.votes,l.votes||{})}})();
const persist=()=>store.set("tripfinder",{who:S.who,answers:S.answers,votes:S.votes});
const done=p=>QUIZ.filter(q=>!q.multi&&!q.optional).every(q=>S.answers[p][q.id]!=null);

const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ---------- sync through the Cloudflare worker ----------
   Same pattern as black-friday: the link carries #api=<worker>&k=<key>&me=<person>.
   The part after # never reaches GitHub. Each phone polls about every 8 seconds. */
const CFG="girls-trip-sync";
function parseLink(str){if(!str)return null;const i=str.indexOf("#");const p=new URLSearchParams(i>=0?str.slice(i+1):str);const api=p.get("api"),key=p.get("k");if(!api||!key)return null;const me=p.get("me");return{api:api.replace(/\/+$/,""),key,me:PEOPLE[me]?me:""}}
function linkFor(person){const base=(location.origin+location.pathname);return `${base}#${new URLSearchParams({api:S.api,k:S.key,me:person})}`}
function saveCfg(){try{localStorage.setItem(CFG,JSON.stringify({api:S.api,key:S.key,lock:S.lock||null}))}catch(e){}}
async function api(path,opts={}){
  const headers={Authorization:"Bearer "+S.key,...(opts.headers||{})};
  if(typeof opts.body==="string")headers["Content-Type"]="application/json";
  let res;try{res=await fetch(S.api+path,{...opts,headers})}catch(e){throw new Error("Can't reach the sync server. Check your connection.")}
  let body=null;try{body=await res.json()}catch(e){}
  if(!res.ok)throw new Error(body?.error||`The sync server answered ${res.status}.`);
  return body;
}
let rev=-1,pushT=null,pending=false;
async function pull(){
  const d=await api("/api/state");rev=d.rev;
  const before=JSON.stringify([S.answers,S.votes]);
  for(const p of Object.keys(PEOPLE)){const v=d.people?.[p];if(!v)continue;if(p===S.who&&pending)continue;S.answers[p]=v.answers||{};S.votes[p]=v.vote||null;}
  const was=S.remote;S.remote=true;persist();
  if(!was||before!==JSON.stringify([S.answers,S.votes]))render();
}
async function poll(){
  if(document.hidden||!S.api||pending)return;
  try{const r=await api("/api/rev");if(r.rev!==rev)await pull();else if(!S.remote){S.remote=true;render();}}
  catch(e){if(S.remote){S.remote=false;render();}}
}
function startSync(){if(!S.api)return;pull().catch(()=>{S.remote=false;render();});clearInterval(S.timer);S.timer=setInterval(poll,8000);}
function push(){
  persist();
  if(!S.api||!S.who)return;
  clearTimeout(pushT);pending=true;
  pushT=setTimeout(async()=>{
    try{const r=await api("/api/answers/"+S.who,{method:"PUT",body:JSON.stringify({answers:S.answers[S.who],vote:S.votes[S.who]})});
      if(r.rev===rev+1)rev=r.rev;else rev=-1;S.remote=true;}
    catch(e){S.remote=false;render();}
    pending=false;
  },400);
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)poll()});

/* ---------- photos (Wikimedia Commons, hotlinked) ---------- */
const PHOTOS={
 pr:[["Cueva_Ventana_in_Puerto_Rico.jpg","Cueva Ventana"],["El_Yunque_Puerto_Rico.jpg","El Yunque"],["Puerto_Rican_Tody_(Todus_mexicanus)_RWD.jpg","Puerto Rican tody, one of Rachel's targets"],["Macaca_mulatta_juvenile,_Puerto_Rico.jpg","Young rhesus monkey, Puerto Rico"],["Castillo_San_Felipe_del_Morro_Sunset_in_San_Juan,_Puerto_Rico.jpg","El Morro at sunset, Old San Juan"]],
 yuc:[["Flamingoes_at_Ría_Lagartos.jpg","Flamingos at Ría Lagartos"],["Cenote_Samula,_Valladolid,_Yucatán_(23693946974).jpg","Cenote Samulá"],["Geoffroy's_spider_monkey_(Ateles_geoffroyi_yucatanensis)_Peten_2.jpg","Yucatán spider monkey"],["White-nosed_coati_(Nasua_narica)_Peten.jpg","White-nosed coati"],["El_Castillo,_Chichén_Itzá.jpg","El Castillo, Chichén Itzá"]],
 jam:[["Red-billed_streamertail(_Trochilus_polytmus)_adult_male_2.jpg","Doctor bird (red-billed streamertail)"],["Todus_todus_-near_Marshall's_Pen_Great_House,_Manchester_Parish,_Middlesex,_Jamaica-8.jpg","Jamaican tody"],["American_Crocodile_in_Jamaica.jpg","American crocodile in Jamaica"],["Jamaica_Discovery_Bay_Green_Grotto_Caves_5.jpg","Green Grotto Caves"]],
 cr:[["Arenal_Volcano_as_seen_from_Monteverde.jpg","Arenal Volcano"],["Three_toed_sloth_(Bradypus_variegatus)_(5332568388).jpg","Three-toed sloth"],["Red-eyed_Tree_Frog_(Agalychnis_callidryas)_3.jpg","Red-eyed tree frog"],["Keel-billed_toucan_in_Costa_Rica_03.jpg","Keel-billed toucan, Costa Rica"],["La_Fortuna_Waterfall,_La_Fortuna_de_San_Carlos,_Costa_Rica_(Unsplash).jpg","La Fortuna Waterfall"]],
 nola:[["Lake_Martin_alligator.jpg","Alligator at Lake Martin"],["Lake_Martin_LA_USA_trees.JPG","Cypress swamp at Lake Martin"],["Barataria_Preserve,_Jean_Lafitte_National_Historical_Park_and_Preserve,_Louisiana.jpg","Barataria Preserve"],["Jean_LaFitte_-_swamp.jpg","Swamp at Jean Lafitte"]]
};
const photoUrl=f=>"https://commons.wikimedia.org/wiki/Special:FilePath/"+encodeURIComponent(f)+"?width=960";
const photoPage=f=>"https://commons.wikimedia.org/wiki/File:"+encodeURIComponent(f);
S.photo={};
function photoTag(id){const p=PHOTOS[id];if(!p)return "";const n=p.length;
  return `<div class="strip" data-strip="${id}" role="group" aria-roledescription="carousel" aria-label="Photos, swipe or tap for more">${p.map((f,i)=>`<img src="${photoUrl(f[0])}" alt="${esc(f[1])}" ${i?'loading="lazy"':""} referrerpolicy="no-referrer" data-photo="${id}" data-i="${i}" draggable="false">`).join("")}</div><span class="shade"></span>${n>1?`<span class="dots" id="dots-${id}" aria-hidden="true">${p.map((_,i)=>`<i${i===(S.photo[id]||0)?' class="on"':""}></i>`).join("")}</span>`:""}`}
function photoCredit(id){const p=PHOTOS[id];if(!p)return "";const i=(S.photo[id]||0)%p.length;return `<p class="credit" id="credit-${id}">Photo ${i+1} of ${p.length}: <a href="${photoPage(p[i][0])}" target="_blank" rel="noopener">${esc(p[i][1])}, Wikimedia Commons</a></p>`}
/* swipe = native horizontal scroll-snap (doesn't fight vertical scrolling); tap left third = back, elsewhere = next */
function stripIndex(st){return Math.round(st.scrollLeft/Math.max(1,st.clientWidth))}
function setPhoto(id,i){const p=PHOTOS[id];if(!p)return;i=((i%p.length)+p.length)%p.length;if(S.photo[id]===i)return;S.photo[id]=i;
  const dots=document.getElementById("dots-"+id);if(dots)[...dots.children].forEach((d,k)=>d.classList.toggle("on",k===i));
  const cr=document.getElementById("credit-"+id);if(cr)cr.outerHTML=photoCredit(id);}
function restoreStrips(){document.querySelectorAll(".strip").forEach(st=>{const i=S.photo[st.dataset.strip]||0;if(i)st.scrollLeft=i*st.clientWidth;})}
document.addEventListener("scroll",e=>{const st=e.target;if(st.classList&&st.classList.contains("strip"))setPhoto(st.dataset.strip,stripIndex(st));},true);
document.addEventListener("click",e=>{const st=e.target.closest&&e.target.closest(".post");if(!st)return;const strip=st.querySelector(".strip");if(!strip||e.target.closest("a,button"))return;
  const r=strip.getBoundingClientRect(),n=strip.children.length;let i=stripIndex(strip)+((e.clientX-r.left)<r.width/3?-1:1);i=(i+n)%n;
  strip.scrollTo({left:i*strip.clientWidth,behavior:Math.abs(i-stripIndex(strip))>1?"auto":"smooth"});});
document.addEventListener("load",e=>{if(e.target.dataset?.photo)e.target.classList.add("ok")},true);
document.addEventListener("error",e=>{if(e.target.dataset?.photo)e.target.style.visibility="hidden"},true);

/* ---------- painted postcards ---------- */
function paint(cv,d){
  const r=cv.getBoundingClientRect();const dpr=Math.min(2,window.devicePixelRatio||1);
  const W=cv.width=Math.max(320,Math.round(r.width*dpr)),H=cv.height=Math.round(W/2);
  const g=cv.getContext("2d");const sc=d.scene;
  const sky=g.createLinearGradient(0,0,0,H);sky.addColorStop(0,sc.sky[0]);sky.addColorStop(1,sc.sky[1]);g.fillStyle=sky;g.fillRect(0,0,W,H);
  let seed=d.id.length*97+d.id.charCodeAt(0);const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  g.fillStyle="rgba(255,255,255,.55)";g.beginPath();g.arc(W*0.78,H*0.28,H*0.11,0,7);g.fill();
  const ridge=(y,amp,col,n)=>{g.fillStyle=col;g.beginPath();g.moveTo(0,H);for(let i=0;i<=n;i++){const x=i/n*W;g.lineTo(x,y+Math.sin(i*1.3+seed%7)*amp*0.5+(rnd()-.5)*amp)}g.lineTo(W,H);g.fill()};
  const m=sc.motif;
  if(m==="volcano"){g.fillStyle=sc.land2;g.beginPath();g.moveTo(W*.2,H);g.lineTo(W*.47,H*.22);g.lineTo(W*.53,H*.22);g.lineTo(W*.85,H);g.fill();
    g.fillStyle="rgba(255,255,255,.7)";for(let i=0;i<5;i++){g.beginPath();g.arc(W*(.5+i*.03),H*(.17-i*.03),H*(.04+i*.012),0,7);g.fill()}
    ridge(H*.78,H*.08,sc.land,24);}
  else if(m==="cliffs"){g.fillStyle="#2C7FB8";g.fillRect(0,H*.62,W,H);g.fillStyle=sc.land;g.beginPath();g.moveTo(0,H*.5);g.lineTo(W*.35,H*.45);g.lineTo(W*.42,H*.62);g.lineTo(W*.42,H);g.lineTo(0,H);g.fill();
    g.fillStyle=sc.land2;g.beginPath();g.moveTo(W*.6,H);g.lineTo(W*.66,H*.52);g.lineTo(W,H*.48);g.lineTo(W,H);g.fill();
    g.fillStyle="rgba(255,255,255,.8)";for(let i=0;i<14;i++){g.fillRect(W*(.43+rnd()*.2),H*(.64+rnd()*.3),W*.03,2)}
    g.strokeStyle="#3D6B35";g.lineWidth=Math.max(2,W/180);for(let i=0;i<6;i++){const x=W*(.05+rnd()*.28),y=H*.5;g.beginPath();g.moveTo(x,y);g.lineTo(x,y-H*.12);g.stroke()}}
  else if(m==="flamingo"){g.fillStyle="#5FB3B3";g.fillRect(0,H*.6,W,H);ridge(H*.58,H*.04,sc.land,30);g.fillStyle="#5FB3B3";g.fillRect(0,H*.66,W,H);
    for(let i=0;i<38;i++){const x=rnd()*W,y=H*(.7+rnd()*.25),s=H*(.025+rnd()*.02);g.fillStyle=sc.land2;g.beginPath();g.ellipse(x,y,s*1.3,s*.7,0,0,7);g.fill();g.fillRect(x+s,y-s*2.2,s*.25,s*2);g.strokeStyle=sc.land2;g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x,y+s*2);g.stroke()}}
  else if(m==="rainforest"){ridge(H*.45,H*.18,"#3E7F5A",18);ridge(H*.62,H*.12,sc.land2,26);
    for(let i=0;i<26;i++){g.fillStyle=i%2?sc.land:"#16452F";const x=rnd()*W,y=H*(.68+rnd()*.3),r=H*(.06+rnd()*.06);g.beginPath();g.arc(x,y,r,0,7);g.fill()}
    g.fillStyle="rgba(255,255,255,.35)";g.fillRect(0,H*.5,W,H*.04);}
  else if(m==="hills"){ridge(H*.42,H*.16,"#5A9A4A",14);ridge(H*.58,H*.14,sc.land2,18);ridge(H*.74,H*.1,sc.land,22);
    g.fillStyle="rgba(255,255,255,.85)";g.fillRect(W*.62,H*.55,W*.012,H*.25);}
  else if(m==="city"){g.fillStyle=sc.land;for(let i=0;i<16;i++){const w=W*(.04+rnd()*.05),h=H*(.18+rnd()*.3),x=i/16*W;g.fillRect(x,H-h-H*.12,w,h+H*.12)}
    for(let i=0;i<80;i++){g.fillStyle=["#E3B341","#7B4BB3","#2E9E5B"][i%3];g.beginPath();g.arc(rnd()*W,rnd()*H*.55,H*.008+rnd()*H*.01,0,7);g.fill()}
    g.fillStyle="#1A1636";g.fillRect(0,H*.9,W,H*.1);}
  const v=g.createLinearGradient(0,H*.45,0,H);v.addColorStop(0,"rgba(0,0,0,0)");v.addColorStop(1,"rgba(0,0,0,.5)");g.fillStyle=v;g.fillRect(0,0,W,H);
}
function paintAll(){document.querySelectorAll("canvas[data-dest]").forEach(cv=>paint(cv,D(cv.dataset.dest)))}

/* ---------- views ---------- */
function syncLine(){
  const other=S.who==="rachel"?"brittany":"rachel";
  const od=done(other);
  return `<p class="sync"><span class="dot ${S.remote?"on":""}"></span>${S.remote?"Synced. You'll see each other's answers within a few seconds.":S.api?"Can't reach the sync server right now. Answers are saved on this phone.":"Answers save on this phone. Turn on sync below, or swap share codes."} ${S.who?`${PEOPLE[other].name}: ${od?"quiz done":"not finished yet"}.`:""}</p>`;
}
function viewQuiz(){
  const el=$("#view-quiz");
  if(!S.who){el.innerHTML=`<div class="panel"><h2>Who's taking the quiz?</h2><p class="q hint">Your answers stay separate, and the combined top 3 appears once you've both finished.</p>
   <div class="row"><button class="btn pink" id="pick-rachel" data-who="rachel">I'm Rachel</button><button class="btn" id="pick-brittany" data-who="brittany">I'm Brittney</button></div></div>`;return;}
  const A=S.answers[S.who];
  if(S.step>=QUIZ.length){
    el.innerHTML=`<div class="panel"><h2>All done, ${PEOPLE[S.who].name}.</h2><p>Your top 3 and the combined picks are ready.</p><div class="row"><button class="btn pink" id="go-results">See our top 3</button><button class="btn alt" id="restart">Retake the quiz</button></div>${syncLine()}</div>`;return;}
  const q=QUIZ[S.step];const pct=Math.round(S.step/QUIZ.length*100);
  const sel=A[q.id];
  el.innerHTML=`<div class="panel q">
    <div class="row"><span class="eyebrow">${PEOPLE[S.who].name} · question ${S.step+1} of ${QUIZ.length}</span></div>
    <div class="progress"><i style="width:${pct}%"></i></div>
    <h2>${esc(q.q)}</h2>${q.hint?`<p class="hint">${esc(q.hint)}</p>`:""}
    <div class="opts">${q.opts.map((o,i)=>{const on=q.multi?(sel||[]).includes(i):sel===i;return `<button class="opt ${q.multi?"multi":""}" id="opt-${q.id}-${i}" data-i="${i}" aria-pressed="${on}"><span class="tick"></span><span><b>${esc(o.t)}</b>${o.s?`<span class="sub">${esc(o.s)}</span>`:""}</span></button>`}).join("")}</div>
    <div class="row"><button class="btn alt" id="q-back" ${S.step===0?"disabled":""}>Back</button><span class="spacer"></span>
    <button class="btn" id="q-next" ${(!q.multi&&sel==null)?"disabled":""}>${S.step===QUIZ.length-1?"See my results":(q.multi&&!(sel||[]).length?"None of these":"Next")}</button></div>
  </div>`;
}
function pickRow(r,i,p){const d=D(r.id);const c=p?cost(d,p):null;
  const sub=p?`${d.flights[p].from}→${d.flights[p].to} ${d.flights[p].ft} · ~$${c.mid.toLocaleString()}`:`Rachel ~$${cost(d,"rachel").mid.toLocaleString()} · Brittney ~$${cost(d,"brittany").mid.toLocaleString()}`;
  return `<button class="pick" id="pick-${p||"both"}-${r.id}" data-open="${r.id}"><span class="rank">${i+1}</span><span class="nm">${esc(d.name)}<small>${esc(sub)}</small><span class="bar"><i style="width:${r.pct}%"></i></span></span><span class="mono">${r.pct}%</span></button>`}
function combined(){const a=score(S.answers.rachel,"rachel"),b=score(S.answers.brittany,"brittany");const ra=ranked(a),rb=ranked(b);const pa={},pb={};ra.forEach(x=>pa[x.id]=x.pct);rb.forEach(x=>pb[x.id]=x.pct);
  const sc={};DEST.forEach(d=>{sc[d.id]=(pa[d.id]+pb[d.id])/2-Math.abs(pa[d.id]-pb[d.id])*0.15});
  return Object.keys(sc).sort((x,y)=>sc[y]-sc[x]).map(id=>({id,pct:Math.round(sc[id]),ra:pa[id],rb:pb[id]}));}
function shareCode(){try{return btoa(unescape(encodeURIComponent(JSON.stringify({w:S.who,a:S.answers[S.who],v:S.votes[S.who]}))))}catch(e){return""}}
/* No peeking: on Rachel's or Brittney's phone, the other person's results stay hidden until she finishes her own quiz. Jonathan's phone (no name picked) sees everything. */
const canSee=p=>!S.who||S.who===p||done(S.who);
function viewResults(){
  const el=$("#view-results");const rd=done("rachel"),bd=done("brittany");
  const col=p=>{if(!done(p))return `<div class="panel"><span class="eyebrow">${PEOPLE[p].name}'s top 3</span><p class="fine">${PEOPLE[p].name} hasn't finished the quiz yet.</p></div>`;
    if(!canSee(p))return `<div class="panel"><span class="eyebrow">${PEOPLE[p].name}'s top 3</span><p style="margin:4px 0 0">🔒 ${PEOPLE[p].name} has finished! Her picks stay hidden until you finish yours, so neither of you sways the other.</p><div class="row" style="margin-top:10px"><button class="btn" data-tab="quiz">Finish my quiz</button></div></div>`;
    const r=ranked(score(S.answers[p],p)).slice(0,3);return `<div class="panel"><span class="eyebrow">${PEOPLE[p].name}'s top 3</span><div class="podium">${r.map((x,i)=>pickRow(x,i,p)).join("")}</div></div>`};
  let both="";
  if(rd&&bd){const c=combined().slice(0,3);const top=D(c[0].id);
    both=`<div class="panel" style="border-color:var(--flamingo)"><span class="eyebrow">Combined top 3</span><h2>${esc(top.name)} is your best overlap.</h2><p class="fine">Ranked by how much you both liked each place, with a small penalty when one of you liked it a lot more than the other.</p>
    <div class="podium">${c.map((x,i)=>pickRow(x,i,null)).join("")}</div>${voteBlock(c.map(x=>x.id))}</div>`;}
  else both=`<div class="panel"><span class="eyebrow">Combined top 3</span><p>Appears once both of you finish the quiz.${!S.who?" Pick your name at the top to start.":""}</p></div>`;
  el.innerHTML=both+`<div class="cols">${col("rachel")}${col("brittany")}</div>`+bonusBlock()+sharePanel();
}
const BONUS=[
 {who:"rachel",name:"Monarch butterflies and hot springs, Mexico",bends:"Bends the list: not one of the five, and Rachel's flight is about 4h 40m",
  why:"February is peak season for the monarch butterflies, millions of them clustered on the fir trees of the mountains west of Mexico City, and when the sun warms them they lift off all at once. Base in Valle de Bravo, a lakeside mountain town with cool misty mornings and warm afternoons. Hike or ride a horse up to the Piedra Herrada sanctuary on a sunny late morning, spend a day soaking in the thermal pools at Ixtapan de la Sal, and look for hummingbirds and highland birds in the pine-oak forest around town.",
  cute:"Millions of monarch butterflies, hummingbirds at the feeders, and on the way out the axolotls (smiling pink salamanders) at the Anfibium museum in Mexico City.",
  cost:"Rough estimate: Rachel ~$750–900, Brittney ~$650–800 (flights plus half of a lake-town hotel and a rental car).",
  fly:"Nonstop both ways: Rachel IAD→MEX ~4h 40m (United). Brittney TPA→MEX ~3h (Aeromexico, daily). About 2h 30m drive to Valle de Bravo.",
  ask:"Stick to the State of Mexico sanctuaries like Piedra Herrada and skip the Michoacán ones, which carry a US travel warning. Aim for late morning on a sunny day, when the sun warms them and they take off."},
 {who:"brittany",name:"Panama: monkeys, sloths and a crater town",bends:"Bends the list: not one of the five, and Rachel's flight is about 5 hours",
  why:"It's Costa Rica's wildlife with nobody having been. Stay two nights in Gamboa on the edge of the rainforest: a boat on Gatún Lake to the 'monkey islands' (capuchins and howlers come right to the boat), sloths in the trees by the lodge, and Pipeline Road, one of the most famous birding trails in the Americas, for Rachel. Then one night in El Valle de Antón, a town in an old volcano crater with misty trails, hummingbirds and small hot spring pools.",
  cute:"Capuchin, howler and tamarin monkeys, two kinds of sloth, coatis, agoutis, toucans.",
  cost:"Rough estimate: Rachel ~$900–1,100, Brittney ~$750–900 (flights plus half of lodging and car).",
  fly:"Copa nonstops both ways: Rachel IAD→PTY ~5h, Brittney TPA→PTY ~3h. Panama uses the US dollar.",
  ask:"Worth a live fare check before falling for it; Copa prices swing a lot."}];
function bonusBlock(){
  if(!(done("rachel")&&done("brittany")&&canSee("rachel")&&canSee("brittany")))return "";
  const card=b=>`<div class="panel bonus"><span class="eyebrow">${PEOPLE[b.who].name}'s wild card</span><h3 style="margin:2px 0 4px">${esc(b.name)}</h3><p class="chip warn" style="justify-self:start;margin:0 0 8px">${esc(b.bends)}</p>
    <p style="margin:0 0 8px">${esc(b.why)}</p><p class="birds"><b>Cute critters:</b> ${esc(b.cute)}</p><p class="fine" style="margin:6px 0 0"><b>Flights:</b> ${esc(b.fly)}<br><b>Cost:</b> ${esc(b.cost)}</p><p class="fine" style="margin:6px 0 0"><i>${esc(b.ask)}</i></p></div>`;
  return `<div><span class="eyebrow">Bonus ideas</span><p class="fine" style="margin:4px 0 0">Your top 3 follows your rules. These two each bend one rule, picked from your answers, in case one of them makes you both say yes.</p></div><div class="cols">${BONUS.map(card).join("")}</div>`;
}
function voteBlock(ids){
  const mine=S.who?S.votes[S.who]:null;
  const v=p=>S.votes[p]?D(S.votes[p]).name:"not yet";
  const agree=S.votes.rachel&&S.votes.rachel===S.votes.brittany;
  return `<div style="display:grid;gap:8px;margin-top:4px"><span class="eyebrow">Ready to call it?</span>
   ${S.who?`<div class="vote">${DEST.map(d=>`<button id="vote-${d.id}" data-vote="${d.id}" aria-pressed="${mine===d.id}">${esc(d.name)}</button>`).join("")}</div>`:""}
   <p class="fine">Rachel's pick: <b>${esc(v("rachel"))}</b> · Brittney's pick: <b>${esc(v("brittany"))}</b></p>
   ${agree?`<p class="chip pink" style="justify-self:start">It's a match: ${esc(D(S.votes.rachel).name)}! Book the flights.</p>`:""}</div>`;
}
function sharePanel(){
  if(!S.who) return "";
  const other=S.who==="rachel"?"brittany":"rachel";
  const links=S.api?`<div class="row"><button class="btn" id="copy-other-link" data-copylink="${other}">Copy ${PEOPLE[other].name}'s link</button><button class="btn alt" id="copy-my-link" data-copylink="${S.who}">Copy my link</button><span class="fine" id="link-msg"></span></div><p class="fine">Text ${PEOPLE[other].name} her link. It opens the app already synced and already knows it's her. In Safari, Share > Add to Home Screen keeps it handy.</p>`:"";
  const setup=`<details${S.api?"":" open"}><summary>${S.api?"Sync settings":"Turn on sync"}</summary><div class="setup" style="margin-top:10px">
    <p class="fine">Paste a trip link, or enter the worker address and key from the GitHub Actions run.</p>
    <label class="fine" for="sync-api">Worker address</label><input type="text" id="sync-api" placeholder="https://girls-trip.yourname.workers.dev" value="${esc(S.api||"")}" autocapitalize="off" autocorrect="off">
    <label class="fine" for="sync-key">Key (TRIP_KEY)</label><input type="text" id="sync-key" value="${esc(S.key||"")}" autocapitalize="off" autocorrect="off">
    <div class="row"><button class="btn" id="sync-save">Connect</button>${S.api?`<button class="btn alt" id="sync-off">Turn off sync</button>`:""}<span class="fine" id="sync-msg"></span></div></div></details>`;
  return `<div class="panel">${syncLine()}${links}${setup}<details${S.remote||S.api?"":" open"}><summary>Swap answers with a share code</summary>
   <div style="display:grid;gap:8px;margin-top:10px"><p class="fine">Works without sync. Copy your code and text it to the other person. She pastes it below.</p>
   <textarea id="mycode" readonly>${esc(shareCode())}</textarea><div class="row"><button class="btn alt" id="copy-code">Copy my code</button><span class="fine" id="copy-msg"></span></div>
   <label class="fine" for="paste-code">Paste the other person's code</label><textarea id="paste-code" placeholder="Paste here"></textarea>
   <div class="row"><button class="btn" id="load-code">Load their answers</button><span class="fine" id="load-msg"></span></div></div></details></div>`;
}
async function copy(text,msgEl,ok){try{await navigator.clipboard.writeText(text);msgEl.textContent=ok}catch(e){msgEl.textContent=text}}
function destCard(d,open){
  const pr=S.who;const rr=done("rachel")?ranked(score(S.answers.rachel,"rachel")):null;
  const m=(rr&&done("brittany"))?combined().find(x=>x.id===d.id).pct:(pr&&done(pr)?ranked(score(S.answers[pr],pr)).find(x=>x.id===d.id).pct:null);
  const person=p=>{const f=d.flights[p],c=cost(d,p);const flag=c.mid<=1000?"":c.mid<=2000?" (over $1k goal)":" (over cap)";
    return `<div class="person"><div class="who-l"><span>${PEOPLE[p].name}</span><span class="mono" style="color:var(--muted);font-weight:500">${f.from}→${f.to}</span></div>
    <div class="big">$${c.lo.toLocaleString()}–${c.hi.toLocaleString()}</div><div class="fine">est. flight + her half of lodging${d.car.total?" & car":""}${flag}</div>
    <div class="kv"><span>Round-trip flight</span><span>$${f.lo}–${f.hi}</span></div>
    <div class="kv"><span>Half of lodging + car</span><span>$${c.share}</span></div>
    <div class="kv"><span>Nonstop flight</span><span>${f.ft}</span></div>
    <div class="kv"><span>Door to door, one way</span><span>${f.dd}</span></div>
    <div class="kv"><span>Airlines</span><span style="font-family:var(--body)">${esc(f.air)}</span></div>
    <a href="${gf(f.from,f.to)}" target="_blank" rel="noopener">Check live fare ↗</a></div>`};
  return `<article class="dest" id="dest-${d.id}">
   <div class="post"><canvas data-dest="${d.id}" aria-hidden="true"></canvas>${photoTag(d.id)}${m!=null?`<span class="match"><b>${m}%</b> match</span>`:""}<div class="stamp"><h3>${esc(d.name)}</h3><p>${esc(d.tagline)}</p></div></div>
   <div class="dbody">
    <div class="tags">${d.tags.map(t=>`<span class="chip ${/Passport|Priciest|joins/.test(t)?"warn":/No passport|Cheapest|Shortest/.test(t)?"teal":""}">${esc(t)}</span>`).join("")}</div>
    <p class="pitch">${esc(d.pitch)}</p>
    ${photoCredit(d.id)}
    <div class="links"><a href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(d.photoq)}" target="_blank" rel="noopener">See photos of ${esc(d.name)} ↗</a></div>
    <div class="cost">${person("rachel")}${person("brittany")}</div>
    <p class="fine"><b>Shared:</b> ${esc(d.lodging.desc)}, ~$${d.lodging.total} total. ${esc(d.car.desc)}, ~$${d.car.total} total. Food and activities: ${esc(d.daily)}.</p>
    <details ${open?"open":""}><summary>Day-by-day plan, Feb 10–13</summary><div class="days" style="margin-top:12px">${d.days.map(([a,b])=>`<div class="day"><div class="d">${esc(a)}</div><p>${esc(b)}</p></div>`).join("")}</div></details>
    <p class="birds"><b>Cute critters:</b> ${esc(d.cute)}</p>
    <p class="birds"><b>Birds for Rachel:</b> ${esc(d.birds)}</p>
    ${d.spots?`<p class="birds"><b>Rachel's birding spots:</b> ${esc(d.spots)}</p>`:""}
    ${d.book?`<div class="book"><b>Book ahead</b><ul>${d.book.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`:""}
    <p class="watch"><b>Check before booking:</b> ${esc(d.watch)}</p>
   </div></article>`;
}
function viewPlaces(){
  const el=$("#view-places");
  let order=DEST.map(d=>d.id);
  if(done("rachel")&&done("brittany")) order=combined().map(x=>x.id); else if(S.who&&done(S.who)) order=ranked(score(S.answers[S.who],S.who)).map(x=>x.id);
  const how=(done("rachel")&&done("brittany"))?"In order of your combined match.":(S.who&&done(S.who))?`In order of ${PEOPLE[S.who].name}'s match.`:"Take the quiz to sort these by match.";
  el.innerHTML=`<div><span class="eyebrow">All 5 places</span><p class="fine" style="margin:4px 0 0">${how} Swipe or tap a photo for more, and open each plan for the day-by-day.</p></div>`+order.map((id,i)=>destCard(D(id),i===0)).join("");
  requestAnimationFrame(paintAll);
}
function viewCompare(){
  const el=$("#view-compare");
  const rows=DEST.map(d=>{const a=cost(d,"rachel"),b=cost(d,"brittany");return `<tr><td><b>${esc(d.name)}</b><br><span class="fine">${d.passport?"Passport":"No passport"}</span></td><td class="n">$${a.mid.toLocaleString()}<br><span class="fine">${d.flights.rachel.ft.split(" /")[0]}</span></td><td class="n">$${b.mid.toLocaleString()}<br><span class="fine">${d.flights.brittany.ft}</span></td><td class="n">${d.flights.rachel.dd}<br>${d.flights.brittany.dd}</td><td>${esc(d.tags.slice(0,3).join(", "))}</td></tr>`}).join("");
  el.innerHTML=`<div class="panel"><span class="eyebrow">Side by side</span><p class="fine">Middle of each estimate: flight plus each person's half of lodging and car. Door-to-door is home to front door one way, including airport time.</p></div>
   <div class="cmp"><table><thead><tr><th>Place</th><th style="text-align:right">Rachel</th><th style="text-align:right">Brittney</th><th style="text-align:right">Door to door (R / B)</th><th>Highlights</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
/* ---------- the night map: two flight paths that meet at the winning place ---------- */
const AP={BWI:[-76.67,39.18],IAD:[-77.46,38.95],TPA:[-82.53,27.98],SJU:[-66.0,18.44],CUN:[-86.88,21.04],MBJ:[-77.91,18.5],SJO:[-84.2,9.99],MSY:[-90.26,29.99]};
const LAND=[
 [[-73.9,41.2],[-73.9,40.6],[-74.1,39.6],[-75.0,38.8],[-75.9,37.2],[-75.5,35.2],[-76.7,34.7],[-78.5,33.8],[-79.9,32.7],[-81.1,31.5],[-81.4,30.3],[-80.6,28.4],[-80.0,26.7],[-80.2,25.4],[-81.1,25.1],[-81.8,26.1],[-82.7,27.7],[-82.8,29.0],[-83.7,29.9],[-84.9,29.7],[-86.5,30.4],[-88.0,30.6],[-89.4,30.2],[-89.4,29.2],[-90.2,29.1],[-91.5,29.5],[-92.5,29.6],[-92.5,41.2]],
 [[-92.5,18.5],[-91.0,18.7],[-90.4,19.9],[-90.3,21.0],[-89.0,21.4],[-87.6,21.5],[-86.8,21.2],[-86.9,20.8],[-87.5,19.8],[-87.8,18.4],[-88.3,17.5],[-88.3,16.0],[-87.5,15.8],[-85.9,15.9],[-84.3,15.8],[-83.3,15.0],[-83.4,13.0],[-83.6,11.0],[-83.0,10.0],[-82.2,9.2],[-81.2,8.8],[-80.0,9.3],[-78.5,9.4],[-77.4,8.6],[-77.4,7.5],[-92.5,7.5]],
 [[-84.9,21.9],[-83.0,22.9],[-81.0,23.1],[-79.0,22.4],[-77.0,21.2],[-75.6,20.7],[-74.2,20.2],[-75.7,19.9],[-77.7,19.9],[-78.5,21.5],[-81.0,22.0],[-82.5,22.0]],
 [[-74.4,19.9],[-72.8,19.9],[-71.0,19.9],[-69.9,19.6],[-68.4,18.6],[-69.2,18.4],[-70.7,18.2],[-71.4,17.6],[-72.6,18.2],[-74.4,18.4]],
 [[-67.2,18.5],[-65.6,18.4],[-65.7,18.0],[-67.2,18.0]],
 [[-78.3,18.4],[-77.0,18.5],[-76.2,18.0],[-77.3,17.8],[-78.3,18.2]],
 [[-77.4,8.6],[-75.5,10.5],[-74.0,11.2],[-71.5,12.4],[-70.0,11.6],[-68.0,10.5],[-63.5,10.6],[-63.5,7.5],[-77.4,7.5]]
];
const MW=390,MH=360;
const proj=([lon,lat])=>[(lon+92)/28*MW,(41-lat)/33*MH];
function arcPath(a,b){const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);let nx=-dy/L,ny=dx/L;if(ny>0){nx=-nx;ny=-ny}
  const c=[(a[0]+b[0])/2+nx*L*.28,(a[1]+b[1])/2+ny*L*.28];
  let len=0,prev=a;for(let i=1;i<=24;i++){const t=i/24,p=[(1-t)*(1-t)*a[0]+2*(1-t)*t*c[0]+t*t*b[0],(1-t)*(1-t)*a[1]+2*(1-t)*t*c[1]+t*t*b[1]];len+=Math.hypot(p[0]-prev[0],p[1]-prev[1]);prev=p}
  const t=.55,mid=[(1-t)*(1-t)*a[0]+2*(1-t)*t*c[0]+t*t*b[0],(1-t)*(1-t)*a[1]+2*(1-t)*t*c[1]+t*t*b[1]];
  const tan=[2*(1-t)*(c[0]-a[0])+2*t*(b[0]-c[0]),2*(1-t)*(c[1]-a[1])+2*t*(b[1]-c[1])];
  return{d:`M${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`,len:Math.ceil(len),mid,ang:Math.atan2(tan[1],tan[0])*180/Math.PI+90}}
const PLANE='M0 -7 L2 -2 L8 1 L8 3 L2 1.5 L1.5 6 L3.5 7.5 L3.5 9 L0 8 L-3.5 9 L-3.5 7.5 L-1.5 6 L-2 1.5 L-8 3 L-8 1 L-2 -2Z';
function winner(){
  if(done("rachel")&&done("brittany"))return{id:combined()[0].id,why:"Your combined #1"};
  if(S.who&&done(S.who))return{id:ranked(score(S.answers[S.who],S.who))[0].id,why:`${PEOPLE[S.who].name}'s #1 so far`};
  return null;
}
function lbl(p,text,color,dy){const right=p[0]>MW-120;return `<text class="lbl" x="${(p[0]+(right?-10:10)).toFixed(1)}" y="${(p[1]+dy).toFixed(1)}" fill="${color}" text-anchor="${right?"end":"start"}">${esc(text)}</text>`}
function heroMap(){
  const w=winner();const key=w?w.id+"|"+w.why:"none";
  if(S.mapKey===key)return;S.mapKey=key;
  const el=$("#hero-map");if(!el)return;
  const land=LAND.map(poly=>`<path d="M${poly.map(proj).map(p=>p.map(v=>v.toFixed(1)).join(" ")).join(" L")}Z" fill="url(#dots)"/>`).join("");
  const stars=[[30,40],[250,30],[300,90],[360,60],[210,140],[330,200],[260,250],[370,330],[160,330],[20,300],[120,60],[345,140]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${.7+(i%3)*.25}" fill="#8FA3D9"/>`).join("");
  let body="",cap="";
  if(w){const d=D(w.id),ra=d.flights.rachel.from,ba=d.flights.brittany.from,dest=proj(AP[d.flights.rachel.to]);
    const A=proj(AP[ra]),B=proj(AP[ba]),r=arcPath(A,dest),b=arcPath(B,dest);
    body=`<path class="arc" style="--len:${r.len}" d="${r.d}" stroke="#4FF3E0" stroke-width="3" fill="none" stroke-linecap="round" filter="url(#glow)"/>
      <path class="arc b" style="--len:${b.len}" d="${b.d}" stroke="#FF5FA2" stroke-width="3" fill="none" stroke-linecap="round" filter="url(#glow)"/>
      <path class="plane" d="${PLANE}" fill="#EAF0FF" transform="translate(${r.mid[0].toFixed(1)} ${r.mid[1].toFixed(1)}) rotate(${r.ang.toFixed(0)})"/>
      <path class="plane" d="${PLANE}" fill="#EAF0FF" transform="translate(${b.mid[0].toFixed(1)} ${b.mid[1].toFixed(1)}) rotate(${b.ang.toFixed(0)})"/>
      <circle cx="${dest[0].toFixed(1)}" cy="${dest[1].toFixed(1)}" r="40" fill="url(#halo)"/>
      <circle class="pulse" cx="${dest[0].toFixed(1)}" cy="${dest[1].toFixed(1)}" r="10" fill="none" stroke="#FFD66B" stroke-width="1.5"/>
      <circle cx="${dest[0].toFixed(1)}" cy="${dest[1].toFixed(1)}" r="5.5" fill="#FFD66B" filter="url(#glow)"/>
      <circle cx="${A[0].toFixed(1)}" cy="${A[1].toFixed(1)}" r="4.5" fill="#4FF3E0" filter="url(#glow)"/>
      <circle cx="${B[0].toFixed(1)}" cy="${B[1].toFixed(1)}" r="4.5" fill="#FF5FA2" filter="url(#glow)"/>
      ${lbl(A,`RACHEL · ${ra} · ${d.flights.rachel.ft.split(" /")[0]}`,"#4FF3E0",4)}
      ${lbl(B,`BRITTNEY · ${ba} · ${d.flights.brittany.ft}`,"#FF5FA2",4)}
      ${lbl(dest,d.flights.rachel.to,"#FFD66B",-12)}`;
    cap=`<div><span class="eyebrow">${esc(w.why)} · you meet in</span><div style="font-family:var(--display);font-weight:800;font-size:1.9rem;line-height:1;letter-spacing:-.02em">${esc(d.name)}</div></div>`;
  }else{
    const A=proj(AP.BWI),B=proj(AP.TPA),q=[268,236],r=arcPath(A,q),b=arcPath(B,q);
    body=`<path d="${r.d}" stroke="#4FF3E0" stroke-width="1.5" fill="none" stroke-dasharray="3 7" opacity=".7"/>
      <path d="${b.d}" stroke="#FF5FA2" stroke-width="1.5" fill="none" stroke-dasharray="3 7" opacity=".7"/>
      <circle class="pulse" cx="${A[0].toFixed(1)}" cy="${A[1].toFixed(1)}" r="8" fill="none" stroke="#4FF3E0" stroke-width="1.5"/>
      <circle class="pulse" cx="${B[0].toFixed(1)}" cy="${B[1].toFixed(1)}" r="8" fill="none" stroke="#FF5FA2" stroke-width="1.5"/>
      <circle cx="${A[0].toFixed(1)}" cy="${A[1].toFixed(1)}" r="4.5" fill="#4FF3E0" filter="url(#glow)"/>
      <circle cx="${B[0].toFixed(1)}" cy="${B[1].toFixed(1)}" r="4.5" fill="#FF5FA2" filter="url(#glow)"/>
      <text x="${q[0]}" y="${q[1]+9}" text-anchor="middle" font-family="Unbounded, sans-serif" font-weight="800" font-size="28" fill="#FFD66B" filter="url(#glow)">?</text>
      ${lbl(A,"RACHEL · DC AREA","#4FF3E0",4)}${lbl(B,"BRITTNEY · TAMPA","#FF5FA2",4)}`;
    cap=`<div><span class="eyebrow">Two cities, one trip</span><div style="font-family:var(--display);font-weight:800;font-size:1.5rem;line-height:1.05;letter-spacing:-.02em">Where do you meet?</div></div>`;
  }
  el.innerHTML=`<svg viewBox="0 0 ${MW} ${MH}" role="img" aria-label="${w?esc("Map: Rachel and Brittney's flight paths meeting in "+D(w.id).name):"Map of the DC area and Tampa"}">
    <defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <radialGradient id="halo"><stop offset="0" stop-color="#FFD66B" stop-opacity=".5"/><stop offset="1" stop-color="#FFD66B" stop-opacity="0"/></radialGradient>
    <pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="#2A3D72"/></pattern>
    <linearGradient id="mfade" x1="0" y1="0" x2="0" y2="1"><stop offset=".6" stop-color="#060A1A" stop-opacity="0"/><stop offset="1" stop-color="#060A1A" stop-opacity=".95"/></linearGradient></defs>
    ${stars}${land}${body}<rect width="${MW}" height="${MH}" fill="url(#mfade)" pointer-events="none"/></svg><div class="map-cap">${cap}</div>`;
}

/* ---------- Map tab: every option on one night map ---------- */
const PIN={nola:{dx:9,dy:-9,a:"start"},yuc:{dx:11,dy:4,a:"start"},jam:{dx:0,dy:22,a:"middle"},pr:{dx:6,dy:22,a:"end"},cr:{dx:11,dy:4,a:"start"}};
function matchFor(id){if(done("rachel")&&done("brittany"))return combined().find(x=>x.id===id).pct;if(S.who&&done(S.who))return ranked(score(S.answers[S.who],S.who)).find(x=>x.id===id).pct;return null}
function viewMap(){
  const el=$("#view-map");const w=winner();
  if(!S.mapSel)S.mapSel=w?w.id:"pr";const sel=S.mapSel;
  const land=LAND.map(poly=>`<path d="M${poly.map(proj).map(p=>p.map(v=>v.toFixed(1)).join(" ")).join(" L")}Z" fill="url(#mdots)"/>`).join("");
  const stars=[[30,40],[300,90],[360,60],[330,200],[260,300],[370,330],[200,350],[20,300],[120,60],[345,140],[290,30]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${.7+(i%3)*.25}" fill="#8FA3D9"/>`).join("");
  let arcs="",hot="",pins="";
  for(const d of DEST){const to=proj(AP[d.flights.rachel.to]),A=proj(AP[d.flights.rachel.from]),B=proj(AP[d.flights.brittany.from]);const r=arcPath(A,to),b=arcPath(B,to),on=d.id===sel;
    if(on)hot=`<path class="arc" style="--len:${r.len}" d="${r.d}" stroke="#4FF3E0" stroke-width="3" fill="none" stroke-linecap="round" filter="url(#mglow)"/>
      <path class="arc b" style="--len:${b.len}" d="${b.d}" stroke="#FF5FA2" stroke-width="3" fill="none" stroke-linecap="round" filter="url(#mglow)"/>
      <circle cx="${to[0].toFixed(1)}" cy="${to[1].toFixed(1)}" r="34" fill="url(#mhalo)"/>
      <circle class="pulse" cx="${to[0].toFixed(1)}" cy="${to[1].toFixed(1)}" r="10" fill="none" stroke="#FFD66B" stroke-width="1.5"/>`;
    else arcs+=`<path d="${r.d}" stroke="#4FF3E0" stroke-width="1.2" fill="none" opacity=".28"/><path d="${b.d}" stroke="#FF5FA2" stroke-width="1.2" fill="none" opacity=".28"/>`;
    const L=PIN[d.id],m=matchFor(d.id);
    pins+=`<g class="pin${on?" on":""}" data-pin="${d.id}" role="button" tabindex="0" aria-label="${esc(d.name)}">
      <circle cx="${to[0].toFixed(1)}" cy="${to[1].toFixed(1)}" r="24" fill="transparent"/>
      <circle cx="${to[0].toFixed(1)}" cy="${to[1].toFixed(1)}" r="${on?6:4.5}" fill="#FFD66B" ${on?'filter="url(#mglow)"':'opacity=".85"'}/>
      <text x="${(to[0]+L.dx).toFixed(1)}" y="${(to[1]+L.dy).toFixed(1)}" text-anchor="${L.a}" class="pl">${esc(d.name)}${m!=null?` ${m}%`:""}</text></g>`;}
  const A=proj(AP.BWI),B=proj(AP.TPA);
  const home=`<circle cx="${A[0].toFixed(1)}" cy="${A[1].toFixed(1)}" r="4.5" fill="#4FF3E0" filter="url(#mglow)"/><circle cx="${B[0].toFixed(1)}" cy="${B[1].toFixed(1)}" r="4.5" fill="#FF5FA2" filter="url(#mglow)"/>
    ${lbl(A,"RACHEL · DC","#4FF3E0",4)}${lbl(B,"BRITTNEY · TAMPA","#FF5FA2",18)}`;
  const d=D(sel),m=matchFor(sel);
  const row=p=>{const f=d.flights[p],c=cost(d,p);return `<div class="kv"><span><b style="color:${p==="rachel"?"var(--lagoon)":"var(--flamingo)"}">${PEOPLE[p].name}</b> · <span class="mono">${f.from}→${f.to}</span> ${esc(f.ft)}</span><span>~$${c.mid.toLocaleString()}</span></div>`};
  const whose=(done("rachel")&&done("brittany"))?"your combined match.":(S.who?PEOPLE[S.who].name+"'s match.":"");
  el.innerHTML=`<div><span class="eyebrow">All 5 places on one map</span><p class="fine" style="margin:4px 0 0">Tap a gold pin to see both flights. ${m!=null?"Percentages are "+whose:"Take the quiz to see match scores here."}</p></div>
  <div class="map allmap"><svg viewBox="0 0 ${MW} ${MH}" role="img" aria-label="Map of all five trip options with flight paths from the DC area and Tampa">
    <defs><filter id="mglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <radialGradient id="mhalo"><stop offset="0" stop-color="#FFD66B" stop-opacity=".5"/><stop offset="1" stop-color="#FFD66B" stop-opacity="0"/></radialGradient>
    <pattern id="mdots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="#2A3D72"/></pattern></defs>
    ${stars}${land}${arcs}${hot}${home}${pins}</svg></div>
  <div class="pinrow">${DEST.map(x=>`<button class="chip${x.id===sel?" on":""}" data-pin="${x.id}">${esc(x.name)}</button>`).join("")}</div>
  <div class="panel"><span class="eyebrow">${d.passport?"Passport needed":"No passport"}${m!=null?` · ${m}% match`:""}</span><h2 style="margin:2px 0 4px">${esc(d.name)}</h2><p class="fine" style="margin:0 0 10px">${esc(d.tagline)}</p>
    ${row("rachel")}${row("brittany")}<p class="fine" style="margin:8px 0 12px">Per person: flight plus half of lodging${d.car.total?" and car":""}.</p>
    <button class="btn" data-open="${d.id}">See the full plan</button></div>`;
}
document.addEventListener("click",e=>{const g=e.target.closest&&e.target.closest("[data-pin]");if(!g)return;S.mapSel=g.dataset.pin;viewMap();});

function render(){
  document.querySelectorAll(".who button").forEach(b=>{b.setAttribute("aria-pressed",String(b.dataset.who===S.who));b.hidden=!!S.lock&&b.dataset.who!==S.lock;});
  document.querySelectorAll("[role=tab]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.tab===S.tab)));
  ["quiz","results","map","places","compare","admin"].forEach(t=>$("#view-"+t).hidden=t!==S.tab);
  document.body.dataset.tab=S.tab;
  heroMap();
  requestAnimationFrame(restoreStrips);
  if(S.tab==="quiz")viewQuiz(); if(S.tab==="results")viewResults(); if(S.tab==="map")viewMap(); if(S.tab==="places")viewPlaces(); if(S.tab==="compare")viewCompare(); if(S.tab==="admin")viewAdmin();
}
function setWho(w){if(S.lock&&w!==S.lock)return;S.who=w;if(S.api)history.replaceState(null,"",linkFor(w));S.step=done(w)?QUIZ.length:0;persist();render();}
document.addEventListener("click",e=>{
  const t=e.target.closest("button,a");if(!t)return;
  if(t.dataset.who){setWho(t.dataset.who);return;}
  if(t.dataset.tab){S.tab=t.dataset.tab;render();window.scrollTo({top:0});return;}
  if(t.classList.contains("opt")){const q=QUIZ[S.step];const i=+t.dataset.i;const A=S.answers[S.who];
    if(q.multi){const cur=new Set(A[q.id]||[]);cur.has(i)?cur.delete(i):cur.add(i);A[q.id]=[...cur];render();}
    else{A[q.id]=i;push();S.step++;render();} push();return;}
  if(t.id==="q-next"){const q=QUIZ[S.step];if(q.multi&&!S.answers[S.who][q.id])S.answers[S.who][q.id]=[];S.step++;push();if(S.step>=QUIZ.length){S.tab="results";}render();window.scrollTo({top:0});return;}
  if(t.id==="q-back"){S.step=Math.max(0,S.step-1);render();return;}
  if(t.id==="restart"){S.step=0;render();return;}
  if(t.id==="go-results"){S.tab="results";render();return;}
  if(t.dataset.open){S.tab="places";render();setTimeout(()=>{const c=document.getElementById("dest-"+t.dataset.open);if(c){c.querySelector("details").open=true;c.scrollIntoView({behavior:"smooth"});}},30);return;}
  if(t.dataset.vote){S.votes[S.who]=S.votes[S.who]===t.dataset.vote?null:t.dataset.vote;push();render();return;}
  if(t.dataset.copylink){copy(linkFor(t.dataset.copylink),$("#link-msg"),"Link copied");return;}
  if(t.id==="sync-save"){const m=$("#sync-msg");const raw=$("#sync-api").value.trim();const fromLink=parseLink(raw);
    const apiUrl=(fromLink?fromLink.api:raw).replace(/\/+$/,"");const key=fromLink?fromLink.key:$("#sync-key").value.trim();
    if(!/^https:\/\//.test(apiUrl)||!key){m.textContent="Enter the https:// worker address and the key.";return;}
    const prev=[S.api,S.key];S.api=apiUrl;S.key=key;m.textContent="Checking…";
    api("/api/rev").then(()=>{saveCfg();history.replaceState(null,"",linkFor(S.who));push();startSync();}).catch(err=>{[S.api,S.key]=prev;m.textContent=err.message;});return;}
  if(t.id==="sync-off"){S.api=null;S.key=null;S.remote=false;clearInterval(S.timer);try{localStorage.removeItem(CFG)}catch(e){}history.replaceState(null,"",(location.origin+location.pathname));render();return;}
  if(t.id==="admin-check"){adminCheck();return;}
  if(t.id==="copy-export"){const v=exportText();$("#export-text").value=v;copy(v,$("#export-msg"),"Copied. Paste it into Claude.");return;}
  if(t.id==="admin-refresh"){api("/api/state").then(d=>{AD.status=d;render();}).catch(err=>{AD.msg=err.message;render();});return;}
  if(t.dataset.sharelink){shareLinkTo(t.dataset.sharelink);return;}
  if(t.dataset.copyadmin){copy(adminLink(t.dataset.copyadmin),$("#msg-"+t.dataset.copyadmin),"Link copied");return;}
  if(t.id==="copy-code"){const v=$("#mycode").value;const m=$("#copy-msg");navigator.clipboard?.writeText(v).then(()=>m.textContent="Copied").catch(()=>{$("#mycode").select();m.textContent="Selected. Copy it from your keyboard menu."});return;}
  if(t.id==="load-code"){const m=$("#load-msg");try{const o=JSON.parse(decodeURIComponent(escape(atob($("#paste-code").value.trim()))));if(!PEOPLE[o.w]||typeof o.a!=="object")throw 0;if(o.w===S.who){m.textContent="That's your own code.";return;}S.answers[o.w]=o.a;S.votes[o.w]=o.v||null;persist();render();}catch(err){m.textContent="That code didn't work. Copy the whole thing and try again.";}return;}
});
/* ---------- admin: Jonathan sets up sync and makes each person's link ---------- */
const AD={api:"",key:"",checked:null,msg:"",status:null};
function adminLink(p){const base=(location.origin+location.pathname);return `${base}#${new URLSearchParams({api:AD.api,k:AD.key,me:p})}`}
function viewAdmin(){
  const ia=$("#admin-api"),ik=$("#admin-key");if(ia&&ik&&AD.msg!=="Checking…"&&!AD.checked){AD.api=ia.value.trim();AD.key=ik.value.trim();}
  if(!AD.api&&S.api){AD.api=S.api;AD.key=S.key;}
  const el=$("#view-admin");
  const st=p=>{const a=AD.status?.people?.[p];if(!a)return "hasn't opened it yet";return done2(a.answers)?(a.vote?`quiz done, picked ${D(a.vote)?.name||a.vote}`:"quiz done"):"started the quiz"};
  const card=p=>`<div class="person"><div class="who-l"><span>${PEOPLE[p].name}'s link</span>${AD.status?`<span class="fine">${esc(st(p))}</span>`:""}</div>
    <input type="text" id="link-${p}" readonly value="${esc(adminLink(p))}">
    <div class="row"><button class="btn${p==="rachel"?" pink":""}" id="share-${p}" data-sharelink="${p}">Send to ${PEOPLE[p].name}</button><button class="btn alt" id="copy-${p}" data-copyadmin="${p}">Copy</button><span class="fine" id="msg-${p}"></span></div>
    <p class="fine">Opening it on her phone starts the quiz as ${PEOPLE[p].name}, already synced. Saving it to her home screen keeps it handy.</p></div>`;
  el.innerHTML=`<div class="panel"><span class="eyebrow">Setup for Jonathan</span><h2>Make Rachel's and Brittney's links</h2>
    <p class="fine">Enter the Worker address from the "Deploy girls' trip worker" run summary and your TRIP_KEY secret. Each link carries the key after the #, which never reaches GitHub, so only send them by text.</p>
    <label class="fine" for="admin-api">Worker address</label><input type="text" id="admin-api" placeholder="https://girls-trip.yourname.workers.dev" value="${esc(AD.api)}" autocapitalize="off" autocorrect="off" spellcheck="false">
    <label class="fine" for="admin-key">Key (TRIP_KEY)</label><input type="text" id="admin-key" value="${esc(AD.key)}" autocapitalize="off" autocorrect="off" spellcheck="false">
    <div class="row"><button class="btn" id="admin-check">Check and make links</button><span class="fine" id="admin-msg">${esc(AD.msg)}</span></div></div>
    ${AD.checked!==null?`<div class="cost">${card("rachel")}${card("brittany")}</div>`:""}
    ${(AD.checked||S.api)?`<div class="panel"><span class="eyebrow">Their answers</span><h2>Share the results with Claude</h2><p class="fine">Everything they've answered so far, in plain words, plus each person's top 3, the combined top 3 and their picks. Copy it and paste it into your Claude chat to get bonus ideas that fit.</p><textarea id="export-text" readonly style="min-height:160px">${esc(exportText())}</textarea><div class="row"><button class="btn pink" id="copy-export">Copy answers for Claude</button><span class="fine" id="export-msg"></span></div></div>`:""}
    ${AD.checked?`<div class="panel"><span class="eyebrow">This phone</span><p class="fine">This phone is now synced too, without being Rachel or Brittney, so you can open "Our top 3" to watch their answers come in.</p><div class="row"><button class="btn alt" id="admin-refresh">Refresh status</button></div></div>`:""}`;
}
function exportText(){
  const L=[`Trip Finder answers, exported ${new Date().toLocaleString()}`,""];
  for(const p of Object.keys(PEOPLE)){
    const A=S.answers[p]||{};const fin=done(p);
    L.push(`${PEOPLE[p].name}${fin?"":" (not finished yet)"}:`);
    for(const q of QUIZ){const a=A[q.id];let txt;
      if(q.multi)txt=a==null?"(no answer)":(a.length?a.map(i=>q.opts[i].t).join(", "):"none of these");
      else txt=a==null?"(no answer)":q.opts[a].t;
      L.push(`- ${q.q} → ${txt}`);}
    if(fin)L.push(`- Her top 3: ${ranked(score(A,p)).slice(0,3).map(x=>`${D(x.id).name} (${x.pct}%)`).join(", ")}`);
    L.push(`- Final pick: ${S.votes[p]?D(S.votes[p]).name:"not yet"}`);
    L.push("");
  }
  if(done("rachel")&&done("brittany"))L.push(`Combined top 3: ${combined().slice(0,3).map(x=>`${D(x.id).name} (${x.pct}%)`).join(", ")}`);
  return L.join("\n");
}
const done2=a=>QUIZ.filter(q=>!q.multi&&!q.optional).every(q=>a&&a[q.id]!=null);
async function adminCheck(){
  const raw=$("#admin-api").value.trim();const fromLink=parseLink(raw);
  AD.api=(fromLink?fromLink.api:raw).replace(/\/+$/,"");AD.key=fromLink?fromLink.key:$("#admin-key").value.trim();
  if(!/^https?:\/\//.test(AD.api)||!AD.key){AD.msg="Enter the https:// worker address and the key.";AD.checked=null;render();return;}
  AD.msg="Checking…";$("#admin-msg").textContent=AD.msg;
  const prev=[S.api,S.key];S.api=AD.api;S.key=AD.key;
  try{AD.status=await api("/api/state");AD.checked=true;AD.msg="Connected. The links are ready.";saveCfg();startSync();}
  catch(err){[S.api,S.key]=prev;AD.checked=false;AD.status=null;AD.msg=err.message+" The links below use what you typed, so check them before sending.";}
  render();
}
async function shareLinkTo(p){const url=adminLink(p),m=$("#msg-"+p);
  const text=`${PEOPLE[p].name}, here's your trip quiz for Feb 10–13. Takes 2 minutes: ${url}`;
  if(navigator.share){try{await navigator.share({title:"Trip Finder",text});return}catch(e){if(e&&e.name==="AbortError")return}}
  copy(text,m,"Copied. Paste it into a text.");}

let rz;addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(paintAll,150)});
(function boot(){
  const l=parseLink(location.hash);let saved=null;try{saved=JSON.parse(localStorage.getItem(CFG))}catch(e){}
  /* a personal link (me=...) locks this phone to that person, so nobody can flip the toggle to peek */
  if(l){S.api=l.api;S.key=l.key;S.lock=l.me||null;if(l.me)S.who=l.me;saveCfg();persist();}
  else if(saved&&saved.api&&saved.key){S.api=saved.api;S.key=saved.key;S.lock=saved.lock||null;if(S.lock)S.who=S.lock;if(S.who)history.replaceState(null,"",linkFor(S.who));}
  if(S.who&&done(S.who))S.step=QUIZ.length;
  if(location.hash==="#admin")S.tab="admin";
  render();startSync();
})();

/* Self-update: phones (especially home-screen apps) can hold an old copy.
   If the live version is newer, reload from a fresh URL. Bump with version.json and the ?v= in index.html. */
const APP_VERSION=29;
function checkVersion(){fetch("version.json?t="+Date.now(),{cache:"no-store"}).then(r=>r.ok?r.json():null).then(j=>{
  if(j&&j.v>APP_VERSION){const u=new URL(location.href);if(u.searchParams.get("v")===String(j.v))return;u.searchParams.set("v",j.v);location.replace(u.toString());}
}).catch(()=>{});}
checkVersion();document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkVersion()});
