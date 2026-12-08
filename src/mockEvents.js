// Deliberately a lot more entries than any single batch needs: with
// only 150 events spread across platforms, a small pool meant every
// regenerated "random" batch contained the exact same full set of
// channels every time (just reshuffled counts) — so clicking "Load a
// new random dataset" looked like it did nothing. A pool this size
// means each regeneration actually draws a different subset.
const YOUTUBE_VIDEOS = [
  { title: 'How Neural Networks Really Work', creator: '3Blue1Brown' },
  { title: 'Illinois vs. Ohio State Highlights', creator: 'Big Ten Network' },
  { title: 'Lo-fi Beats to Study To', creator: 'ChilledCow' },
  { title: 'Building a CPU From Scratch', creator: 'Ben Eater' },
  { title: 'Speedrun World Record Reaction', creator: 'Summoning Salt' },
  { title: 'React useEffect Explained', creator: 'Fireship' },
  { title: "Minecraft Let's Play Episode 12", creator: 'Dream' },
  { title: 'Valorant Gameplay Highlights', creator: 'xQc' },
  { title: 'iPhone 17 Pro Review', creator: 'MKBHD' },
  { title: 'Python Programming Crash Course', creator: 'freeCodeCamp' },
  { title: 'NBA Full Game Recap', creator: 'ESPN' },
  { title: 'Best Comedy Sketches Compilation', creator: 'Saturday Night Live' },
  { title: 'Official Music Video — New Single', creator: 'Dua Lipa' },
  { title: 'Breaking News Election Coverage', creator: 'NPR' },
  { title: 'Funny Fails Compilation 2026', creator: 'Viral Clips' },
  { title: 'CSGO Pro Gameplay Montage', creator: 'Gaming Central' },
  { title: 'Calculus Tutorial for Beginners', creator: 'Khan Academy' },
  { title: 'Formula 1 Championship Highlights', creator: 'ESPN' },
  { title: 'Late Night Monologue Reaction', creator: 'Jimmy Fallon' },
  { title: 'New AI Breakthrough Explained', creator: 'Two Minute Papers' },
  { title: 'Official Lyrics Video', creator: 'Tame Impala' },
  { title: 'Unboxing the Latest Laptop', creator: 'Tech Reviews' },
  { title: 'World Cup Press Conference Highlights', creator: 'ESPN' },
  { title: 'How to Build a Website in 2026', creator: 'freeCodeCamp' },
]

const YOUTUBE_SEARCHES = [
  'neural network tutorial',
  'illinois football highlights',
  'lo-fi study playlist',
  'how to build a cpu',
  'speedrun world record',
  'react useeffect explained',
  'best study music',
  'cs 124 project ideas',
  "minecraft let's play",
  'nba top plays',
  'iphone 17 review',
  'python crash course',
  'election results 2026',
  'funny fails compilation',
  'csgo pro settings',
  'calculus tutorial',
  'formula 1 highlights',
  'ai breakthrough 2026',
  'lyrics to new song',
  'best laptop for college',
  'world cup highlights',
  'how to study effectively',
]

const SPOTIFY_SONGS = [
  { title: 'Blinding Lights', creator: 'The Weeknd' },
  { title: 'As It Was', creator: 'Harry Styles' },
  { title: 'good 4 u', creator: 'Olivia Rodrigo' },
  { title: 'Sunflower', creator: 'Post Malone' },
  { title: 'Levitating', creator: 'Dua Lipa' },
  { title: 'The Less I Know the Better', creator: 'Tame Impala' },
  { title: 'Anti-Hero', creator: 'Taylor Swift' },
  { title: 'Flowers', creator: 'Miley Cyrus' },
  { title: 'Unholy', creator: 'Sam Smith' },
  { title: 'Cruel Summer', creator: 'Taylor Swift' },
  { title: 'Houdini', creator: 'Dua Lipa' },
  { title: 'Paint the Town Red', creator: 'Doja Cat' },
  { title: 'Stick Season', creator: 'Noah Kahan' },
  { title: 'Watermelon Sugar', creator: 'Harry Styles' },
]

const NETFLIX_SHOWS = [
  { title: 'Stranger Things', creator: null },
  { title: 'The Bear', creator: null },
  { title: 'Formula 1: Drive to Survive', creator: null },
  { title: 'Wednesday', creator: null },
  { title: 'The Crown', creator: null },
  { title: 'Squid Game', creator: null },
  { title: 'Bridgerton', creator: null },
  { title: 'Love Is Blind', creator: null },
  { title: 'Beef', creator: null },
  { title: 'One Piece', creator: null },
]

const INSTAGRAM_ACTIONS = [
  { type: 'like', title: 'Liked a post from a friend', creator: null },
  { type: 'comment', title: 'Commented "congrats!!"', creator: null },
  { type: 'follow', title: 'Started following a new account', creator: null },
]

function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)]
}

function randomTimestampInPastYear() {
  const now = Date.now()
  const oneYearMs = 365 * 24 * 60 * 60 * 1000
  return now - Math.floor(Math.random() * oneYearMs)
}

function makeEvent({ platform, type, title, creator, durationMs }) {
  return {
    id: crypto.randomUUID(),
    platform,
    type,
    timestamp: randomTimestampInPastYear(),
    title,
    creator,
    durationMs,
    // Marks this as sample data rather than a real import, so the app
    // can tell the two apart — e.g. to safely replace an old mock batch
    // with a fresh one without the same protection meant for real data.
    extra: { mock: true },
  }
}

/** Generates a batch of fake events shaped like real parser output, for
 * developing the stats/dashboard/story-card features before any real
 * exports have been imported. */
export function generateMockEvents(count = 150) {
  const events = []

  for (let i = 0; i < count; i++) {
    const platform = randomItem(['youtube', 'spotify', 'netflix', 'instagram'])

    if (platform === 'youtube') {
      if (Math.random() < 0.25) {
        events.push(
          makeEvent({
            platform,
            type: 'search',
            title: randomItem(YOUTUBE_SEARCHES),
            creator: null,
            durationMs: null,
          }),
        )
      } else {
        const video = randomItem(YOUTUBE_VIDEOS)
        events.push(
          makeEvent({
            platform,
            type: 'watch',
            ...video,
            durationMs: (2 + Math.random() * 38) * 60 * 1000,
          }),
        )
      }
    } else if (platform === 'spotify') {
      const song = randomItem(SPOTIFY_SONGS)
      events.push(
        makeEvent({
          platform,
          type: 'listen',
          ...song,
          durationMs: (2 + Math.random() * 3) * 60 * 1000,
        }),
      )
    } else if (platform === 'netflix') {
      const show = randomItem(NETFLIX_SHOWS)
      events.push(
        makeEvent({
          platform,
          type: 'watch',
          ...show,
          durationMs: (20 + Math.random() * 50) * 60 * 1000,
        }),
      )
    } else {
      const action = randomItem(INSTAGRAM_ACTIONS)
      events.push(
        makeEvent({
          platform,
          ...action,
          durationMs: null,
        }),
      )
    }
  }

  return events
}
