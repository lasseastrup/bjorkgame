// What the child can answer when Mormor says something, and what she says to that. Always three answers, and never a
// wrong one. A new conversation is a new entry here; tools/voice/make.py speaks it.
//
//   id of her line: [ [picture, mood, what the child says, how, what she says then, how, { … }], … three of them ]
//
//   more: rm / ra  her mood and gesture    act  the child's gesture    by  somebody else replies
//         does  what happens afterwards (src/story/talk.js)
//
// The child's words get the ids <id>_a, _b, _c, the replies <id>_ra, _rb, _rc. Nobody ever says the child's name.
export const ANSWERS = {
  // --- Morning in the shop ------------------------------------------------------------------------------------
  shop_1: [
    ["sun", "joy", "Godmorgen, Mormor!", "[cheerful]", "Har du sovet godt? Du har hår som en høstak!", "[laughing, tender]", { act: "wave", ra: "laugh" }],
    ["zzz", "sleepy", "Jeg sover endnu.", "[yawning]", "Nå! Hvem er det så, jeg taler med?", "[playing along, amused]", { act: "nod", rm: "surprised" }],
    ["cookie", "happy", "Jeg er også sulten!", "[eager]", "Det er du altid! Først dyrene. Så dig.", "[laughing]", { act: "hands" }],
  ],
  shop_5: [
    ["laugh", "sly", "Vinden griner da ikke!", "[not fooled, amused]", "Jo da. Den er … meget kilden.", "[nervous, a terrible liar]", { act: "point", rm: "guilty" }],
    ["ghost", "scared", "Er det et spøgelse?", "[whispers, a little scared]", "Nej, nej! Spøgelser banker altid på først.", "[reassuring, quite serious]", { act: "gasp", rm: "surprised", ra: "no" }],
    ["what", "neutral", "Nå. Okay.", "[shrugging it off]", "Puha! … Jeg mener … godt!", "[relieved, then covering it up]", { act: "shrug", rm: "guilty" }],
  ],
  shop_6: [
    ["hand", "surprised", "Det var ikke mig!", "[innocent]", "Du har krummer på næsen! … Nå nej. Det er en fregne.", "[suspicious, then amused]", { act: "no", rm: "sly" }],
    ["look", "joy", "En tyv!", "[thrilled]", "En muffintyv! Her i butikken!", "[shocked and thrilled]", { act: "point", rm: "surprised", ra: "gasp" }],
    ["muffin", "sly", "Jeg spiste kun én.", "[guilty, small]", "Kun én? Der var tolv!", "[laughing, astonished]", { act: "shrug", rm: "surprised" }],
  ],
  shop_9: [
    ["hatch", "surprised", "Hvad er der dernede?", "[curious]", "Ingenting! Kun … syltetøj.", "[lying badly]", { act: "point", rm: "guilty", ra: "no" }],
    ["voice", "sly", "Døren sagde noget!", "[not fooled]", "Det er … en meget gammel dør. De snakker lidt.", "[lying badly]", { act: "point", rm: "guilty" }],
    ["shh", "proud", "Jeg kan holde på en hemmelighed.", "[whispers, proud]", "Kan du? Det er der ellers ingen i familien, der kan.", "[amused, giving in]", { act: "shh", rm: "happy" }],
  ],
  // --- The cellar ---------------------------------------------------------------------------------------------
  cel_5: [
    ["talk", "joy", "Hej, Muffin!", "[friendly]", "Hej! … Muffin!", "[overjoyed]", { act: "wave", by: "muffin", rm: "joy" }],
    ["fork", "sly", "Må jeg spise ham?", "[cheeky]", "Nej! Han er en ven. Ikke en kage.", "[laughing, shocked]", { act: "think", rm: "surprised", ra: "no" }],
    ["heart", "love", "Må jeg beholde ham?", "[hopeful]", "Det er vist ham, der beholder dig.", "[warm, amused]", { act: "hands", rm: "love" }],
  ],
  cel_6: [
    ["monster", "surprised", "Er der MONSTRE?", "[astonished]", "Rare monstre. Meget rare monstre.", "[whispers, warm]", { act: "gasp" }],
    ["star", "proud", "Det vidste jeg godt!", "[proud]", "Gjorde du? Og her har jeg listet rundt i sokker!", "[astonished, laughing]", { act: "cheer", rm: "surprised" }],
    ["teeth", "scared", "Bider de?", "[a little scared]", "Kun i kager.", "[reassuring, amused]", { act: "cower" }],
  ],
  cel_8: [
    ["map", "proud", "Jeg finder dem!", "[brave]", "Det håbede jeg, du ville sige!", "[moved, happy]", { act: "cheer", rm: "joy", ra: "hug" }],
    ["heart", "sad", "Stakkels monstre!", "[full of pity]", "Ja. De savner os. Og vi savner dem.", "[tender, sad]", { rm: "sad", ra: "nod" }],
    ["boots", "surprised", "Kan du ikke gøre det?", "[wondering]", "Med de her knæ? De siger knæk, hver gang jeg griner!", "[laughing at herself]", { act: "point", rm: "surprised", ra: "laugh" }],
  ],
  cel_13: [
    ["shh", "sly", "Jeg siger det ikke til nogen!", "[whispers]", "Godt. Heller ikke til postkassen!", "[whispers, playful]", { act: "shh" }],
    ["graa", "angry", "Han er dum!", "[cross]", "Måske er han bare ked af det. Men hold øje med ham!", "[gentle, then secretive]", { act: "stamp", rm: "sad" }],
    ["eye", "scared", "Hvad gør han så?", "[a little scared]", "Så rydder han op. Det er frygteligt!", "[whispers with horror]", { act: "gasp", rm: "scared" }],
  ],
  // --- Out on the island --------------------------------------------------------------------------------------
  hill_7: [
    ["bush", "proud", "Jeg ER en busk!", "[proud, giggling]", "Så må jeg hellere vande dig!", "[laughing]", { act: "cheer" }],
    ["snuser", "joy", "De er ikke så kloge.", "[giggling]", "Nej. Men sig det ikke til dem. De bliver så kede af det.", "[whispers, amused]", { act: "laugh" }],
    ["moon", "happy", "Må jeg altid være en busk?", "[hopeful]", "Kun til sengetid. Buske børster aldrig tænder!", "[teasing]", { act: "hands" }],
  ],
  home_come: [
    ["home", "happy", "Jeg kommer hjem!", "[happy]", "Dejligt! Jeg sætter kakao over.", "[warm]", { act: "wave", does: "home" }],
    ["map", "joy", "Jeg vil på eventyr!", "[thrilled]", "Så løb! Men husk, hvor huset ligger.", "[cheerful]", { act: "cheer" }],
    ["what", "sly", "Kan jeg gøre begge dele?", "[cheeky]", "Ja! Bare ikke på samme tid.", "[amused]", { act: "think" }],
  ],
  home_all5: [
    ["boots", "joy", "Jeg skynder mig!", "[eager]", "Men ikke så hurtigt, at støvlerne bliver glemt!", "[laughing]", { act: "nod" }],
    ["talk", "surprised", "Hvad er det?", "[curious]", "Det siger man ikke i en konkylie. Man ved aldrig, hvem der lytter.", "[whispers, secretive]", { act: "hands" }],
    ["cake", "sly", "Er det kage?", "[hopeful]", "Det er vigtigere end kage. … Næsten.", "[solemn, then amused]", { act: "think" }],
  ],
  for_title: [
    ["look", "happy", "Hvor er den henne?", "[curious]", "Kig efter en busk, der griner.", "[amused]", { act: "think" }],
    ["talk", "joy", "Hej, grønne!", "[calling out]", "Shh! Så gemmer den sig!", "[whispers, laughing]", { act: "wave" }],
    ["bush", "proud", "Jeg kan også være grøn!", "[proud]", "Ja, når du er en busk!", "[laughing]", { act: "cheer" }],
  ],
  bea_title: [
    ["puddle", "love", "Ja! De hvisker.", "[dreamy]", "De hvisker … hop i!", "[whispers, then playful]", { act: "nod" }],
    ["gull", "sly", "Jeg kan kun høre måger.", "[dry]", "De råber på is. Det gør de altid.", "[laughing]", { act: "point" }],
    ["duck", "joy", "Må jeg bade?", "[eager]", "Ja! Din badering ligner en and. Så tror ænderne, at I er i familie.", "[amused]", { act: "hands" }],
  ],
  mea_title: [
    ["boots", "proud", "Jeg er hurtigere!", "[boasting]", "Det vil jeg se! Jeg tager tid.", "[challenging, cheerful]", { act: "stamp" }],
    ["rocket", "surprised", "Hvor hurtig?", "[astonished]", "Så hurtig, at den er kommet, før den er gået.", "[amused]", { act: "hands" }],
    ["eye", "happy", "Hvordan ser den ud?", "[curious]", "Det når man aldrig at se!", "[laughing]", { act: "think" }],
  ],
  bog_title: [
    ["hand", "surprised", "Det var ikke mig!", "[innocent]", "Det siger man altid. Så er det nok et monster.", "[amused]", { act: "no" }],
    ["prut", "sly", "Det var mig.", "[owning up, giggling]", "Tak, fordi du siger det! Men den her er større.", "[laughing]", { act: "shrug" }],
    ["muffin", "joy", "Det er Muffin!", "[giggling]", "MUFFIN?!", "[deeply offended]", { act: "point", by: "muffin", rm: "surprised" }],
  ],
  mou_title: [
    ["up", "sly", "Næsten?", "[not fooled]", "Der er et, der er lidt højere. Men det er ikke så pænt.", "[proud, a little hurt]", { act: "think" }],
    ["snow", "scared", "Jeg fryser!", "[shivering]", "Hop op og ned! Eller find en, der giver gode kram.", "[caring]", { act: "shake" }],
    ["ball", "joy", "Må jeg kaste med sne?", "[eager]", "Ja. Men ikke efter din mormor!", "[laughing]", { act: "throw" }],
  ],
  dar_title: [
    ["star", "proud", "Jeg er ikke bange!", "[brave]", "Nej. Og hvis du bliver det, så tag Muffin i hånden.", "[gentle]", { act: "stamp" }],
    ["moon", "scared", "Jeg er lidt bange.", "[small voice]", "Det er jeg også. Så er vi bange sammen. Det er kun halvt så slemt.", "[very tender]", { act: "cower", does: "hearts" }],
    ["light", "surprised", "Hvem har slukket lyset?", "[puzzled]", "Det ved jeg ikke. Men du kan tænde det igen.", "[warm, hopeful]", { act: "hands" }],
  ],
  // --- Small good deeds ---------------------------------------------------------------------------------------
  for_4: [
    ["nut", "happy", "Må jeg smage en nød?", "[hopeful]", "Spørg først egernet. Det har talt dem.", "[amused]", { act: "hands" }],
    ["talk", "surprised", "Hvad siger det?", "[curious]", "Det siger tusind tak. På egernsk.", "[delighted]", { act: "think" }],
    ["paw", "joy", "Jeg vil også være et egern!", "[thrilled]", "Så skal du glemme, hvor du har lagt dine ting. … Nå, det kan du godt!", "[teasing, loving]", { act: "cheer" }],
  ],
  bea_4: [
    ["duck", "joy", "Rap, rap!", "[quacking]", "Rap, rap, rap! … Hvad sagde vi?", "[quacking, then laughing]", { act: "laugh" }],
    ["heart", "love", "Må jeg få en ælling?", "[pleading]", "Den har en mor. Men du må besøge dem hver dag.", "[kind]", { act: "hands" }],
    ["hand", "happy", "De er så bløde!", "[enchanted]", "Ja. Som små skyer med fødder.", "[tender]", { act: "pet" }],
  ],
  mea_3: [
    ["hen", "joy", "Kykeliky!", "[crowing like a cockerel]", "Nu er der én mere! Ind i hønsehuset med dig!", "[laughing]", { act: "cheer" }],
    ["boots", "sleepy", "De var hurtige!", "[out of breath]", "Ja. Høns kan alt. Undtagen at stå i kø.", "[amused]", { act: "shrug" }],
    ["feather", "surprised", "Kan høns flyve?", "[curious]", "Det tror de selv. Det er næsten det samme.", "[kind, amused]", { act: "think" }],
  ],
  bog_4: [
    ["bang", "sly", "BØH!", "[shouting to scare somebody]", "Ih! Nu fik JEG hikke! … Hik!", "[startled, then hiccuping]", { act: "cheer" }],
    ["frog", "joy", "Kvæk!", "[croaking like a frog]", "Kvæk selv!", "[croaking, laughing]", { act: "laugh" }],
    ["glass", "happy", "Hvad hjælper ellers mod hikke?", "[curious]", "Et glas vand. I munden. Ikke på hovedet. Det har jeg prøvet.", "[matter of fact, amused]", { act: "think" }],
  ],
  mou_3: [
    ["lamb", "joy", "Det sagde mæh!", "[delighted]", "Det betyder: Tusind tak. Og: Har du en kiks?", "[amused]", { act: "point" }],
    ["heart", "love", "Må jeg også få et kram?", "[small voice]", "Når du kommer hjem, får du to. Et fra mig og et fra Muffin.", "[loving]", { act: "hug", does: "hearts" }],
    ["sock", "happy", "Det er helt blødt!", "[enchanted]", "Ja. Det er jo en sok, der ikke er strikket endnu.", "[laughing]", { act: "pet" }],
  ],
  // --- The secret is in danger, and further on ------------------------------------------------------------------
  ins_15: [
    ["voice", "sly", "Du er ikke god til at lyve, Mormor.", "[giggling]", "Nej. Det er derfor, jeg strikker.", "[sighs, amused]", { act: "point" }],
    ["graa", "sad", "Han så ked ud.", "[thoughtful]", "Ja. Det lagde jeg også mærke til.", "[quiet, thoughtful]", { act: "think", rm: "sad", ra: "nod" }],
    ["cheer", "joy", "Vi klarede det!", "[triumphant]", "Det gjorde vi! Fordi du kunne stå så stille.", "[proud, laughing]", { act: "cheer", rm: "joy" }],
  ],
  gat_2: [
    ["star", "proud", "Jeg tør godt!", "[brave]", "Det vidste jeg.", "[proud, tender]", { act: "stamp", rm: "love" }],
    ["what", "surprised", "Heller ikke dig?", "[astonished]", "Jeg prøvede engang. Jeg kom til det første træ.", "[embarrassed, amused]", { act: "hands", rm: "guilty" }],
    ["light", "scared", "Er der helt mørkt?", "[a little scared]", "Ja. Men du har en pensel, en ven og gode støvler.", "[encouraging]", { act: "cower", rm: "happy" }],
  ],
  end_8: [
    ["cup", "joy", "Med flødeskum?", "[hopeful]", "Med et helt bjerg!", "[laughing]", { act: "cheer" }],
    ["holger", "surprised", "Også Holger?", "[wondering]", "Så skal vi bruge en større kop. En sø, for eksempel!", "[laughing]", { act: "point" }],
    ["georg", "happy", "Også Georg?", "[gentle]", "Især Georg.", "[very warm]", { act: "nod", rm: "love" }],
  ],
  aft_1: [
    ["map", "joy", "Er HELE øen min?", "[astonished]", "Ja. Men du skal selv rydde op på den!", "[teasing]", { act: "cheer" }],
    ["hat", "happy", "Hvor er nisserne?", "[curious]", "Kig under, bag ved og ovenpå. Og lyt, om nogen fniser!", "[playful]", { act: "think" }],
    ["heart", "love", "Jeg vil hellere blive hos dig.", "[loving]", "Det må du altid. Der er plads til to i min stol.", "[deeply loving]", { act: "hug", rm: "love", does: "hug" }],
  ],
  // --- A chat in the shop ---------------------------------------------------------------------------------------
  mor_1: [
    ["scarf", "sly", "Er det til en giraf?", "[giggling]", "Ja. Eller til en meget lang fod.", "[laughing at herself]", { act: "think" }],
    ["heart", "love", "Det er flot!", "[admiring]", "Tak, skat. Det er kun tre meter for langt.", "[pleased]", { act: "cheer" }],
    ["yarn", "happy", "Må jeg prøve at strikke?", "[eager]", "Ja da! Det er bare knuder, man har lavet med vilje.", "[encouraging]", { act: "hands" }],
  ],
  mor_2: [
    ["fire", "surprised", "Spyede de ild?", "[thrilled]", "Nej. De spyede fisk. … Så det var nok måger.", "[remembering, then amused]", { act: "gasp" }],
    ["sandwich", "scared", "Blev du bange?", "[worried]", "Kun for min madpakke.", "[dry, amused]", { act: "cower" }],
    ["dragon", "joy", "Jeg vil have en drage!", "[thrilled]", "Så skal den sove udenfor. Og børste tænder.", "[laughing]", { act: "cheer" }],
  ],
  mor_3: [
    ["glass", "surprised", "Skal jeg DRIKKE vandpytter?", "[astonished]", "Nej, nej, nej! Omvendt! … Nej, heller ikke det.", "[flustered, laughing]", { act: "gasp", rm: "surprised", ra: "no" }],
    ["puddle", "happy", "Hvorfor skal man hoppe i dem?", "[curious]", "Fordi de ellers bliver kede af det.", "[quite serious]", { act: "think" }],
    ["sock", "sly", "Jeg har våde sokker.", "[giggling]", "Så har du hoppet rigtigt!", "[laughing]", { act: "shake" }],
  ],
  mor_4: [
    ["zzz", "sly", "Det lyder som en, der snorker.", "[not fooled]", "Vandrør kan da ikke snorke. … Vel?", "[amused, then unsure]", { act: "point", rm: "surprised" }],
    ["up", "surprised", "Måske er det en kæmpe?", "[whispers, excited]", "En kæmpe? Hvor skulle den dog ligge?", "[laughing, unsuspecting]", { act: "gasp" }],
    ["nulle", "joy", "Det er Nulle!", "[giggling]", "Så stor en lyd fra så lille en kanin?", "[astonished, laughing]", { act: "laugh" }],
  ],
  mor_5: [
    ["heart", "love", "Jeg elsker dig.", "[very tender]", "Og jeg elsker dig. Hele vejen rundt om øen.", "[deeply loving]", { act: "hug", rm: "love", does: "hug" }],
    ["prut", "sly", "Også når jeg prutter?", "[giggling]", "Især når du prutter!", "[bursting out laughing]", { act: "laugh", rm: "joy" }],
    ["what", "surprised", "Hvorfor?", "[wondering]", "Fordi du er dig. Det er der ingen andre, der kan finde ud af.", "[very tender]", { act: "hands", rm: "love", does: "hearts" }],
  ],
  mor_6: [
    ["star", "proud", "Det er kunst!", "[grand]", "Det er det nemlig. Hold poterne væk, Nulle!", "[proud, then strict and amused]", { act: "bow" }],
    ["picture", "surprised", "Hænger det ikke skævt?", "[wondering]", "Nej. Det er væggen, der er skæv.", "[quite sure]", { act: "think" }],
    ["crown", "sly", "Må det få en guldramme?", "[hopeful]", "Rammen er malet med sennep. Det er næsten guld!", "[secretive, amused]", { act: "hands" }],
  ],
  mor_regn: [
    ["puddle", "joy", "Jeg vil ud og hoppe i vandpytter!", "[thrilled]", "Så hop! Men hop UDEN FOR døren.", "[laughing]", { act: "cheer" }],
    ["cloud", "surprised", "Hvem har åbnet for hanen?", "[puzzled]", "Det har himlen. Den glemmer altid at lukke.", "[amused]", { act: "hands" }],
    ["home", "sleepy", "Jeg bliver indenfor.", "[cosy]", "Så får du et tæppe og en kiks.", "[cosy, warm]", { act: "nod" }],
  ],
  pet_5: [
    ["nulle", "love", "Nulle er den bedste!", "[loving]", "Shh! Det må Fru Mis ikke høre.", "[whispers, amused]", { act: "cheer" }],
    ["elephant", "joy", "Må vi få en elefant?", "[thrilled]", "Ja. Hvis du kan få den ind ad døren.", "[laughing]", { act: "hands" }],
    ["heart", "proud", "Jeg vil være dyrlæge!", "[proud]", "Det er du jo næsten! Du mangler kun en hvid kittel.", "[proud, loving]", { act: "nod" }],
  ],
  // What she asks when there is time to talk
  sp_mad: [
    ["pancake", "joy", "Pandekager!", "[thrilled]", "Med is! Og en gulerod. Så er det sundt.", "[cheerful]", { act: "cheer" }],
    ["muffin", "sly", "Muffins!", "[cheeky]", "Muffin vil også have muffin!", "[excited]", { act: "cheer", by: "muffin", rm: "joy" }],
    ["broccoli", "proud", "Broccoli!", "[very grown-up]", "Hvem er du? Og hvad har du gjort ved mit barnebarn?", "[astonished, suspicious]", { act: "nod", rm: "surprised" }],
  ],
  sp_farve: [
    ["strawberry", "joy", "Rød!", "[sure]", "Som jordbær og varme kinder. Så finder jeg det røde garn!", "[delighted]", { act: "cheer", does: "yarn", yarn: "#d8423c" }],
    ["puddle", "happy", "Blå!", "[sure]", "Som havet, når det er i godt humør. Så finder jeg det blå garn!", "[delighted]", { act: "cheer", does: "yarn", yarn: "#3f8fd6" }],
    ["rainbow", "love", "Alle sammen!", "[full of joy]", "Så er du født på den helt rigtige ø!", "[moved, laughing]", { act: "cheer", does: "yarn", yarn: "" }],
  ],
  sp_dag: [
    ["bush", "proud", "Jeg har været en busk.", "[proud]", "Hele dagen? Så må du være træt i bladene!", "[laughing]", { act: "nod" }],
    ["what", "sleepy", "Ikke noget.", "[lazy, content]", "Det er også vigtigt engang imellem.", "[wise, warm]", { act: "shrug" }],
    ["boots", "sly", "Jeg prøvede at fange min skygge.", "[out of breath, giggling]", "Fik du fat i den? … Nå, men den sidder jo fast i dine støvler!", "[curious, then laughing]", { act: "think" }],
  ],
  sp_vits: [
    ["laugh", "joy", "Ja!", "[eager]", "Hvad sagde det ene monster til det andet? … Ikke noget. Det havde munden fuld af muffin!", "[telling a joke, then laughing out loud]", { act: "nod", rm: "joy", ra: "laugh", does: "laugh" }],
    ["think", "sly", "Kun hvis den er sjov!", "[teasing]", "Det ved man først, når man griner.", "[amused, wise]", { act: "think" }],
    ["nulle", "neutral", "Nej tak!", "[polite]", "Så fortæller jeg den til Nulle. Han griner altid med ørerne.", "[not offended at all]", { act: "no" }],
  ],
  sp_ven: [
    ["muffin", "joy", "Muffin!", "[sure]", "Muffin er … VENNEN!", "[touched, overjoyed]", { act: "cheer", by: "muffin", rm: "love", does: "hearts" }],
    ["mormor", "love", "Dig!", "[loving]", "Åh, skat! Nu dugger mine briller.", "[deeply touched]", { act: "hug", rm: "love", does: "hug" }],
    ["cheer", "happy", "Alle sammen!", "[full of joy]", "Så er du meget rig.", "[tender, proud]", { act: "cheer", rm: "love" }],
  ],
  sp_tal: [
    ["rocket", "sly", "En, to … hundrede!", "[counting, then cheating]", "Det gik hurtigt! Du er et geni!", "[astonished, laughing]", { act: "hands", rm: "surprised" }],
    ["zzz", "sleepy", "Ja, men det tager lang tid.", "[sighing]", "Så gem det, til du ikke kan falde i søvn.", "[wise, amused]", { act: "nod" }],
    ["mormor", "happy", "Nej. Kan du?", "[honest, curious]", "Ja. Men jeg falder altid i søvn ved tredive.", "[laughing at herself]", { act: "shrug" }],
  ],
  sp_dans: [
    ["music", "joy", "JA!", "[thrilled]", "Så giver vi den gas!", "[laughing, lively]", { act: "cheer", rm: "joy", does: "dance" }],
    ["muffin", "sly", "Kun hvis Muffin er med!", "[bargaining]", "Han danser allerede!", "[laughing]", { act: "point", rm: "joy", does: "dance" }],
    ["boots", "sleepy", "Mine ben er trætte.", "[tired]", "Så danser vi bare med armene!", "[cheerful]", { act: "shrug", rm: "joy", does: "dance", tired: true }],
  ],
  sp_hem: [
    ["shh", "joy", "JA!", "[whispers, thrilled]", "Det var mig, der spiste den sidste muffin. Shh!", "[whispers, guilty and amused]", { act: "nod", rm: "guilty", ra: "shh" }],
    ["up", "surprised", "Er den stor?", "[whispers, curious]", "Så stor som et hus! … Men nu har jeg glemt den.", "[whispers, then puzzled]", { act: "hands" }],
    ["voice", "sly", "Nej. Jeg kommer til at sige den.", "[honest, giggling]", "Det var ærligt! Så hvisker jeg den til Nulle.", "[laughing]", { act: "no" }],
  ],
  sp_stor: [
    ["monster", "proud", "Monsterpasser!", "[proud]", "Det ER du jo! Så er du færdig med at blive stor.", "[laughing, proud]", { act: "cheer", rm: "love" }],
    ["bush", "sly", "En busk!", "[giggling]", "Et godt arbejde! Man er ude i luften hele dagen.", "[quite serious]", { act: "cheer", does: "bush" }],
    ["mormor", "love", "Ligesom dig!", "[loving]", "Åh! Så skal du bare øve dig i at glemme, hvor brillerne er.", "[touched, laughing]", { act: "hug", rm: "love", does: "hearts" }],
  ],
  sp_tand: [
    ["tooth", "joy", "Ja! Den her!", "[proud, showing]", "Pas på, at du ikke taber den i grøden!", "[excited]", { act: "point" }],
    ["lock", "neutral", "Nej, de sidder fast.", "[matter of fact]", "Det gør mine også. De sidder fast i et glas!", "[bursting out laughing]", { act: "no", rm: "joy", ra: "laugh" }],
    ["star", "surprised", "Kommer tandfeen så?", "[hopeful]", "Ja. Hun er i familie med nisserne. Men hun betaler bedre!", "[secretive, amused]", { act: "hands" }],
  ],
  sp_nat: [
    ["cloud", "joy", "At jeg fløj!", "[enchanted]", "Så vokser du! … Eller også faldt du ud af sengen.", "[wise, then amused]", { act: "cheer" }],
    ["muffin", "love", "Om en KÆMPE muffin!", "[dreamy]", "En kæmpe … Muffin?", "[whispers with awe]", { act: "hands", by: "muffin", rm: "surprised" }],
    ["pillow", "sleepy", "Det har jeg glemt.", "[yawning]", "Så ligger den nok endnu under puden.", "[amused]", { act: "shrug" }],
  ],
  sp_kram: [
    ["what", "sad", "Nej!", "[pretending to be sad]", "Så kom her!", "[laughing, loving]", { act: "no", rm: "love", does: "hug" }],
    ["heart", "sly", "Ja, men jeg vil have et til!", "[cheeky]", "Man kan aldrig få for mange.", "[loving]", { act: "nod", rm: "love", does: "hug" }],
    ["present", "love", "Jeg vil give DIG et!", "[loving]", "Åh! Det var lige det, jeg manglede.", "[deeply touched]", { act: "point", rm: "love", does: "hug" }],
  ],
  // --- Seasons, photographs, clues and the letterbox --------------------------------------------------------------
  jul_1: [
    ["heart", "joy", "Glædelig jul, Mormor!", "[full of joy]", "Kom her, og få et kram!", "[loving, festive]", { act: "wave", rm: "love", does: "hug" }],
    ["present", "sly", "Er der gaver?", "[hopeful]", "Gaver? Hvad er nu det for noget? … Jeg driller!", "[playing dumb, then laughing]", { act: "hands", rm: "sly" }],
    ["hat", "surprised", "Er du julemanden?", "[whispers, suspicious]", "Nej. Jeg har ikke skæg. … Endnu!", "[laughing]", { act: "think", rm: "joy" }],
  ],
  jul_3: [
    ["present", "love", "Bare én?", "[pleading]", "Nej. Heller ikke en halv!", "[teasing]", { act: "hands" }],
    ["voice", "sly", "Jeg ryster dem bare lidt.", "[innocent]", "Det kan jeg høre! Det kan hele øen!", "[laughing]", { act: "shake" }],
    ["moon", "sad", "Der er SÅ længe til!", "[sighing deeply]", "Ja. At vente er noget af det sværeste, der findes.", "[tender]", { act: "stamp" }],
  ],
  nyt_1: [
    ["rocket", "joy", "Godt nytår, Mormor!", "[full of joy]", "Tak, skat! Det bliver et godt år. Det kan jeg lugte.", "[festive]", { act: "cheer", does: "hearts" }],
    ["up", "proud", "Er jeg blevet større nu?", "[hopeful, proud]", "Ja! Mindst en hel krumme.", "[measuring, amused]", { act: "hands" }],
    ["hatch", "surprised", "Hvor blev det gamle år af?", "[puzzled]", "Det ligger i skuffen sammen med de gamle billeder.", "[tender, amused]", { act: "think" }],
  ],
  foto_1: [
    ["cat", "surprised", "En HALV kat?", "[astonished]", "Ja. Resten af den måtte sove udenfor.", "[amused]", { act: "gasp" }],
    ["mormor", "happy", "Har DU været lille?", "[astonished]", "Ja! Endda mindre end dig. Men kun i starten.", "[laughing]", { act: "point" }],
    ["home", "sly", "Hvor er huset nu?", "[curious]", "Det står her endnu. Vi har bare bygget butikken uden på det.", "[secretive, amused]", { act: "think" }],
  ],
  clue_toes: [
    ["foot", "sly", "Det ER tæer!", "[sure]", "Ja, ja. Og bakken er en mave!", "[laughing, unsuspecting]", { act: "point" }],
    ["feather", "joy", "Må jeg kilde dem?", "[giggling]", "Kilde sten? Ja, prøv bare. … Hov! Rystede jorden lige?", "[amused, then startled]", { act: "hands", does: "shake" }],
    ["laugh", "happy", "Ja, du er fjollet!", "[teasing, loving]", "Tak, skat! Det har jeg øvet mig på i mange år.", "[proud, laughing]", { act: "laugh" }],
  ],
  clue_cave: [
    ["voice", "sly", "Det lugter som en mund.", "[suspicious]", "Sikke noget sludder! Huler har da ingen mund. … Vel?", "[laughing, then unsure]", { act: "think" }],
    ["dragon", "scared", "Er der en drage derinde?", "[whispers, scared]", "Nej da! Så ville mine underbukser være helt sorte!", "[laughing]", { act: "gasp" }],
    ["talk", "joy", "Må jeg råbe derind?", "[eager]", "Ja. Men råb noget pænt!", "[amused]", { act: "hands" }],
  ],
  post_2: [
    ["boots", "joy", "Jeg henter det!", "[eager]", "Skynd dig, før mågerne læser det!", "[laughing]", { act: "cheer" }],
    ["present", "surprised", "Er det til mig?", "[hopeful]", "Det ved man først, når man har kigget.", "[playful]", { act: "point" }],
    ["heart", "happy", "Hvem er det fra?", "[curious]", "En, der holder af dig. Og dem er der mange af!", "[loving]", { act: "think" }],
  ],
  rig_hjem: [
    ["graa", "joy", "Vi drillede Hr. Grå!", "[giggling, proud]", "Det kan han kun have godt af. Grinede han?", "[laughing, curious]", { act: "laugh" }],
    ["fly", "proud", "Jeg fløj ud af en skorsten!", "[thrilled]", "Nå, det er derfor, du har sod på næsen!", "[laughing]", { act: "cheer", rm: "surprised" }],
    ["heart", "sad", "Han var helt alene.", "[quiet, thoughtful]", "Et helt kongerige … og ingen at lege med. Stakkels mand.", "[tender, sad]", { act: "nod", rm: "sad" }],
  ],
  nis_hat: [
    ["hat", "joy", "Jeg vil have den på NU!", "[impatient]", "Så løb hjem til spejlet!", "[laughing]", { act: "stamp" }],
    ["mirror", "happy", "Er jeg pæn i den?", "[curious]", "Du er pæn med alt på hovedet. Også en spand!", "[loving, amused]", { act: "bow" }],
    ["porridge", "surprised", "Hvad vil de have for den?", "[curious]", "Grød. Nisser vil altid have grød.", "[quite sure]", { act: "think" }],
  ],
  nis_all: [
    ["mormor", "surprised", "Heller ikke dig?", "[astonished]", "Jeg kom til treogtyve. Den sidste sad på min egen hat!", "[laughing at herself]", { act: "point" }],
    ["laugh", "joy", "De fnisede hele tiden!", "[giggling]", "Ja. Nisser er ikke gode til at være stille.", "[amused]", { act: "laugh" }],
    ["hat", "sly", "Skal jeg finde dem igen?", "[tired and cheeky]", "Nej, nej. Nu er det dem, der skal finde dig!", "[laughing]", { act: "think" }],
  ],
  hint_stop: [
    ["cup", "happy", "Ja, pause!", "[content]", "Godt! Drik lidt vand, og giv nogen et kram.", "[loving]", { act: "nod" }],
    ["clock", "sly", "Fem minutter mere!", "[bargaining]", "Fem minutter. Jeg tæller på fingrene!", "[amused, strict]", { act: "hands" }],
    ["muffin", "love", "Hvem passer på Muffin?", "[caring]", "Det gør jeg. Han får to muffins og en historie.", "[tender]", { act: "think" }],
  ],
};

/** What Mormor asks when there is time for a chat in the shop. */
export const ASKS = {
  sp_mad: ["mormor", "Hvad skal vi have til aftensmad?", "[cheerful]"],
  sp_farve: ["mormor", "Hvad er din yndlingsfarve?", "[curious]"],
  sp_dag: ["mormor", "Nå, skat! Hvad har du lavet i dag?", "[interested, warm]"],
  sp_vits: ["mormor", "Vil du høre en vittighed?", "[mischievous]"],
  sp_ven: ["mormor", "Hvem er din bedste ven?", "[tender, curious]"],
  sp_tal: ["mormor", "Kan du tælle til hundrede?", "[curious]"],
  sp_dans: ["mormor", "Skal vi danse?", "[playful]"],
  sp_hem: ["mormor", "Skal jeg fortælle dig en hemmelighed?", "[whispers, secretive]"],
  sp_stor: ["mormor", "Hvad vil du være, når du bliver stor?", "[tender, curious]"],
  sp_tand: ["mormor", "Har du en tand, der rokker?", "[curious, amused]"],
  sp_nat: ["mormor", "Hvad drømte du om i nat?", "[curious, soft]"],
  sp_kram: ["mormor", "Har du fået dit kram i dag?", "[loving]"],
};

const ABC = ["a", "b", "c"];
/** The three answers to a line, ready for use; undefined if there is nothing to answer. */
export function answersTo(id) {
  return ANSWERS[id]?.map(([icon, mood, , , , , o = {}], i) => ({ icon, mood, ...o, say: `${id}_${ABC[i]}`, reply: `${id}_r${ABC[i]}` }));
}
/** All that is spoken in these conversations, for src/content/lines.js. */
export const SPOKEN = { ...ASKS };
for (const [id, three] of Object.entries(ANSWERS))
  three.forEach(([, , say, how, reply, tone, o = {}], i) => {
    SPOKEN[`${id}_${ABC[i]}`] = ["hero", say, how];
    SPOKEN[`${id}_r${ABC[i]}`] = [o.by ?? "mormor", reply, tone];
  });
