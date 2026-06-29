// Curated editorial content (nicknames, short bios, and press-reported fun facts).
// This is the only intentionally non-API data in the app: Ergast/OpenF1 do not
// expose personality/quote content, so this supplements the live stats.

export interface DriverContent {
  nickname?: string | null
  bio: string
  funFact: string
  funFactSource?: string
}

export const DRIVER_CONTENT: Record<string, DriverContent> = {
  max_verstappen: {
    nickname: 'Super Max',
    bio: 'Dutch superstar and multiple-time World Champion known for relentless pace and uncompromising racecraft.',
    funFact:
      'Away from the track he is a genuine sim-racing obsessive, racing online endurance events from a high-end simulator at home — something he has happily talked about in interviews.',
    funFactSource: 'Press interviews',
  },
  norris: {
    nickname: 'Lando',
    bio: 'McLaren talisman with blistering one-lap pace and one of the sport biggest online followings.',
    funFact:
      'He has spoken openly in the press about mental health and pressure in F1, and founded the gaming and lifestyle brand Quadrant.',
    funFactSource: 'Press interviews',
  },
  piastri: {
    nickname: 'The Iceman',
    bio: 'Ice-cool Australian who climbed the junior ladder winning championship after championship before reaching F1.',
    funFact:
      'He famously won three junior single-seater titles in consecutive seasons — a streak he has joked about with characteristic deadpan humour in interviews.',
    funFactSource: 'Press interviews',
  },
  leclerc: {
    nickname: 'Il Predestinato',
    bio: 'Monegasque qualifying specialist and the emotional heartbeat of the Ferrari project.',
    funFact:
      'He is an accomplished pianist who has composed and released his own music, including the single "AUS23".',
    funFactSource: 'Press / music release',
  },
  hamilton: {
    nickname: 'King Lewis',
    bio: 'Seven-time World Champion and one of the most successful drivers in the history of the sport.',
    funFact:
      'He follows a plant-based diet and has spoken in the press about how going vegan changed his energy and recovery.',
    funFactSource: 'Press interviews',
  },
  russell: {
    nickname: 'Mr Saturday',
    bio: 'Mercedes leader and GPDA director who built his reputation on extracting huge qualifying laps from modest machinery.',
    funFact:
      'His "Mr Saturday" nickname came from regularly dragging an uncompetitive Williams into shock qualifying positions, which the press latched onto.',
    funFactSource: 'Press coverage',
  },
  antonelli: {
    nickname: 'Kimi',
    bio: 'Italian Mercedes prodigy fast-tracked to F1 as one of the most hyped juniors in years.',
    funFact:
      'He was promoted to a top team at a strikingly young age, drawing constant comparisons in the press to the very best teenage debutants.',
    funFactSource: 'Press coverage',
  },
  hadjar: {
    nickname: null,
    bio: 'French Red Bull junior who graduated to F1 after a strong, fiery junior career.',
    funFact:
      'His emotional, heart-on-sleeve approach to racing has made him a regular talking point in driver interviews and paddock features.',
    funFactSource: 'Press coverage',
  },
  gasly: {
    nickname: null,
    bio: 'Experienced French racer and a popular figure up and down the grid.',
    funFact:
      'He scored a sensational maiden win at Monza in 2020, one of the great underdog victories — a day he often references in interviews.',
    funFactSource: 'Press interviews',
  },
  lawson: {
    nickname: null,
    bio: 'New Zealander who earned a full-time seat after impressing as a stand-in super-sub.',
    funFact:
      'Before his big break he raced in Japan’s Super Formula series, an experience he has credited in the press for sharpening his craft.',
    funFactSource: 'Press interviews',
  },
  bearman: {
    nickname: null,
    bio: 'Young British racer tipped for a big future after a dramatic F1 introduction.',
    funFact:
      'He made a shock F1 debut as a teenager, called up at the last minute for Ferrari and scoring points — a story splashed across the press.',
    funFactSource: 'Press coverage',
  },
  colapinto: {
    nickname: null,
    bio: 'Argentine racer who arrived with huge momentum and an enormous home fanbase.',
    funFact:
      'His sudden F1 cameo sparked a wave of Argentine motorsport enthusiasm widely documented in the press.',
    funFactSource: 'Press coverage',
  },
  arvid_lindblad: {
    nickname: null,
    bio: 'Highly rated young Red Bull junior with a multinational background and a karting pedigree.',
    funFact:
      'He came through the karting ranks as one of the most talked-about prospects of his generation in junior racing media.',
    funFactSource: 'Press coverage',
  },
  sainz: {
    nickname: 'Smooth Operator',
    bio: 'Race-winning Spaniard known for his measured, intelligent approach to grand prix racing.',
    funFact:
      'He ended a long rival win-streak with a standout Singapore victory, and off-track is a keen golf and padel player.',
    funFactSource: 'Press interviews',
  },
  albon: {
    nickname: null,
    bio: 'Thai-British racer whose career comeback became one of the feel-good stories of the grid.',
    funFact:
      'He is a passionate gamer and streamer, and has talked in the press about how sim racing helped him stay sharp during a year on the F1 sidelines.',
    funFactSource: 'Press interviews',
  },
  ocon: {
    nickname: null,
    bio: 'Determined French racer and a grand prix winner.',
    funFact:
      'He took a memorable maiden win in Hungary, and grew up as a childhood karting rival of a fellow French driver — a friendship/rivalry the press loves to revisit.',
    funFactSource: 'Press coverage',
  },
  bortoleto: {
    nickname: null,
    bio: 'Brazilian champion who stormed through the junior categories on his way to F1.',
    funFact:
      'He won back-to-back junior titles and is managed by a setup linked to a two-time World Champion, a detail frequently noted in the press.',
    funFactSource: 'Press coverage',
  },
  alonso: {
    nickname: 'El Plan',
    bio: 'Two-time World Champion and one of the most complete racing drivers of his era.',
    funFact:
      'He has chased motorsport’s "Triple Crown", competing at Le Mans and the Indy 500, and speaks in the press about his relentless fitness regime.',
    funFactSource: 'Press interviews',
  },
  hulkenberg: {
    nickname: 'The Hulk',
    bio: 'Vastly experienced German racer respected throughout the paddock.',
    funFact:
      'He famously won the Le Mans 24 Hours on his first attempt, and his long wait for a maiden F1 podium became one of the sport’s favourite running storylines.',
    funFactSource: 'Press coverage',
  },
  bottas: {
    nickname: 'Val',
    bio: 'Multiple grand prix winner and a fan favourite for his dry humour.',
    funFact:
      'A keen cyclist, he embraced his cult following with a cheeky charity calendar — a light-hearted side he leans into in interviews.',
    funFactSource: 'Press interviews',
  },
  perez: {
    nickname: 'Checo',
    bio: 'Mexican grand prix winner renowned for extraordinary tyre management.',
    funFact:
      'His tyre-whispering racecraft has earned him praise in the press for winning races few thought possible from his strategy.',
    funFactSource: 'Press coverage',
  },
  stroll: {
    nickname: null,
    bio: 'Canadian racer and a former European F3 champion.',
    funFact:
      'He became one of the youngest European F3 champions before reaching F1, a junior record regularly cited in the press.',
    funFactSource: 'Press coverage',
  },
}

export const NATIONALITY_FLAGS: Record<string, string> = {
  Dutch: '🇳🇱',
  British: '🇬🇧',
  Australian: '🇦🇺',
  Monegasque: '🇲🇨',
  Italian: '🇮🇹',
  French: '🇫🇷',
  Spanish: '🇪🇸',
  German: '🇩🇪',
  Finnish: '🇫🇮',
  Mexican: '🇲🇽',
  Canadian: '🇨🇦',
  Thai: '🇹🇭',
  Argentine: '🇦🇷',
  Argentinian: '🇦🇷',
  Brazilian: '🇧🇷',
  'New Zealander': '🇳🇿',
  American: '🇺🇸',
  Japanese: '🇯🇵',
  Danish: '🇩🇰',
  Chinese: '🇨🇳',
}

const GENERIC_FUN_FACT =
  'A current Formula 1 grand prix driver — more personality detail will appear here as it is added.'

export function getDriverContent(driverId: string, familyName: string): DriverContent {
  return (
    DRIVER_CONTENT[driverId] ?? {
      bio: `${familyName} is a current Formula 1 grand prix driver.`,
      funFact: GENERIC_FUN_FACT,
    }
  )
}

export function getFlag(nationality: string): string {
  return NATIONALITY_FLAGS[nationality] ?? '🏁'
}
