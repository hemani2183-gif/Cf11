export interface ExtraStudioGameSeed {
  id: string;
  title: string;
  steamAppId: string;
  year: string;
  releaseDateFallback: string;
  category: string;
  tags: string[];
  reviewFallback: string;
  summary: string;
  price: string;
  rawHeaderUrl: string;
}

export const EXTRA_GAMES_BY_STUDIO: Record<string, ExtraStudioGameSeed[]> = {
  "rockstar": [
    {
      "id": "grand-theft-auto-iii",
      "title": "Grand Theft Auto III",
      "steamAppId": "12100",
      "year": "2008",
      "releaseDateFallback": "4 Jan, 2008",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Welcome to Liberty City. Where it all began. With stellar voice acting, a darkly comic storyline, a stunning soundtrack and revolutionary open-world gameplay, G.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/12100/header.jpg?t=1634144440"
    },
    {
      "id": "grand-theft-auto-vice-city",
      "title": "Grand Theft Auto: Vice City",
      "steamAppId": "12110",
      "year": "2008",
      "releaseDateFallback": "4 Jan, 2008",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Welcome to Vice City. Welcome to the 1980s. From the decade of big hair, excess and pastel suits comes a story of one man's rise to the top of the criminal pile.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/12110/header.jpg?t=1634144465"
    },
    {
      "id": "grand-theft-auto-san-andreas",
      "title": "Grand Theft Auto: San Andreas",
      "steamAppId": "12120",
      "year": "2008",
      "releaseDateFallback": "4 Jan, 2008",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Five years ago Carl Johnson escaped from the pressures of life in Los Santos, San Andreas... a city tearing itself apart with gang trouble, drugs and corruption.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/12120/header.jpg?t=1634144450"
    }
  ],
  "ea": [
    {
      "id": "the-sims-4",
      "title": "The Sims 4",
      "steamAppId": "1222670",
      "year": "2020",
      "releaseDateFallback": "18 Jun, 2020",
      "category": "Simulation",
      "tags": [
        "Adventure",
        "Casual",
        "Simulation",
        "Free To Play"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Play with life and discover the possibilities. Unleash your imagination and create a world of Sims that’s wholly unique. Explore and customize every detail from.",
      "price": "Free",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1222670/header.jpg?t=1796320862"
    },
    {
      "id": "need-for-speed-most-wanted",
      "title": "Need for Speed Most Wanted",
      "steamAppId": "1262560",
      "year": "2020",
      "releaseDateFallback": "18 Jun, 2020",
      "category": "Racing",
      "tags": [
        "Action",
        "Adventure",
        "Racing",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The open-world action in Need for Speed Most Wanted gives you the freedom to drive your way. Hit jumps and shortcuts, switch cars, lie low or head for terrain t.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1262560/header.jpg?t=1777484382"
    },
    {
      "id": "need-for-speed-rivals",
      "title": "Need for Speed Rivals",
      "steamAppId": "1262600",
      "year": "2020",
      "releaseDateFallback": "4 Jun, 2020",
      "category": "Racing",
      "tags": [
        "Action",
        "Adventure",
        "Racing",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Erase the line between single player and multiplayer in this street-racing rivalry between Cops and Racers. Seamlessly join a world where your friends are alrea.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1262600/header.jpg?t=1777394510"
    },
    {
      "id": "dead-space-3",
      "title": "Dead Space 3",
      "steamAppId": "1238060",
      "year": "2020",
      "releaseDateFallback": "18 Jun, 2020",
      "category": "Survival Horror",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Journey across space to the icy planet of Tau Volantis with Isaac Clarke and Sgt. John Carver to discover and destroy the source of the Necromorph outbreak.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1238060/header.jpg?t=1794430344"
    },
    {
      "id": "dead-space-2008",
      "title": "Dead Space (2008)",
      "steamAppId": "17470",
      "year": "2009",
      "releaseDateFallback": "9 Jan, 2009",
      "category": "Survival Horror",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "You are Isaac Clarke, an engineer on the spacecraft USG Ishimura. You're not a warrior. You're not a soldier. You are, however, the last line of defense for the.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/17470/header.jpg?t=1777495169"
    },
    {
      "id": "mass-effect-andromeda-deluxe-edition",
      "title": "Mass Effect: Andromeda Deluxe Edition",
      "steamAppId": "1238000",
      "year": "2020",
      "releaseDateFallback": "11 Jun, 2020",
      "category": "RPG",
      "tags": [
        "Action",
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Return to the Mass Effect universe &amp; lead the first humans in Andromeda on a desperate search for our new home.",
      "price": "₹2,199",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1238000/8c7ff2de01854469c5202e522d8f8c00ab6ad052/header.jpg?t=1779987589"
    },
    {
      "id": "mirror-s-edge",
      "title": "Mirror's Edge",
      "steamAppId": "17410",
      "year": "2009",
      "releaseDateFallback": "14 Jan, 2009",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "In a city where information is heavily monitored, couriers called Runners transport sensitive data. In this seemingly utopian paradise, a crime has been committ.",
      "price": "₹1,199",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/17410/header.jpg?t=1777394972"
    },
    {
      "id": "need-for-speed-hot-pursuit",
      "title": "Need For Speed: Hot Pursuit",
      "steamAppId": "47870",
      "year": "2010",
      "releaseDateFallback": "14 Dec, 2010",
      "category": "Racing",
      "tags": [
        "Racing",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Need for Speed Hot Pursuit launches you into a new open-world landscape behind the wheel of the world's fastest and most beautiful cars. From Criterion, the awa.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/47870/header.jpg?t=1743805492"
    },
    {
      "id": "star-wars-squadrons",
      "title": "STAR WARS: Squadrons",
      "steamAppId": "1222730",
      "year": "2020",
      "releaseDateFallback": "1 Oct, 2020",
      "category": "Simulation",
      "tags": [
        "Action",
        "Simulation",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Master the art of starfighter combat in the authentic piloting experience STAR WARS™: Squadrons. Feel the adrenaline of first-person multiplayer space dogfights.",
      "price": "₹2,499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1222730/header.jpg?t=1781890166"
    },
    {
      "id": "star-wars-battlefront",
      "title": "STAR WARS Battlefront",
      "steamAppId": "1237980",
      "year": "2020",
      "releaseDateFallback": "11 Jun, 2020",
      "category": "Strategy",
      "tags": [
        "Action",
        "Adventure",
        "Strategy",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The STAR WARS™ Battlefront™ Ultimate Edition includes the STAR WARS™ Battlefront™ Deluxe Edition as well as the STAR WARS™ Battlefront™ Season Pass.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1237980/header.jpg?t=1777393769"
    },
    {
      "id": "fifa-22",
      "title": "FIFA 22",
      "steamAppId": "1506830",
      "year": "2021",
      "releaseDateFallback": "1 Oct, 2021",
      "category": "Sports",
      "tags": [
        "Simulation",
        "Sports",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Powered by Football™, EA SPORTS™ FIFA 22 brings the game even closer to the real thing with fundamental gameplay advances and a new season of innovation across.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1506830/header.jpg?t=1712678728"
    },
    {
      "id": "ea-sports-fc-24",
      "title": "EA SPORTS FC 24",
      "steamAppId": "2195250",
      "year": "2023",
      "releaseDateFallback": "28 Sep, 2023",
      "category": "Sports",
      "tags": [
        "Simulation",
        "Sports",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "EA SPORTS FC™ 24 welcomes you to The World’s Game: the most true-to-football experience ever with HyperMotionV, PlayStyles optimised by Opta, and an enhanced Fr.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2195250/header.jpg?t=1752167366"
    },
    {
      "id": "f1-25",
      "title": "F1 25",
      "steamAppId": "3059520",
      "year": "2025",
      "releaseDateFallback": "30 May, 2025",
      "category": "Racing",
      "tags": [
        "Racing",
        "Sports",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Rewrite The Grid with the ultimate evolution in racing: EA SPORTS™ F1® 25: 2026 Season Edition. Get F1® 25 and the 2026 Season Pack in one bundle for the most c.",
      "price": "₹2,499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3059520/76dc8ac45f1bd6dec26e04434ca1c8814e7bb330/header.jpg?t=1786646076"
    },
    {
      "id": "ea-sports-madden-nfl-25",
      "title": "EA SPORTS Madden NFL 25",
      "steamAppId": "2582560",
      "year": "2024",
      "releaseDateFallback": "15 Aug, 2024",
      "category": "Sports",
      "tags": [
        "Simulation",
        "Sports",
        "Strategy",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Hit like you mean it with FieldSENSE™ powered by BOOM Tech. Experience how the new physics-informed dynamic tackling system unlocks realistic collisions &amp; n.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2582560/header.jpg?t=1779987586"
    }
  ],
  "ubisoft": [
    {
      "id": "the-crew-2",
      "title": "The Crew 2",
      "steamAppId": "646910",
      "year": "2018",
      "releaseDateFallback": "28 Jun, 2018",
      "category": "Racing",
      "tags": [
        "Action",
        "Massively Multiplayer",
        "Racing",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Take on the American motorsports scene as you explore and dominate the land, air, and sea across the entire USA. New: play The Crew 2 offline or online with the.",
      "price": "₹2,099",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/646910/header.jpg?t=1787130932"
    },
    {
      "id": "south-park-the-fractured-but-whole",
      "title": "South Park: The Fractured But Whole",
      "steamAppId": "488790",
      "year": "2017",
      "releaseDateFallback": "16 Oct, 2017",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "From the creators of South Park, Trey Parker and Matt Stone, comes South Park: The Fractured But Whole, a sequel to 2014's award-winning South Park: The Stick o.",
      "price": "₹2,099",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/488790/header.jpg?t=1777994114"
    },
    {
      "id": "south-park-the-stick-of-truth",
      "title": "South Park: The Stick of Truth",
      "steamAppId": "213670",
      "year": "2014",
      "releaseDateFallback": "5 Mar, 2014",
      "category": "RPG",
      "tags": [
        "Action",
        "Adventure",
        "RPG",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "From the perilous battlefields of the fourth-grade playground, a young hero will rise, destined to be South Park’s savior. From the creators of South Park, Trey.",
      "price": "₹1,499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/213670/header.jpg?t=1777994062"
    },
    {
      "id": "steep",
      "title": "Steep",
      "steamAppId": "460920",
      "year": "2016",
      "releaseDateFallback": "2 Dec, 2016",
      "category": "Sports",
      "tags": [
        "Action",
        "Sports",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Ride a massive open world across the Alps, where the powder is always fresh and the run never ends. Defy and master the mountain alone or with friends on skis,.",
      "price": "₹1,499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/460920/0e27cc9c517c046f3ce08e34253eca5d402b3177/header.jpg?t=1777994343"
    },
    {
      "id": "assassin-s-creed-director-s-cut-edition",
      "title": "Assassin's Creed: Director's Cut Edition",
      "steamAppId": "15100",
      "year": "2008",
      "releaseDateFallback": "9 Apr, 2008",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Assassin's Creed™ is the next-gen game developed by Ubisoft Montreal that redefines the action genre. While other games claim to be next-gen with impressive gra.",
      "price": "₹124",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/15100/9b3395c1e8d808897d7adf8f400a9efd5b63eecd/header.jpg?t=1789591653"
    },
    {
      "id": "assassin-s-creed-2",
      "title": "Assassin's Creed 2",
      "steamAppId": "33230",
      "year": "2010",
      "releaseDateFallback": "4 Mar, 2010",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "An epic story of family, vengeance and conspiracy set in the pristine, yet brutal, backdrop of a Renaissance Italy. New low price!.",
      "price": "₹124",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/33230/header.jpg?t=1794343819"
    },
    {
      "id": "assassin-s-creed-iii",
      "title": "Assassin’s Creed III",
      "steamAppId": "208480",
      "year": "2012",
      "releaseDateFallback": "20 Nov, 2012",
      "category": "Adventure",
      "tags": [
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The American Colonies, 1775. As a Native American assassin fights to protect his land and people, he will ignite the flames of a young nation’s revolution.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/208480/header.jpg?t=1747654274"
    },
    {
      "id": "anno-2070",
      "title": "Anno 2070",
      "steamAppId": "48240",
      "year": "2011",
      "releaseDateFallback": "17 Nov, 2011",
      "category": "Strategy",
      "tags": [
        "Strategy",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Build your society of the future, colonize islands, and create sprawling megacities with multitudes of buildings, vehicles, and resources to manage.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/48240/header.jpg?t=1692033142"
    },
    {
      "id": "anno-2205",
      "title": "Anno 2205",
      "steamAppId": "375910",
      "year": "2015",
      "releaseDateFallback": "2 Nov, 2015",
      "category": "Strategy",
      "tags": [
        "Simulation",
        "Strategy",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "In Anno 2205™, you join humankind‘s next step into the future with the promise to build a better tomorrow. You conquer Earth, establishing rich, bustling cities.",
      "price": "₹1,999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/375910/header.jpg?t=1692034365"
    },
    {
      "id": "far-cry-2",
      "title": "Far Cry 2",
      "steamAppId": "19900",
      "year": "2008",
      "releaseDateFallback": "22 Oct, 2008",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "You are a gun for hire, trapped in a war-torn African state, stricken with malaria and forced to make deals with corrupt warlords on both sides of the conflict.",
      "price": "₹499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/19900/header.jpg?t=1793371798"
    },
    {
      "id": "far-cry-3-blood-dragon",
      "title": "Far Cry 3 - Blood Dragon",
      "steamAppId": "233270",
      "year": "2013",
      "releaseDateFallback": "1 May, 2013",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Far Cry® 3: Blood Dragon is THE Kick-Ass Cyber Shooter.Welcome to an 80’s vision of the future. The year is 2007 and you are Sargent Rex Colt, a Mark IV Cyber C.",
      "price": "₹749",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/233270/header.jpg?t=1793371876"
    },
    {
      "id": "the-rogue-prince-of-persia",
      "title": "The Rogue Prince of Persia",
      "steamAppId": "2717880",
      "year": "2025",
      "releaseDateFallback": "20 Aug, 2025",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "In this challenging, fast-paced roguelite, every death is a unique chance to rewrite fate, save Persia or die trying. Master fluid, acrobatic combat and parkour.",
      "price": "₹799",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2717880/60249410daa51cc5e6cac5b32cafb369c44937e5/header.jpg?t=1770066280"
    },
    {
      "id": "tom-clancy-s-splinter-cell-chaos-theory",
      "title": "Tom Clancy's Splinter Cell Chaos Theory",
      "steamAppId": "13570",
      "year": "2009",
      "releaseDateFallback": "27 Aug, 2009",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Experience one of the most critically acclaimed stealth-action games of all time. Uncover a conspiracy that hits close to home and stop World War III.",
      "price": "₹499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/13570/header.jpg?t=1764776065"
    }
  ],
  "cdpr": [
    {
      "id": "sniper-elite-5",
      "title": "Sniper Elite 5",
      "steamAppId": "1029690",
      "year": "2022",
      "releaseDateFallback": "25 May, 2022",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The award-winning series returns as Karl Fairburne fights to uncover Project Kraken in 1944 France. The genre-defining authentic sniping, with enhanced kill cam.",
      "price": "₹1,099",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1029690/header.jpg?t=1770633150"
    },
    {
      "id": "frostpunk",
      "title": "Frostpunk",
      "steamAppId": "323190",
      "year": "2018",
      "releaseDateFallback": "24 Apr, 2018",
      "category": "Strategy",
      "tags": [
        "Simulation",
        "Strategy",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Frostpunk is the first society survival game. As the ruler of the last city on Earth, it is your duty to manage both its citizens and infrastructure. What decis.",
      "price": "₹1,300",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/323190/abcd2bf3c275092d637d7dd98e0061dbdd2fd2da/header.jpg?t=1796730944"
    },
    {
      "id": "this-war-of-mine",
      "title": "This War of Mine",
      "steamAppId": "282070",
      "year": "2014",
      "releaseDateFallback": "14 Nov, 2014",
      "category": "Simulation",
      "tags": [
        "Adventure",
        "Indie",
        "Simulation",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "In This War Of Mine you do not play as an elite soldier, rather a group of civilians trying to survive in a besieged city; struggling with lack of food, medicin.",
      "price": "₹880",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/282070/26fb8c9bb7b9e3a17469d8026ee3fa510ee7f8f5/header.jpg?t=1796731052"
    },
    {
      "id": "remnant-ii",
      "title": "REMNANT II",
      "steamAppId": "1282100",
      "year": "2023",
      "releaseDateFallback": "25 Jul, 2023",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "Adventure",
        "RPG",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "REMNANT II® pits survivors of humanity against new deadly creatures and god-like bosses across terrifying worlds. Play solo or co-op with two other friends to e.",
      "price": "₹290",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1282100/header.jpg?t=1764659459"
    },
    {
      "id": "remnant-from-the-ashes",
      "title": "Remnant: From the Ashes",
      "steamAppId": "617290",
      "year": "2019",
      "releaseDateFallback": "19 Aug, 2019",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "Adventure",
        "RPG",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The world has been thrown into chaos by an ancient evil from another dimension. As one of the last remnants of humanity, you must set out alone or alongside up.",
      "price": "₹288",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/617290/header.jpg?t=1764657526"
    },
    {
      "id": "alan-wake-s-american-nightmare",
      "title": "Alan Wake's American Nightmare",
      "steamAppId": "202750",
      "year": "2012",
      "releaseDateFallback": "22 May, 2012",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "A thrilling new storyline, hordes of creepy enemies, serious firepower and beautiful Arizona locations, combined with a fun and challenging new game mode!.",
      "price": "₹67",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/202750/c776879ae6a5754294b1fe9e18564ac3545e856b/header.jpg?t=1769717428"
    },
    {
      "id": "hitman-world-of-assassination",
      "title": "HITMAN World of Assassination",
      "steamAppId": "1659040",
      "year": "2022",
      "releaseDateFallback": "20 Jan, 2022",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Enter the world of the ultimate assassin. HITMAN World of Assassination delivers the definitive stealth action experience, putting you in the shoes of Agent 47,.",
      "price": "₹70",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1659040/a5296d01885f78286a5dea976a039f4b3bc45cf9/header_alt_assets_17.jpg?t=1796219082"
    },
    {
      "id": "hitman-2",
      "title": "HITMAN 2",
      "steamAppId": "863550",
      "year": "2018",
      "releaseDateFallback": "13 Nov, 2018",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Travel the globe and track your targets across exotic sandbox locations in HITMAN™ 2. From sun-drenched streets to dark and dangerous rainforests, nowhere is sa.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/863550/header.jpg?t=1674755762"
    },
    {
      "id": "hitman",
      "title": "HITMAN",
      "steamAppId": "236870",
      "year": "2016",
      "releaseDateFallback": "11 Mar, 2016",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "There is a world beyond ours. Beyond nations, justice, ethics. It never sleeps. It exists everywhere. And once you enter....there is no going back. Welcome to t.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/236870/header.jpg?t=1768906497"
    },
    {
      "id": "hitman-absolution",
      "title": "Hitman: Absolution",
      "steamAppId": "203140",
      "year": "2012",
      "releaseDateFallback": "19 Nov, 2012",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The original assassin is back! Betrayed by the Agency and hunted by the police, Agent 47 finds himself pursuing redemption in a corrupt and twisted world.",
      "price": "₹565",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/203140/header.jpg?t=1734461136"
    }
  ],
  "valve": [
    {
      "id": "half-life-2-deathmatch",
      "title": "Half-Life 2: Deathmatch",
      "steamAppId": "320",
      "year": "2004",
      "releaseDateFallback": "1 Nov, 2004",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Fast multiplayer action set in the Half-Life 2 universe! HL2's physics adds a new dimension to deathmatch play. Play straight deathmatch or try Combine vs. Resi.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/320/header.jpg?t=1749481506"
    },
    {
      "id": "half-life-2-lost-coast",
      "title": "Half-Life 2: Lost Coast",
      "steamAppId": "340",
      "year": "2005",
      "releaseDateFallback": "27 Oct, 2005",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Originally planned as a section of the Highway 17 chapter of Half-Life 2, Lost Coast is a playable technology showcase that introduces High Dynamic Range lighti.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/340/header.jpg?t=1745368547"
    },
    {
      "id": "half-life-2-episode-one",
      "title": "Half-Life 2: Episode One",
      "steamAppId": "380",
      "year": "2006",
      "releaseDateFallback": "1 Jun, 2006",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Half-Life 2 has sold over 4 million copies worldwide, and earned over 35 Game of the Year Awards. Episode One is the first in a series of games that reveal the.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/380/header.jpg?t=1745368553"
    },
    {
      "id": "half-life-2-episode-two",
      "title": "Half-Life 2: Episode Two",
      "steamAppId": "420",
      "year": "2007",
      "releaseDateFallback": "10 Oct, 2007",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Half-Life® 2: Episode Two is the second in a trilogy of new games created by Valve that extends the award-winning and best-selling Half-Life® adventure. As Dr.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/420/header.jpg?t=1745368556"
    },
    {
      "id": "ricochet",
      "title": "Ricochet",
      "steamAppId": "60",
      "year": "2000",
      "releaseDateFallback": "1 Nov, 2000",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "A futuristic action game that challenges your agility as well as your aim, Ricochet features one-on-one and team matches played in a variety of futuristic battl.",
      "price": "₹279",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/60/header.jpg?t=1745368568"
    },
    {
      "id": "deathmatch-classic",
      "title": "Deathmatch Classic",
      "steamAppId": "40",
      "year": "2001",
      "releaseDateFallback": "1 Jun, 2001",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Enjoy fast-paced multiplayer gaming with Deathmatch Classic (a.k.a. DMC). Valve's tribute to the work of id software, DMC invites players to grab their rocket l.",
      "price": "₹279",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/40/header.jpg?t=1745368570"
    },
    {
      "id": "counter-strike-condition-zero",
      "title": "Counter-Strike: Condition Zero",
      "steamAppId": "80",
      "year": "2004",
      "releaseDateFallback": "1 Mar, 2004",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "With its extensive Tour of Duty campaign, a near-limitless number of skirmish modes, updates and new content for Counter-Strike's award-winning multiplayer game.",
      "price": "₹509",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/80/header.jpg?t=1745368574"
    },
    {
      "id": "half-life-source",
      "title": "Half-Life: Source",
      "steamAppId": "280",
      "year": "2004",
      "releaseDateFallback": "1 Jun, 2004",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Winner of over 50 Game of the Year awards, Half-Life set new standards for action games when it was released in 1998. Half-Life: Source is a digitally remastere.",
      "price": "₹509",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/280/header.jpg?t=1721932678"
    },
    {
      "id": "half-life-deathmatch-source",
      "title": "Half-Life Deathmatch: Source",
      "steamAppId": "360",
      "year": "2006",
      "releaseDateFallback": "1 May, 2006",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Half-Life Deathmatch: Source is a recreation of the first multiplayer game set in the Half-Life universe. Features all the classic weapons and most-played maps,.",
      "price": "₹509",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/360/header.jpg?t=1745368549"
    }
  ],
  "playstation": [
    {
      "id": "the-last-of-us-part-ii-remastered",
      "title": "The Last of Us Part II Remastered",
      "steamAppId": "2531310",
      "year": "2025",
      "releaseDateFallback": "3 Apr, 2025",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Experience the winner of over 300 Game of the Year awards, now on PC. Discover Ellie and Abby’s story with graphical enhancements, gameplay modes like the rogue.",
      "price": "₹3,299",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2531310/header.jpg?t=1750959180"
    }
  ],
  "bethesda": [
    {
      "id": "the-elder-scrolls-v-skyrim",
      "title": "The Elder Scrolls V: Skyrim",
      "steamAppId": "72850",
      "year": "2011",
      "releaseDateFallback": "10 Nov, 2011",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "EPIC FANTASY REBORN The next chapter in the highly anticipated Elder Scrolls saga arrives from the makers of the 2006 and 2008 Games of the Year, Bethesda Game.",
      "price": "₹565",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/72850/header.jpg?t=1788199504"
    },
    {
      "id": "fallout-3",
      "title": "Fallout 3",
      "steamAppId": "22300",
      "year": "2008",
      "releaseDateFallback": "28 Oct, 2008",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Vault-Tec engineers have worked around the clock on an interactive reproduction of Wasteland life for you to enjoy from the comfort of your own vault. Included.",
      "price": "₹449",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/22300/header.jpg?t=1732208474"
    },
    {
      "id": "fallout-a-post-nuclear-role-playing-game",
      "title": "Fallout: A Post Nuclear Role Playing Game",
      "steamAppId": "38400",
      "year": "2015",
      "releaseDateFallback": "1 Nov, 2015",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "You've just unearthed the classic post-apocalyptic role-playing game that revitalized the entire CRPG genre. The Fallout® SPECIAL system allows drastically diff.",
      "price": "₹369",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/38400/header.jpg?t=1572025441"
    },
    {
      "id": "fallout-2-a-post-nuclear-role-playing-game",
      "title": "Fallout 2: A Post Nuclear Role Playing Game",
      "steamAppId": "38410",
      "year": "2009",
      "releaseDateFallback": "19 Aug, 2009",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Fallout® 2 is the sequel to the critically acclaimed game that took RPG'ing out of the dungeons and into a dynamic, apocalyptic retro-future. It's been 80 long.",
      "price": "₹369",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/38410/header.jpg?t=1572025546"
    },
    {
      "id": "fallout-tactics-brotherhood-of-steel",
      "title": "Fallout Tactics: Brotherhood of Steel",
      "steamAppId": "38420",
      "year": "2009",
      "releaseDateFallback": "19 Aug, 2009",
      "category": "Strategy",
      "tags": [
        "Strategy",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Tactical Squad-Based Combat comes to the Fallout® Universe! You are the wretched refuse. You may be born from dirt, but we will forge you into steel. You will l.",
      "price": "₹369",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/38420/header.jpg?t=1572025647"
    },
    {
      "id": "doom-doom-ii",
      "title": "DOOM + DOOM II",
      "steamAppId": "2280",
      "year": "2007",
      "releaseDateFallback": "3 Aug, 2007",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Developed by id Software, and originally released in 1993 and 1994, the definitive, newly enhanced versions of DOOM + DOOM II are available as a combined produc.",
      "price": "₹839",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2280/header.jpg?t=1790284857"
    },
    {
      "id": "doom-ii",
      "title": "DOOM II",
      "steamAppId": "2300",
      "year": "2007",
      "releaseDateFallback": "3 Aug, 2007",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Hell has invaded Earth, and to save it, you must battle mightier demons with even more powerful weapons. This beloved sequel to the groundbreaking DOOM (1993) i.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2300/header.jpg?t=1723132744"
    },
    {
      "id": "doom-3-9050",
      "title": "DOOM 3",
      "steamAppId": "9050",
      "year": "2007",
      "releaseDateFallback": "3 Aug, 2007",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "A massive demonic invasion has overwhelmed the Union Aerospace Corporation's (UAC) Mars Research Facility, leaving only chaos and horror in its wake. As one of.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/9050/header.jpg?t=1660240082"
    },
    {
      "id": "wolfenstein-youngblood",
      "title": "Wolfenstein: Youngblood",
      "steamAppId": "1056960",
      "year": "2019",
      "releaseDateFallback": "25 Jul, 2019",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Wolfenstein: Youngblood is the first modern co-op Wolfenstein adventure. Team up with a friend or play solo as one of BJ Blazkowicz’s twin daughters and wield a.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1056960/header.jpg?t=1761681484"
    },
    {
      "id": "quake-ii",
      "title": "Quake II",
      "steamAppId": "2320",
      "year": "2007",
      "releaseDateFallback": "3 Aug, 2007",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "You are humanity’s last hope to stop the Strogg, a hostile alien race waging war against Earth. Play this military sci-fi FPS, now upgraded for modern platforms.",
      "price": "₹499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2320/header.jpg?t=1750784724"
    },
    {
      "id": "quake",
      "title": "Quake",
      "steamAppId": "2310",
      "year": "2007",
      "releaseDateFallback": "3 Aug, 2007",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Developed by the award-winning id Software, Quake® is the ground-breaking, original dark fantasy first-person shooter that inspires today’s retro-style FPS game.",
      "price": "₹499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2310/433ed70abc2743386b152cded8d7d0cbc6b26a2c/header.jpg?t=1786035741"
    },
    {
      "id": "quake-iii-arena",
      "title": "Quake III Arena",
      "steamAppId": "2200",
      "year": "2007",
      "releaseDateFallback": "3 Aug, 2007",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The greatest warriors of all time and space have been summoned to battle for the amusement of an ancient alien race. Wield a variety of guns and power-ups as yo.",
      "price": "₹565",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2200/header.jpg?t=1782164859"
    },
    {
      "id": "return-to-castle-wolfenstein",
      "title": "Return to Castle Wolfenstein",
      "steamAppId": "9010",
      "year": "2007",
      "releaseDateFallback": "3 Aug, 2007",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "World War II rages and nations fall. The Nazis are twisting science and the occult into an army capable of annihilating the Allies once and for all. As US Army.",
      "price": "₹350",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/9010/header.jpg?t=1786459095"
    }
  ],
  "capcom": [
    {
      "id": "resident-evil-4-2005",
      "title": "Resident Evil 4 (2005)",
      "steamAppId": "254700",
      "year": "2014",
      "releaseDateFallback": "27 Feb, 2014",
      "category": "Survival Horror",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "(Release: 2014) Special agent Leon S. Kennedy is sent on a mission to rescue the U.S. President’s daughter who has been kidnapped.",
      "price": "₹274",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/254700/header.jpg?t=1768960618"
    },
    {
      "id": "dark-void",
      "title": "Dark Void",
      "steamAppId": "45710",
      "year": "2010",
      "releaseDateFallback": "19 Jan, 2010",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Dark Void™ is a sci-fi action-adventure game that combines an adrenaline-fueled blend of aerial and ground-pounding combat.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/45710/header.jpg?t=1715211985"
    },
    {
      "id": "dead-rising",
      "title": "DEAD RISING",
      "steamAppId": "427190",
      "year": "2016",
      "releaseDateFallback": "12 Sep, 2016",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "You are Frank West. A hard-edged photojournalist hellbent on investigating the mystery at Willamette Mall. It's swarming with zombies. You have 72 hours. Chop '.",
      "price": "₹624",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/427190/header.jpg?t=1788393982"
    },
    {
      "id": "dead-rising-3-apocalypse-edition",
      "title": "Dead Rising 3 Apocalypse Edition",
      "steamAppId": "265550",
      "year": "2014",
      "releaseDateFallback": "5 Sep, 2014",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Explore the zombie-infested city of Los Perdidos, and find a way to escape before a military strike wipes the entire city, and everyone in it, off the map.",
      "price": "₹399",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/265550/header.jpg?t=1768869118"
    },
    {
      "id": "dead-rising-4",
      "title": "Dead Rising 4",
      "steamAppId": "543460",
      "year": "2017",
      "releaseDateFallback": "14 Mar, 2017",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Dead Rising 4 marks the return of photojournalist Frank West in an all-new chapter of one of the most popular zombie game franchises of all time. With an unmatc.",
      "price": "₹399",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/543460/header.jpg?t=1768869277"
    },
    {
      "id": "devil-may-cry-4-special-edition",
      "title": "Devil May Cry 4 Special Edition",
      "steamAppId": "329050",
      "year": "2015",
      "releaseDateFallback": "23 Jun, 2015",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The smash-hit stylish action game DMC4 is back and better than ever, boasting new playable characters and game modes!.",
      "price": "₹1,664",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/329050/header.jpg?t=1785808952"
    },
    {
      "id": "ultra-street-fighter-iv",
      "title": "Ultra Street Fighter IV",
      "steamAppId": "45760",
      "year": "2014",
      "releaseDateFallback": "7 Aug, 2014",
      "category": "Fighting",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The world’s greatest fighting game evolves to a whole new level with Ultra Street Fighter IV.",
      "price": "₹1,997",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/45760/header.jpg?t=1793843026"
    },
    {
      "id": "marvel-vs-capcom-fighting-collection-arcade-clas",
      "title": "MARVEL vs. CAPCOM Fighting Collection: Arcade Classics",
      "steamAppId": "2634890",
      "year": "2024",
      "releaseDateFallback": "11 Sep, 2024",
      "category": "Fighting",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The legendary crossover hits are back! The action-packed lineup consisting of seven unique titles, is full of heavy hitters like X-MEN VS. STREET FIGHTER, and M.",
      "price": "₹3,163",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2634890/header.jpg?t=1745452970"
    },
    {
      "id": "capcom-arcade-stadium",
      "title": "Capcom Arcade Stadium",
      "steamAppId": "1515950",
      "year": "2021",
      "releaseDateFallback": "24 May, 2021",
      "category": "Action",
      "tags": [
        "Action",
        "Free To Play",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Relive the Capcom classics! Get 1943 -The Battle of Midway- and game logo wallpapers free with your download!.",
      "price": "Free",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1515950/header.jpg?t=1739493755"
    },
    {
      "id": "ace-attorney-investigations-collection",
      "title": "Ace Attorney Investigations Collection",
      "steamAppId": "2401970",
      "year": "2024",
      "releaseDateFallback": "5 Sep, 2024",
      "category": "Adventure",
      "tags": [
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Miles Edgeworth's dramatic turnabouts take center stage! Experience both Ace Attorney Investigations games in one gorgeous collection! Investigate crime scenes.",
      "price": "₹1,498",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2401970/header.jpg?t=1768864791"
    }
  ],
  "xbox": [
    {
      "id": "forza-horizon-4",
      "title": "Forza Horizon 4",
      "steamAppId": "1293830",
      "year": "2021",
      "releaseDateFallback": "9 Mar, 2021",
      "category": "Racing",
      "tags": [
        "Racing",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Dynamic seasons change everything at the world’s greatest automotive festival. Go it alone or team up with others to explore beautiful and historic Britain in a.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1293830/header.jpg?t=1734336342"
    },
    {
      "id": "gears-of-war-reloaded",
      "title": "Gears of War: Reloaded",
      "steamAppId": "2523720",
      "year": "2025",
      "releaseDateFallback": "26 Aug, 2025",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Experience the origins of one of gaming’s most acclaimed franchises like never before, faithfully remastered and optimized for PC.",
      "price": "₹2,499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2523720/2ba5d8203b18c38fb2d10b14e92a285a850f08ab/header.jpg?t=1757024702"
    },
    {
      "id": "age-of-empires-iii-definitive-edition",
      "title": "Age of Empires III: Definitive Edition",
      "steamAppId": "933110",
      "year": "2020",
      "releaseDateFallback": "15 Oct, 2020",
      "category": "Strategy",
      "tags": [
        "Strategy",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Lead powerful civilizations across the globe, master strategies and tactics, and relive history in co op battles—now remastered in stunning 4K and modernized ga.",
      "price": "₹2,099",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/933110/0f85493ce793ef403f8619e5a0e1406f0c9058b2/header.jpg?t=1789060107"
    },
    {
      "id": "age-of-empires-definitive-edition",
      "title": "Age of Empires: Definitive Edition",
      "steamAppId": "1017900",
      "year": "2019",
      "releaseDateFallback": "19 Aug, 2019",
      "category": "Strategy",
      "tags": [
        "Strategy",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Age of Empires, the pivotal real-time strategy game that launched a 20-year legacy returns with modernized gameplay, all-new 4K visuals, 8-person multiplayer ba.",
      "price": "₹464",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1017900/header.jpg?t=1763053714"
    },
    {
      "id": "quantum-break",
      "title": "Quantum Break",
      "steamAppId": "474960",
      "year": "2016",
      "releaseDateFallback": "29 Sep, 2016",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "From Remedy Entertainment, the masters of cinematic action games, comes Quantum Break, a time-amplified suspenseful blockbuster. The Quantum Break experience is.",
      "price": "₹849",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/474960/header.jpg?t=1773351175"
    },
    {
      "id": "sunset-overdrive",
      "title": "Sunset Overdrive",
      "steamAppId": "847370",
      "year": "2018",
      "releaseDateFallback": "16 Nov, 2018",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Sunset Overdrive transforms an open-world apocalypse into your tactical playground. Zip, grind and wall-run across Sunset City with an unconventional arsenal. H.",
      "price": "₹524",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/847370/header.jpg?t=1667851405"
    },
    {
      "id": "ori-and-the-blind-forest-definitive-edition",
      "title": "Ori and the Blind Forest: Definitive Edition",
      "steamAppId": "387290",
      "year": "2016",
      "releaseDateFallback": "27 Apr, 2016",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "“Ori and the Blind Forest” tells the tale of a young orphan destined for heroics, through a visually stunning Action-Platformer crafted by Moon Studios.",
      "price": "₹1,299",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/387290/header.jpg?t=1701967651"
    },
    {
      "id": "call-of-duty-black-ops-iii",
      "title": "Call of Duty: Black Ops III",
      "steamAppId": "311210",
      "year": "2015",
      "releaseDateFallback": "5 Nov, 2015",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Call of Duty®: Black Ops III Zombies Chronicles Edition includes the full base game plus the Zombies Chronicles content expansion.",
      "price": "₹5,399",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/311210/header.jpg?t=1780963650"
    },
    {
      "id": "call-of-duty-modern-warfare",
      "title": "Call of Duty: Modern Warfare",
      "steamAppId": "2000950",
      "year": "2023",
      "releaseDateFallback": "8 Mar, 2023",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Experience a visceral Campaign or assemble your team in the ultimate online playground with multiple Special Ops challenges and a mix of Multiplayer maps and mo.",
      "price": "₹5,399",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2000950/header.jpg?t=1778886798"
    },
    {
      "id": "call-of-duty-black-ops-cold-war",
      "title": "Call of Duty: Black Ops Cold War",
      "steamAppId": "1985810",
      "year": "2023",
      "releaseDateFallback": "8 Mar, 2023",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Black Ops Cold War, the direct sequel to Call of Duty®: Black Ops, will drop fans into the depths of the Cold War’s volatile geopolitical battle of the early 19.",
      "price": "₹5,399",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1985810/header.jpg?t=1780964053"
    },
    {
      "id": "call-of-duty-modern-warfare-iii",
      "title": "Call of Duty: Modern Warfare III",
      "steamAppId": "2519060",
      "year": "2023",
      "releaseDateFallback": "10 Nov, 2023",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "In the direct sequel to the record-breaking Call of Duty®: Modern Warfare® II, Captain Price and Task Force 141 face off against the ultimate threat.",
      "price": "₹5,599",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3595270/7d0f21912a075c33bbb5ea558100e187ceb234ac/header.jpg?t=1778886604"
    },
    {
      "id": "diablo-iv",
      "title": "Diablo IV",
      "steamAppId": "2344520",
      "year": "2023",
      "releaseDateFallback": "17 Oct, 2023",
      "category": "RPG",
      "tags": [
        "Action",
        "Adventure",
        "Casual",
        "Massively Multiplayer"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Join the fight for Sanctuary in Diablo® IV, the ultimate action RPG adventure. Experience the critically acclaimed campaign and new seasonal content.",
      "price": "₹4,160",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2344520/80f21a42e378b93e8fbb68ee43103be8ab84891b/header.jpg?t=1796148026"
    },
    {
      "id": "grounded-2",
      "title": "Grounded 2",
      "steamAppId": "2661300",
      "year": "2025",
      "releaseDateFallback": "29 Jul, 2025",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "Early Access",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Shrunk again, but the world is much larger. In this open-world, single-player or co-op survival adventure, craft weapons and armor, build your base, and travers.",
      "price": "₹2,499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2661300/91c758b9591805d15b26d9fa185a8b9ebab0a334/header.jpg?t=1792539149"
    }
  ],
  "square-enix": [
    {
      "id": "final-fantasy-vii",
      "title": "FINAL FANTASY VII",
      "steamAppId": "39140",
      "year": "2025",
      "releaseDateFallback": "PC Release",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The RPG classic FINAL FANTASY VII returns to PC, now with brand new online features!.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/39140/header.jpg?t=1796384130"
    },
    {
      "id": "final-fantasy-viii",
      "title": "FINAL FANTASY VIII",
      "steamAppId": "39150",
      "year": "2013",
      "releaseDateFallback": "5 Dec, 2013",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "It is a time of war. Galbadia, a Global Superpower, has declared war on Dollet, a country whose training academy is home to two personalities: the hot-headed Se.",
      "price": "₹409",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/39150/header.jpg?t=1792568200"
    },
    {
      "id": "final-fantasy-ix",
      "title": "FINAL FANTASY IX",
      "steamAppId": "377840",
      "year": "2016",
      "releaseDateFallback": "14 Apr, 2016",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Selling over five million copies since its release in 2000, FINAL FANTASY IX proudly returns on Steam! Now you can relive the adventures of Zidane and his crew.",
      "price": "₹595",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/377840/header.jpg?t=1775119109"
    },
    {
      "id": "final-fantasy-x-x-2-hd-remaster",
      "title": "FINAL FANTASY X/X-2 HD Remaster",
      "steamAppId": "359870",
      "year": "2016",
      "releaseDateFallback": "12 May, 2016",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "FINAL FANTASY X/X-2 HD Remaster celebrates two of the most cherished and beloved entries to the world-renowned franchise, completely remastered in gorgeous High.",
      "price": "₹729",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/359870/header.jpg?t=1777343443"
    },
    {
      "id": "final-fantasy-xii-the-zodiac-age",
      "title": "FINAL FANTASY XII THE ZODIAC AGE",
      "steamAppId": "595520",
      "year": "2018",
      "releaseDateFallback": "1 Feb, 2018",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "FINAL FANTASY XII THE ZODIAC AGE - This revered classic returns, now fully remastered for the first time for PC, featuring all new and enhanced gameplay.",
      "price": "₹2,899",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/595520/header.jpg?t=1776159991"
    },
    {
      "id": "final-fantasy-xiii",
      "title": "FINAL FANTASY XIII",
      "steamAppId": "292120",
      "year": "2014",
      "releaseDateFallback": "9 Oct, 2014",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Final Fantasy XIII is a fantasy RPG in which a band of brave humans struggle against fate in the utopian sky city of Cocoon and the primeval world of Pulse. Fol.",
      "price": "₹519",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/292120/header.jpg?t=1775176878"
    },
    {
      "id": "final-fantasy-xiii-2",
      "title": "FINAL FANTASY XIII-2",
      "steamAppId": "292140",
      "year": "2014",
      "releaseDateFallback": "11 Dec, 2014",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "It is no longer about facing destiny. Create a new future and change the world! Now enhanced for Windows PC.",
      "price": "₹565",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/292140/header.jpg?t=1775177243"
    },
    {
      "id": "lightning-returns-final-fantasy-xiii",
      "title": "LIGHTNING RETURNS: FINAL FANTASY XIII",
      "steamAppId": "345350",
      "year": "2015",
      "releaseDateFallback": "10 Dec, 2015",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Lightning Returns is the concluding chapter of the Final Fantasy XIII saga and series heroine Lightning's final battle. The grand finale of the trilogy brings a.",
      "price": "₹565",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/345350/header.jpg?t=1775177550"
    },
    {
      "id": "final-fantasy-vi",
      "title": "FINAL FANTASY VI",
      "steamAppId": "1173820",
      "year": "2022",
      "releaseDateFallback": "23 Feb, 2022",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The original FINAL FANTASY VI comes to life with completely new graphics and audio! A remodeled 2D take on the sixth game in the world-renowned FINAL FANTASY se.",
      "price": "₹850",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1173820/header.jpg?t=1773825867"
    },
    {
      "id": "stranger-of-paradise-final-fantasy-origin",
      "title": "STRANGER OF PARADISE FINAL FANTASY ORIGIN",
      "steamAppId": "1358700",
      "year": "2023",
      "releaseDateFallback": "6 Apr, 2023",
      "category": "RPG",
      "tags": [
        "Action",
        "Adventure",
        "RPG",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Developed in cooperation between Square Enix and Team NINJA (Koei Tecmo Games), STRANGER OF PARADISE FINAL FANTASY ORIGIN is a hard-core action RPG that takes t.",
      "price": "₹1,999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1358700/header.jpg?t=1775030600"
    },
    {
      "id": "octopath-traveler",
      "title": "OCTOPATH TRAVELER",
      "steamAppId": "921570",
      "year": "2019",
      "releaseDateFallback": "7 Jun, 2019",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Eight travelers. Eight adventures. Eight roles to play. Embark on an epic journey across the vast and wondrous world of Orsterra and discover the captivating st.",
      "price": "₹4,250",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/921570/header.jpg?t=1796386209"
    },
    {
      "id": "tomb-raider-i-iii-remastered-starring-lara-croft",
      "title": "Tomb Raider I-III Remastered Starring Lara Croft",
      "steamAppId": "2478970",
      "year": "2024",
      "releaseDateFallback": "13 Feb, 2024",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Discover Lara Croft’s Original Adventures, Lovingly Restored – Now with New Challenge Mode.",
      "price": "₹130",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2478970/a94ccfdb7582dc5564cdf736b0f239531b66bf1d/header.jpg?t=1788752575"
    },
    {
      "id": "kingdom-hearts-hd-1-5-2-5-remix",
      "title": "KINGDOM HEARTS -HD 1.5+2.5 ReMIX-",
      "steamAppId": "2552430",
      "year": "2024",
      "releaseDateFallback": "13 Jun, 2024",
      "category": "RPG",
      "tags": [
        "Action",
        "Adventure",
        "RPG",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "KINGDOM HEARTS -HD 1.5+2.5 ReMIX- is an HD remastered collection of 6 unforgettable KINGDOM HEARTS experiences. Take up your Keyblade to save the Disney worlds.",
      "price": "₹1,919",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2552430/header.jpg?t=1796385773"
    },
    {
      "id": "kingdom-hearts-hd-2-8-final-chapter-prologue",
      "title": "KINGDOM HEARTS HD 2.8 Final Chapter Prologue",
      "steamAppId": "2552440",
      "year": "2024",
      "releaseDateFallback": "13 Jun, 2024",
      "category": "RPG",
      "tags": [
        "Action",
        "Adventure",
        "RPG",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "KINGDOM HEARTS HD 2.8 Final Chapter Prologue features 3 magical experiences, all leading up to KINGDOM HEARTS III.",
      "price": "₹1,919",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2552440/header.jpg?t=1796385857"
    },
    {
      "id": "chrono-trigger",
      "title": "CHRONO TRIGGER",
      "steamAppId": "613830",
      "year": "2018",
      "releaseDateFallback": "27 Feb, 2018",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The timeless RPG classic returns loaded with upgrades! Journey to the forgotten past, to the far future, and to the end of time. A big adventure to save the pla.",
      "price": "₹899",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/613830/header.jpg?t=1785246249"
    },
    {
      "id": "dragon-quest-xi-s-echoes-of-an-elusive-age-defin",
      "title": "DRAGON QUEST XI S: Echoes of an Elusive Age - Definitive Edition",
      "steamAppId": "1295510",
      "year": "2020",
      "releaseDateFallback": "4 Dec, 2020",
      "category": "RPG",
      "tags": [
        "Adventure",
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "The Definitive Edition includes the critically acclaimed DRAGON QUEST XI, plus additional scenarios, orchestral soundtrack, 2D mode and more! Whether you are a.",
      "price": "₹2,499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1295510/header.jpg?t=1774588986"
    },
    {
      "id": "dragon-quest-iii-hd-2d-remake",
      "title": "DRAGON QUEST III HD-2D Remake",
      "steamAppId": "2701660",
      "year": "2024",
      "releaseDateFallback": "14 Nov, 2024",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "DRAGON QUEST III HD-2D Remake is a stunning reimagining of the beloved masterpiece and narrative beginning to The Erdrick Trilogy.",
      "price": "₹3,999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2701660/header.jpg?t=1796315445"
    },
    {
      "id": "just-cause-2",
      "title": "Just Cause 2",
      "steamAppId": "8190",
      "year": "2010",
      "releaseDateFallback": "23 Mar, 2010",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Dive into an adrenaline-fuelled free-roaming adventure with 400 square miles of rugged terrain and hundreds of weapons and vehicles.",
      "price": "₹999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/8190/header.jpg?t=1796387795"
    },
    {
      "id": "life-is-strange-episode-1",
      "title": "Life is Strange - Episode 1",
      "steamAppId": "319630",
      "year": "2015",
      "releaseDateFallback": "29 Jan, 2015",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Episode 1 now FREE! Life is Strange is an award-winning and critically acclaimed episodic adventure game that allows the player to rewind time and affect the pa.",
      "price": "Free",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/319630/header.jpg?t=1772725755"
    },
    {
      "id": "life-is-strange-2",
      "title": "Life is Strange 2",
      "steamAppId": "532210",
      "year": "2018",
      "releaseDateFallback": "26 Sep, 2018",
      "category": "Adventure",
      "tags": [
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "After a tragic incident, brothers Sean and Daniel Diaz run away from home. Fearing the police, and dealing with Daniel's new telekinetic power, the boys head to.",
      "price": "Free",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/532210/header.jpg?t=1771868183"
    },
    {
      "id": "life-is-strange-true-colors",
      "title": "Life is Strange: True Colors",
      "steamAppId": "936790",
      "year": "2021",
      "releaseDateFallback": "9 Sep, 2021",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Alex Chen hides her 'curse': the psychic power of Empathy, the ability to absorb the emotions of others. When her brother dies in a so-called accident, Alex mus.",
      "price": "₹2,999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/936790/header.jpg?t=1771867255"
    },
    {
      "id": "life-is-strange-double-exposure",
      "title": "Life is Strange: Double Exposure",
      "steamAppId": "1874000",
      "year": "2024",
      "releaseDateFallback": "29 Oct, 2024",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "When Max Caulfield finds her friend Safi dead in the snow, she tears open the way to a parallel timeline. Here, Safi is still alive - and still in danger! With.",
      "price": "₹3,499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1874000/header.jpg?t=1796388019"
    }
  ],
  "2k": [
    {
      "id": "mafia-the-old-country",
      "title": "Mafia: The Old Country",
      "steamAppId": "1941540",
      "year": "2025",
      "releaseDateFallback": "7 Aug, 2025",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Uncover the origins of organized crime in Mafia: The Old Country, a gritty mob story set in the brutal underworld of 1900s Sicily. Fight to survive as Enzo Fava.",
      "price": "₹2,279",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1941540/d06980bb8f41737ca68da8eed40079347db09c84/header.jpg?t=1788898865"
    },
    {
      "id": "borderlands-game-of-the-year-enhanced",
      "title": "Borderlands Game of the Year Enhanced",
      "steamAppId": "729040",
      "year": "2023",
      "releaseDateFallback": "31 Aug, 2023",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Discover the original co-op shooter-looter, crammed with new enhancements! As one of 4 trigger-happy mercenaries with RPG progression, equip bazillions of guns.",
      "price": "₹1,599",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/729040/header.jpg?t=1795638510"
    },
    {
      "id": "borderlands-4",
      "title": "Borderlands 4",
      "steamAppId": "1285190",
      "year": "2025",
      "releaseDateFallback": "11 Sep, 2025",
      "category": "FPS / Shooter",
      "tags": [
        "Action",
        "Adventure",
        "RPG",
        "PC x64"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Borderlands 4 is a mayhem-fueled looter shooter, jam-packed with billions of weapons, deadly enemies, and intense co-op action. Break free from a dangerous hidd.",
      "price": "₹3,999",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1285190/986a88d1b0e1420b00183def2a7034508353afa3/header.jpg?t=1795638417"
    },
    {
      "id": "sid-meier-s-civilization-v",
      "title": "Sid Meier's Civilization V",
      "steamAppId": "8930",
      "year": "2010",
      "releaseDateFallback": "23 Sep, 2010",
      "category": "Strategy",
      "tags": [
        "Strategy",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Create, discover, and download new player-created maps, scenarios, interfaces, and more!.",
      "price": "₹1,499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/8930/header.jpg?t=1724341158"
    },
    {
      "id": "xcom-chimera-squad",
      "title": "XCOM: Chimera Squad",
      "steamAppId": "882100",
      "year": "2020",
      "releaseDateFallback": "23 Apr, 2020",
      "category": "Strategy",
      "tags": [
        "Strategy",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "XCOM: Chimera Squad delivers an all-new story and turn-based tactical combat experience in the XCOM universe.",
      "price": "₹830",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/882100/header.jpg?t=1603903072"
    },
    {
      "id": "bioshock-2007",
      "title": "BioShock (2007)",
      "steamAppId": "7670",
      "year": "2007",
      "releaseDateFallback": "21 Aug, 2007",
      "category": "RPG",
      "tags": [
        "Action",
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "BioShock is a shooter unlike any you've ever played, loaded with weapons and tactics never seen. You'll have a complete arsenal at your disposal from simple rev.",
      "price": "₹200",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/7670/header.jpg?t=1796926728"
    },
    {
      "id": "bioshock-2",
      "title": "BioShock 2",
      "steamAppId": "8850",
      "year": "2010",
      "releaseDateFallback": "9 Feb, 2010",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Set approximately 10 years after the events of the original BioShock, the halls of Rapture once again echo with sins of the past. Along the Atlantic coastline,.",
      "price": "₹100",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/8850/header.jpg?t=1796926904"
    }
  ],
  "bandai-namco": [
    {
      "id": "dragon-ball-xenoverse",
      "title": "DRAGON BALL XENOVERSE",
      "steamAppId": "323470",
      "year": "2015",
      "releaseDateFallback": "26 Feb, 2015",
      "category": "Action",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "DRAGON BALL XENOVERSE revisits famous battles from the series through your custom Avatar and other classic characters. New features include the mysterious Toki.",
      "price": "₹260",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/323470/header.jpg?t=1701323766"
    },
    {
      "id": "dragon-ball-xenoverse-2",
      "title": "DRAGON BALL XENOVERSE 2",
      "steamAppId": "454650",
      "year": "2016",
      "releaseDateFallback": "27 Oct, 2016",
      "category": "Action",
      "tags": [
        "Action",
        "Adventure",
        "Casual",
        "Massively Multiplayer"
      ],
      "reviewFallback": "Very Positive",
      "summary": "DRAGON BALL XENOVERSE 2 builds upon the highly popular DRAGON BALL XENOVERSE with enhanced graphics that will further immerse players into the largest and most.",
      "price": "₹299",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/454650/header.jpg?t=1788407827"
    },
    {
      "id": "tales-of-berseria",
      "title": "Tales of Berseria",
      "steamAppId": "429660",
      "year": "2017",
      "releaseDateFallback": "26 Jan, 2017",
      "category": "RPG",
      "tags": [
        "Action",
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Players embark on a journey of self-discovery as they assume the role of Velvet, a young woman whose once kind demeanor has been replaced and overcome with a fe.",
      "price": "₹3,284",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/429660/header.jpg?t=1763571708"
    },
    {
      "id": "tales-of-symphonia",
      "title": "Tales of Symphonia",
      "steamAppId": "372360",
      "year": "2016",
      "releaseDateFallback": "1 Feb, 2016",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "FIRST TIME ON STEAM – Based on the PlayStation®3 port of the original GameCube game, this RPG classic is finally available for PC.",
      "price": "₹328",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/372360/header.jpg?t=1580311676"
    },
    {
      "id": "tales-of-zestiria",
      "title": "Tales of Zestiria",
      "steamAppId": "351970",
      "year": "2015",
      "releaseDateFallback": "19 Oct, 2015",
      "category": "RPG",
      "tags": [
        "RPG",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "In a world torn by war and political skirmishes, accept the burden of the Shepherd and fight human darkness to protect your world from Malevolence and reunite h.",
      "price": "₹328",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/351970/header.jpg?t=1718967588"
    },
    {
      "id": "little-nightmares",
      "title": "Little Nightmares",
      "steamAppId": "424840",
      "year": "2017",
      "releaseDateFallback": "27 Apr, 2017",
      "category": "Survival Horror",
      "tags": [
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Take on the role of Six, a lone child lost in a massive metal vessel known as the Maw, surrounded by dangerous, distorted versions of adults. You’ll need to do.",
      "price": "₹499",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/424840/facf9a7a675c6d7f210d96d6b111caffe0386cd5/header.jpg?t=1773135169"
    },
    {
      "id": "little-nightmares-ii",
      "title": "Little Nightmares II",
      "steamAppId": "860510",
      "year": "2021",
      "releaseDateFallback": "10 Feb, 2021",
      "category": "Survival Horror",
      "tags": [
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Little Nightmares II is the second game in a series that has thrilled and captivated millions of players worldwide since 2017. Now it’s your turn to try to surv.",
      "price": "₹659",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/860510/header.jpg?t=1730127763"
    },
    {
      "id": "little-nightmares-iii",
      "title": "Little Nightmares III",
      "steamAppId": "1392860",
      "year": "2025",
      "releaseDateFallback": "9 Oct, 2025",
      "category": "Survival Horror",
      "tags": [
        "Adventure",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Little Nightmares III is an atmospheric adventure game in which you follow the journey of Low and Alone, two best friends in search of a way out of the Nowhere.",
      "price": "₹1,249",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1392860/7aba96b32736990ec8a131bfdf395d2dc35b282b/header.jpg?t=1790849221"
    },
    {
      "id": "soulcalibur-vi",
      "title": "SOULCALIBUR VI",
      "steamAppId": "544750",
      "year": "2018",
      "releaseDateFallback": "18 Oct, 2018",
      "category": "Fighting",
      "tags": [
        "Action",
        "PC x64",
        "Steam Verified"
      ],
      "reviewFallback": "Very Positive",
      "summary": "Bring more than your fists to the fight! Featuring all-new battle mechanics and characters, SOULCALIBUR VI marks a new era of the historic franchise. Welcome ba.",
      "price": "₹249",
      "rawHeaderUrl": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/544750/header.jpg?t=1718967845"
    }
  ]
};
