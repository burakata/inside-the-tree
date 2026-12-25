# Decisions log

Add a row whenever something is decided. Newest at the bottom.
Status: **Decided** (Burak confirmed), **Proposed** (suggestion, not yet
confirmed) or **Superseded** (replaced; the row says by what).

The scope document (`docs/prd.md`) is the single source of scope. Where a row
and the scope document disagree, the scope document wins.

| Date | Decision | Why | Status |
|---|---|---|---|
| 2026-12-23 | Make The Big Tree first: a star climbs back up a giant Christmas tree. Chosen from three ideas | Burak's choice | Decided |
| 2026-12-23 | Keep Snow Tracks for later as a separate game, [written down here](ideas/snow-tracks.md) | Burak liked it too | Decided |
| 2026-12-23 | Design first, no code before Burak approves it | Burak's request | Decided |
| 2026-12-23 | The tree is a stack of round floors to walk on freely, not a spiral path or a flat picture | Keeps the wandering of Alba and keeps jumping out of the way, so the game stays calm | Superseded by "The game happens inside the tree" |
| 2026-12-23 | First version: one floor, three residents and the whole ending, about 15 minutes. Upper floors are visible but asleep | A complete small game for this Christmas. Floors can be added between the start and the ending | Superseded by "Five neighbourhoods, built one part at a time" |
| 2026-12-23 | Nobody can lose or fall, and there are no exact jumps | Calm is the hardest thing to keep in a game about climbing | Decided |
| 2026-12-23 | The second player flies a robin on the same keyboard. Alone, the robin follows and gives the only hints | Two people can play without splitting the screen, and neither can hold the other back | Decided |
| 2026-12-23 | Told with pictures and sound. English and Turkish for the few words on the title, pause and ending screens | No reading needed to play | Decided |
| 2026-12-23 | Browser game with Three.js, everything made in code, nothing sent anywhere | Worked for Number Line, whose fir, snow and wood code can be reused | Decided |
| 2026-12-23 | The game happens inside the tree, with the view behind the star, as in the 3D trial | Burak played it: "Vay dedim", walking is pleasant, it is clear where you are | Decided |
| 2026-12-23 | Fast garland slides are part of the game | Burak: "keyifli, iyi fikir" | Decided |
| 2026-12-23 | Five neighbourhoods, built one part at a time. Each part is a whole game with an ending. Only Part 1 is fully described; later parts are written out and approved one by one | Burak wants a long, detailed world. This way it can grow without ever being half finished, and each part learns from the one before | Decided |
| 2026-12-23 | A network of broad boughs instead of open ground | Keeps what worked in the trial: a free view and no getting lost | Decided |
| 2026-12-23 | The star's five points show progress, one for each neighbourhood. No counters on screen | The picture stays clean and nobody has to read | Decided |
| 2026-12-23 | Twenty-four numbered doors like an Advent calendar, each with its own tiny scene, never needed to finish | A reason to look into every corner that is Christmas itself and not a list to clear | Decided |
| 2026-12-23 | The cat knocks the star down because it wants to play, and is given a toy in the end | A big, exciting presence without an enemy | Decided |
| 2026-12-23 | The tree is seen from outside only in the ending | Saves the largest picture for last | Decided |
| 2026-12-23 | The phone comes last in Part 1 and is measured before it is promised | The new look is much heavier to draw than the first design | Decided |
| 2026-12-23 | The name becomes Inside the Tree (Ağacın İçi) | It says what is special about the game | Decided |
| 2026-12-24 | The design is approved: every row above that was proposed is now decided. The story and the world may grow over time | Burak: "evet onaylıyorum" | Decided |
| 2026-12-24 | The rules copied from other projects are cut down to what this game needs. The originals are in [docs/archive/old-rules](archive/old-rules/README.md) | Burak: rules that hold the work back or are not needed can go. There is no server, sign-in or AI here | Decided |
| 2026-12-24 | KISS, DRY, YAGNI, single responsibility and composition are kept as principles in docs/engineering.md, written for this game and not as a general list | Three were there already. A rule with its reason and an example is followed better than a slogan | Decided |
| 2026-12-24 | The lead writes the drawing code itself; the implementer writes the rules of the game | How something looks can only be judged by whoever is looking at it while changing it | Decided |
| 2026-12-24 | The game is checked by playing it: a verify skill, acceptance tests written before the code, and hard rules turned into automatic checks | Two articles Burak shared, and the trial: its worst faults only showed when it was played | Decided |
| 2026-12-24 | The [plan for Part 1](superpowers/plans/2026-12-24-part-1-cookie-bough.md) is approved: eight steps, one pull request each, with the packages it names | Burak: "Onaylıyorum, başla" | Decided |
| 2026-12-24 | The code lives in a private GitHub repository, `inside-the-tree` | It can be opened later; the other way round cannot be undone | Superseded by "The repository is public" |
| 2026-12-24 | What changed in the working rules is written down for the next project in [rule-changes.md](rule-changes.md). A shared team memory, perhaps in Obsidian, is for later | Burak's request | Decided |
| 2026-12-24 | The repository is public, with the same rules on `main` as Number Line: no deleting, no rewriting, every change through a pull request, and the check must pass | GitHub enforces such rules for a private repository only on a paid plan. Nothing private was found in the history | Decided |
| 2026-12-24 | On foot an edge holds the star. Only a jump leaves a bough, and only where something is below to land on | Nobody falls by accident, and there are still short cuts down | Proposed |
| 2026-12-24 | Whoever walks towards the view for about a second is on the way back: the view swings round behind the star, and the held key keeps its meaning until it is let go | R9: the view looks after itself. Without this the way home is walked blind | Proposed |
| 2026-12-24 | The ledge and the stair are made of biscuits and icing | The neighbourhood is called Cookie Bough, and everything is made of something | Proposed |
| 2026-12-24 | The layout of a place is written by the lead, with the rules and tests written by the implementer | Where a bough bends is decided by looking at it | Proposed |
| 2026-12-24 | Light from bulbs and windows is worked out once while loading and stored in the shapes | Hundreds of lamps cost nothing while playing. This is what makes 45 frames a second possible | Proposed |
| 2026-12-24 | When the computer cannot keep up, the picture gets a little less sharp first, and loses needles after that. It begins with little of both and gets more when there is room | Losing a little sharpness is seen less than losing needles, and a picture that jerks is seen more than either | Superseded by "Sharpness goes first, all the way" |
| 2026-12-24 | Cookie Bough says what it is from the first step: a gingerbread gate, biscuits pressed into the snow, iced cookies beside the way. In passing, the view turns a little towards the bakery by itself | Burak looked for Cookie Bough and could not find it | Decided |
| 2026-12-24 | Nobody walks through what stands on the way: the star slides round canes, cookies, houses and the gate, and they stay whole beside it. Only what hides the star is seen through | Burak: things turned see-through and vanished when the star walked onto them | Decided |
| 2026-12-24 | A map that opens large with a small button or the M key, and closes the same way. No words on it. It comes as its own step right after the gingerbread child, because only then is there a place to go to | Burak's idea. Always on screen it would cover the world and draw the eye away from it | Decided |
| 2026-12-24 | Going inside the houses and the trunk, elves and more kinds of baubles are for later, in the [future feature register](prd.md) | Burak: these are later stages, carry on as it is for now | Decided |
| 2026-12-24 | When the wish comes true the view leaves the star for about 13 seconds: it runs with the child to the bakery, then goes back to show the lights. E, Enter or Space ends it at once | R12: the bakery is on the other side of the trunk, so nobody would see it from where the child stands. Nobody has to wait. The keys to walk do not end it, or a player who keeps walking would miss it by accident | Proposed |
| 2026-12-24 | The bakery's oven is cold until the wish. The boughs near the way light up with the wish, the rest of the tree only in the ending | R12 and R27. The main way is lit by then, so there has to be something left for the wish to light | Proposed |
| 2026-12-24 | The star gives its things from 5.5 metres, and a jump shakes the snow off from 3.2 | Played with real keys, less was too little: from the middle of the way and from the end of the twig nothing happened | Proposed |
| 2026-12-24 | Residents make room for the star. Nobody has to walk round them | They stand where people stand, at doors and on the way | Proposed |
| 2026-12-24 | Gingerbread people have a line of icing all the way round and a scarf in their own colour | Without it they could not be seen in front of biscuit | Proposed |
| 2026-12-24 | The map is the tree seen from the side, with the trunk in the middle. On a phone it is turned, so that the way runs from the bottom to the top | From straight above, the ledge and the stair lie on top of each other round the trunk. From the side you see that the way climbs | Proposed |
| 2026-12-24 | One place glows on the map, with a picture bubble of what is there: the missing button that is nearest in a straight line, then the child, then the end of the main way | One place is easier to follow than three, and the map counts nothing (R13) | Proposed |
| 2026-12-24 | While the map is open everything waits, also a jump in mid-air and the wish while it comes true. The music plays on more quietly | Opening the map can never cost anything, so nobody has to choose the moment. Sudden silence would feel like something had stopped working | Proposed |
| 2026-12-24 | The map lies on a biscuit with icing | It stands out from the dark game behind it, and everything is made of something | Proposed |
| 2026-12-24 | With one player the robin shows the next place at once when something is finished, a button found or the wish come true, and comes back. After the wish it waits until the view is back with the star. The hint after 20 seconds without progress stays | Burak stood beside the child with two of the three buttons and did not know what to do next. Asked whether the robin should show the next place at once: "Hemen göstersin" | Decided |
| 2026-12-24 | The robin leads along the way, not in a straight line, and sparks run ahead of it | The hollow is reached from below the ledge. A straight line goes through the trunk | Proposed |
| 2026-12-24 | Where a key helps, the hint shows it over the star: E among W, A, S and D. It stays until the key has been pressed or the star walks away | Nobody has to read. The key is found by where it is on the keyboard. Burak had to be told in words that E gives the buttons back | Proposed |
| 2026-12-24 | After the wish the robin leads up to the clearing. Once the star has been there it leads nowhere | There are no more wishes in Cookie Bough yet | Proposed |
| 2026-12-24 | Alone, the robin sits on the star's hat when the star stands still | It is always in view, never in the way, and does not flutter without end while somebody rests | Proposed |
| 2026-12-24 | With two players nothing but its own keys moves the robin. When it is sent to nothing in particular, it chirps and shows the way in sparks | It belongs to the second player. The two of them get their hints by asking for them | Proposed |
| 2026-12-24 | With two players only the star can end the scene after the wish, with E or Space | Enter is the robin's key there, and is pressed all the time | Proposed |
| 2026-12-24 | The star's light melts the snow too, from 5 metres. A jump and the robin still shake it off | Burak pressed E at the snow and nothing happened. E is the one button for everything but moving (R8), and it already worked at the pine cone and beside the child | Proposed |
| 2026-12-24 | With two players the robin has work of its own: it lights what hangs high above the way, and one of the three buttons can only be fetched by it (R36, R26) | Burak played with two players and did not see what flying the bird was for | Decided |
| 2026-12-24 | Game controllers come right after that, before the side ways. Until now they were in the future feature register | Two people sit more easily with a controller than at one keyboard, and Steam would need them | Decided |
| 2026-12-24 | Steam is a possibility for much later. Nothing is built for it alone, but where two ways are equally good, the one that also suits Steam is taken | So that not everything has to be made again if that day comes | Decided |
| 2026-12-25 | Edges are smoothed once in the finished picture (FXAA). Until now every point of the picture was drawn twice for that | It looks alike and saves a quarter of the time of every picture. Part of that pays for a sharper picture: 0.7 of the full size instead of 0.6 | Proposed |
| 2026-12-25 | Sharpness goes first, all the way: the picture begins at 0.7 of the full size with all its needles, goes down to 0.5 when the computer cannot keep up, and only then loses needles. They are also the first to come back | Measured: from 0.7 to 0.5 saves a sixth of the time or more, half of the needles a twentieth | Proposed |
| 2026-12-25 | It draws less as soon as frames take a tenth longer than the screen needs for one: under 55 a second on most screens, where it was 49. A screen that only shows 50 is not taken for a slow computer | At 50 frames one busy moment is enough to fall under 45 | Proposed |
| 2026-12-25 | `npm run speed` keeps the screen on, and is only believed when nothing else runs | The single frames of 0.4 to 0.9 seconds were not the game's. One came in the second in which Windows switched the screen off. The others came while other programs kept the whole processor busy, and one more was made that way on purpose. In more than 30 walks on a calm computer there was none | Proposed |
| 2026-12-25 | Twigs far away are drawn together in a few large pieces, near ones group by group | The same picture with far fewer orders to the graphics chip | Proposed |
| 2026-12-25 | What the robin lights is touched by flying into it. No key is needed | It is the first thing anybody tries, and the one key stays for fetching and for asking the way | Proposed |
| 2026-12-25 | The high lights are strings of five across the way, like lights over a street, with a glass star in the middle of each. The large baubles beside the way are among them | They are in the picture all along the way, and flying along one plays a run | Proposed |
| 2026-12-25 | The nearest dark one brightens, and a light runs along every string at the start and after 14 seconds without a touch | They have to ask for it without words. It is not a hint about the wish | Proposed |
| 2026-12-25 | With one player the strings are not there, and the large baubles stay as they were | Lights that nobody can wake would only look broken | Proposed |
| 2026-12-25 | In the bubble a small robin stands in the empty ring of the button that only it can fetch | The two of them see who has to go | Proposed |
