// The release notes: what changed in the app, on the League tab's Release Notes page and in a pop-up that greets
// each manager until he closes it. Two lists: the league site and the beta share one, Second Season has its own.
// When to add a release, and how to number and write it: "Versions and release notes" in AGENTS.md.

export interface ReleaseNote {
  title: string;
  /** A sentence or two, in plain words. */
  text: string;
  /** Only on one of the two sites that share a list; left out when it's on both. */
  only?: "League site" | "Beta";
}

export interface Release {
  /** "1.0.0", "1.0.1", "1.1.0"… */
  version: string;
  /** The day it went live, YYYY-MM-DD. */
  date: string;
  /** New features: something the app couldn't do before. */
  features: readonly ReleaseNote[];
  /** Minor changes: something it already did works or looks different. */
  changes: readonly ReleaseNote[];
  /** Bug fixes: something was wrong and now isn't. */
  fixes: readonly ReleaseNote[];
}

/** The league site and the beta, newest first. */
export const leagueReleases: readonly Release[] = [
  {
    version: "1.4.13",
    date: "2027-01-02",
    features: [],
    changes: [],
    fixes: [
      {
        title: "The app remembers who watched the Championship intro",
        text: "It used to forget as soon as you closed the app. Now your phone or computer keeps track, so once there's something new to watch in the Championship, you'll go straight to it. Until then, the intro can still play when you open the game after closing the app.",
      },
    ],
  },
  {
    version: "1.4.12",
    date: "2027-01-01",
    features: [],
    changes: [
      {
        title: "The Championship intro is now a movie too",
        text: "The pictures in the Championship's intro now move: Matthew goes from the locker room to the heavy bag to his crowned walkout, Ethan stands in someone else's confetti and at the empty trophy case, and they meet nose to nose over the trophy. The announcer, the music and the story are the same. Open the game from the Playoffs page, or tap Replay intro in its window.",
      },
      {
        title: "New news article",
        text: "Thursday night's Week 17 update is on the News page: Andrew leads the Toilet Bowl after his kicker's night, the injuries that could decide it, and the two receivers Matthew lost before the Championship.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.4.11",
    date: "2027-01-01",
    features: [
      {
        title: "The commissioner hears about new versions",
        text: "When a new version of the app goes live, Isaiah gets a notification that lists what's new. Tapping it opens Release Notes. Nobody else gets one.",
      },
    ],
    changes: [
      {
        title: "The Toilet Bowl intro is now a movie",
        text: "The ten pictures in the Toilet Bowl's intro now move: Chris screams in the rain as the kick sails wide, Andrew washes his car while the stadium burns, and the two of them sprint at the camera. The announcer and the story are the same. Open the game from the Playoffs page, or tap Replay intro in its window.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.4.10",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "A new Toilet Bowl intro",
        text: "The Toilet Bowl's intro is longer and more dramatic, with ten new pictures. It tells how two former champions ended up here: Chris, whose best trade couldn't save him, and Andrew, in his fourth Toilet Bowl in five seasons. The announcer tells it with no music behind him. Open the game from the Playoffs page, or tap Replay intro in its window.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.4.9",
    date: "2026-12-31",
    features: [
      {
        title: "Share the finals intros",
        text: "Tap Copy intro link in the Championship or Toilet Bowl window, next to Replay intro, and paste it anywhere. Whoever opens it taps play and the intro starts right away, with the sound.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    version: "1.4.8",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "The finals intros tell the whole story",
        text: "Both intros are longer and far more dramatic, with a deep new movie-trailer voice. The Championship follows Matthew from four losing seasons to 12-2 and Ethan from two early playoff exits to his first final, with Jahmyr Gibbs, Jaxon Smith-Njigba and new pictures along the way. The Toilet Bowl goes through Chris and Andrew's worst mistakes and most heartbreaking losses. Open either game from the Playoffs page, or tap Replay intro in its window.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.4.7",
    date: "2026-12-31",
    features: [
      {
        title: "The finals intros have sound",
        text: "A ring announcer calls Matthew and Ethan to the ring over war drums and a roaring crowd, and the Toilet Bowl's horror trailer has its own narrator and a heartbeat. Open either game from the Playoffs page, or tap Replay intro in its window. The speaker button in the corner turns the sound off, and it stays off on that device. The trailer's first line also fits on a phone now.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    version: "1.4.6",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "Replay the finals intros",
        text: "The Championship and Toilet Bowl windows now have a Replay intro button under the title, so you can watch the intro as often as you like. The Championship's has new pictures of Matthew and Ethan, and it tells how each of them got here instead of roasting them.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.4.5",
    date: "2026-12-31",
    features: [
      {
        title: "Championship Weekend",
        text: "The Championship and the Toilet Bowl finally look like the biggest games of the year. The Playoffs page opens with a fight poster for each one, showing what's at stake and a countdown to kickoff, and both final games stand out in the brackets, one in gold and one in porcelain. Open either game and a short intro plays the first time each visit. After it, the game gets its own look: trophy odds or a flush meter, a tale of the tape, and a celebration when it's over.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    version: "1.4.4",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "The worst drops ever, and the best players nobody had",
        text: "History Corner has two new stories: the worst drops since 2022, with who has given away the most points, and the best seasons and weeks by players on nobody's team. Each manager's page now shows his worst drop under By the numbers, Superlatives has two new all-time awards, and every season in Previous Seasons mentions its own.",
      },
    ],
    fixes: [
      {
        title: "Week 16 scores match Yahoo again",
        text: "Two scores changed on Yahoo after Week 16 ended: Matthew's is now 100.06 and Daniel's is 103.68. Both still won. The recaps, records and points race have the new numbers, and so do the matchups on the league site.",
      },
      {
        title: "This season's drops count every week",
        text: "The Waiver Wire page's drops left out some weeks a player spent on nobody's team. The worst drops of the season and the points given away now count all of them, so most totals went up, and Baker Mayfield, Kirk Cousins and Justin Herbert joined the list.",
      },
    ],
  },
  {
    version: "1.4.3",
    date: "2026-12-31",
    features: [
      {
        title: "Polls in the league chat",
        text: "The commissioner can start a poll from the button beside the chat box: a question with up to 6 choices. Everyone gets a notification, taps a choice to vote, and can change or take back their vote until he closes it. Everyone sees who voted for what.",
      },
      {
        title: "A trade deadline",
        text: "Trades now close at Yahoo's deadline, the Saturday after Thanksgiving at 11:59 PM Mountain. Offers still open then are cancelled, and trades already accepted still go through. This season's deadline has passed, so the Trades page says trades open again next season.",
        only: "Beta",
      },
    ],
    changes: [
      {
        title: "A day to make room for a trade",
        text: "If you run out of roster spots before an accepted trade goes through, you now get a day to drop someone instead of the trade falling through. The trade shows a Make room button on the Trades page, and the bell tells you how long you have.",
        only: "Beta",
      },
      {
        title: "Trade updates in the bell",
        text: "The bell now tells the commissioner when a trade is waiting for his review and when its veto window ends. An offer that expired or closed at the deadline now says so instead of saying it was withdrawn.",
        only: "Beta",
      },
      {
        title: "Countered, Expired and Cancelled",
        text: "Trade history now says Countered for an offer answered with a counter-offer, and Expired, Closed at the deadline or Cancelled for one that closed on its own. Offers that didn't go through leave the list after 30 days; trades that went through stay.",
        only: "Beta",
      },
      {
        title: "Release notes take one line in the bell",
        text: "The bell keeps only the newest release, with a count of the earlier ones, so release notes don't bury your trades and claims. All of them are still under Release Notes on the League tab.",
        only: "Beta",
      },
    ],
    fixes: [
      {
        title: "Offers that can't go through close right away",
        text: "An offer with a player who has since left his team now closes as soon as he's gone, saying who, instead of staying open until someone tries to accept it.",
        only: "Beta",
      },
    ],
  },
  {
    version: "1.4.2",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "Every player's full history",
        text: "Open any player and tap History to see everything that's happened to him this season: who drafted him and with which pick, then every pickup, drop and trade, with what was paid on waivers. It used to list only the notable moves. In the beta it goes on to the beta's own moves.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.4.1",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "The best and worst traders ever",
        text: "Track Trades, under News, has a new story ranking every manager's trades since 2022: the points he gained or lost, his record, and the games his trades won or cost him. The write-ups on all eight of this season's trades are refreshed too, with where each one stands going into Week 17.",
      },
    ],
    fixes: [
      {
        title: "Trade fleeces recounted",
        text: "The biggest trade fleeces story in History Corner missed a week of points in some trades and left out a 2022 deal between Isaiah and Jonathan. The numbers and the order are right now.",
      },
    ],
  },
  {
    version: "1.4.0",
    date: "2026-12-31",
    features: [
      {
        title: "Record alerts and Record watch",
        text: "With notifications on, you'll hear when one of your players or your team gets close to a league record, and everyone hears when one falls. Record watch at the top of History Corner on the League tab shows who's chasing the season records and how many points they need.",
      },
      {
        title: "Every manager by the numbers",
        text: "Each manager's page under Managers on the League tab now has his career luck, how good his lineups are, and the points he's left on the bench, all ranked against the league. It also has his best week and season by a starter, his best pickup, and his worst benching.",
      },
      {
        title: "Rivalries go player by player",
        text: "Pick two managers in Rivalries on the League tab to see the best performances in their games, who got left on the bench, and the games somebody lost with his own lineup. Tap any meeting to see both lineups.",
      },
      {
        title: "All-time awards",
        text: "Superlatives, under News, now has all-time awards below this season's: the luckiest manager, the best lineups, the laziest manager, the worst waiver pickup, and more. There's no voting on these; every season since 2022 picked them.",
      },
    ],
    changes: [
      {
        title: "Past matchups open like the rest of the app",
        text: "In Previous Seasons, tap a game under Weeks and it opens the same matchup window as this season's games, with both lineups side by side. Tap a player's points to see how he got them, using that year's scoring.",
      },
    ],
    fixes: [
      {
        title: "Players on the right teams in Previous Seasons",
        text: "Past seasons showed the NFL team each player is on now. Every player now has the team he was on that week, so Kenneth Walker III is a Seahawk again in 2023.",
      },
    ],
  },
  {
    version: "1.3.12",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "Five new History Corner stories",
        text: "History Corner on the League tab now covers the luckiest and unluckiest managers, who sets the best lineups, the worst benchings ever, the best pickups ever and who let them go, and a record book for players at every position. They use every lineup from 2022 through Week 16 of this season.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.3.11",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "Previous Seasons goes back to 2022",
        text: "Previous Seasons on the League tab now has 2024, 2023, and 2022 along with 2025, each with its own recap, draft, trades, and every lineup from every week. Every season also has new sections: Stats ranks the managers in more than 30 ways, like luck and points left on the bench; Records has the best and worst of everything; Players has every player's game log; and Moves has every pickup and drop. All-time puts 2022 to 2025 together.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.3.10",
    date: "2026-12-31",
    features: [
      {
        title: "Install the app on Android",
        text: "On an Android phone, a Get the league app card with an Install button now comes up at the bottom of the page. One tap puts the league on your home screen like a real app, with its own icon and no browser bars. Dismiss it and it won't come back; you can still install it later from Chrome's menu.",
      },
    ],
    changes: [
      {
        title: "Shorter name on your home screen",
        text: "The league app's name under its icon on your home screen is now Live Racist, short enough that your phone doesn't cut it off. If you already added it, your phone may keep the old name until you add it again.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.3.9",
    date: "2026-12-30",
    features: [],
    changes: [
      {
        title: "NFL team colors and logos",
        text: "Every NFL team in Edit profile's Colors, under NFL teams, now fills the header with the team's main color and a thick stripe of its second color, and tints the page and cards with the team's color. Buttons use the team's brightest color, so the Bears get orange, the Seahawks action green and the Patriots red, and in dark mode reds and blues stay bright instead of fading. The team's logo takes the football's place next to the league's name, and each team in the list shows its logo and header, so they're easy to tell apart.",
      },
    ],
    fixes: [
      {
        title: "The page goes to your player",
        text: "When one of your players joins your team, is ruled out, is cleared to play or comes off IR, the page now scrolls to his row so you see it play, even if he's on your bench. If it happens while the app is in the background, it waits and plays when you come back to it.",
      },
    ],
  },
  {
    version: "1.3.8",
    date: "2026-12-30",
    features: [
      {
        title: "Previous Seasons",
        text: "League has a new Previous Seasons box, starting with 2025. It has a recap, the final standings, the best players and biggest weeks, the draft, and the trades. Pick any week and open a game to see who everyone started and sat, with every player's points and stats.",
      },
      {
        title: "New players arrive on their rows",
        text: "When a player joins your team, his row in your matchup and on My Team plays an arrival with its own sound: a moving truck backs in for a waiver claim or a pickup, and a Schefter alert buzzes for a player you traded for. If he joined while you were away, it plays the next time you open the app.",
      },
    ],
    changes: [
      {
        title: "Trades are easier to read",
        text: "Each trade on the Trades tab shows your side first, set apart: what you get and what you give. An open offer says in one line whose turn it is and who has already accepted, and when it expires if nobody answers. The commissioner's button on a trade waiting for review now says Veto.",
        only: "Beta",
      },
      {
        title: "Waivers tab is easier to follow",
        text: "Each of your claims now says when it settles. Players you've claimed are only listed under Your claims, not again under On waivers now. For two days after your claims settle, a Last waivers box at the top shows what you won, who beat you and for how much, and why any failed.",
        only: "Beta",
      },
    ],
    fixes: [
      {
        title: "Tab bar stays at the bottom",
        text: "On a phone, the tab bar at the bottom could float up the screen and move around as you scrolled until you reopened the app. It now stays on the bottom edge, and double-tapping the page no longer zooms in.",
      },
    ],
  },
  {
    version: "1.3.7",
    date: "2026-12-30",
    features: [],
    changes: [
      {
        title: "Add and Claim buttons filled in",
        text: "The Add and Claim buttons in Players are filled in instead of an outline. On the league site they stay greyed out, since adds are made on Yahoo.",
      },
      {
        title: "Players loads faster",
        text: "The season stats in Players now load in the background when you open the app, so they're usually already there when you get to the tab instead of filling in a second later.",
      },
    ],
    fixes: [
      {
        title: "Players you've claimed",
        text: "Once your waiver claim is in on a player, his button in Players and on his player card says Claimed instead of offering another claim. Change your bid on the Waivers tab.",
        only: "Beta",
      },
    ],
  },
  {
    version: "1.3.6",
    date: "2026-12-30",
    features: [
      {
        title: "Games just for fun",
        text: "Jonathan, lanny, Isaiah and Raymond already have their final places, so instead of sitting out Week 17 they were drawn at random into two games: Isaiah vs Jonathan and Raymond vs lanny. They're in Matchups marked \"Just for fun\", with live scores, touchdown alerts and everything else a game gets, but they don't count for records or the brackets.",
        only: "League site",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    version: "1.3.5",
    date: "2026-12-30",
    features: [
      {
        title: "Injury news on the rows",
        text: "When ESPN rules a player Out, clears a Questionable or Doubtful player to play, or takes one off injured reserve, his row in My Team and on the matchup plays it: an ambulance tearing across for Out, a green CLEARED stamp, or a spotlight entrance coming off IR. It plays as the injury report changes with the app open, and when you open it after a change since your last visit.",
      },
      {
        title: "Good to go and off IR alerts",
        text: "With notifications on, you're now told when one of your starters listed Questionable or Doubtful is cleared to play before his game, and when anyone on your roster comes off injured reserve. Each has its own sound.",
        only: "League site",
      },
    ],
    changes: [
      {
        title: "Ruled Out sound",
        text: "The alert for a starter ruled Out has a new sound.",
        only: "League site",
      },
    ],
    fixes: [],
  },
  {
    version: "1.3.4",
    date: "2026-12-30",
    features: [],
    changes: [],
    fixes: [
      {
        title: "Notifications fit on your phone",
        text: "Touchdown, mistake, long play, game decided and final score notifications were often too long for a phone to show, so the roast at the end got cut off. They're shorter now and the roast always fits. A week's top or lowest score also no longer says so twice.",
      },
    ],
  },
  {
    version: "1.3.3",
    date: "2026-12-30",
    features: [],
    changes: [
      {
        title: "Edit your chat messages",
        text: "In the League Chat, tap the pencil on one of your own messages to change what it says. Press Enter or Save to keep it, or Escape or Cancel to leave it. An edited message shows “(edited)” after it: tap that to see what it said before each edit. Anyone you newly @-name in an edit gets told.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.3.2",
    date: "2026-12-30",
    features: [],
    changes: [],
    fixes: [
      {
        title: "Release note reactions in the chat",
        text: "Reacting to a note here now posts it in the League Chat too, like every other reaction (“Isaiah loves the Schedule Swap release note”). Changing your reaction updates it there, and taking it back removes it.",
      },
    ],
  },
  {
    version: "1.3.1",
    date: "2026-12-30",
    features: [
      {
        title: "Schedule Swap",
        text: "A new Schedule Swap page under League shows what any team's record would have been with someone else's schedule: their own score each week, against the other team's opponents. At the top are the most extreme cases: the swap that helps a team most, the one that hurts a team worst, and the easiest and toughest schedules. Pick a manager and a schedule to see the record and every week's game, or tap any record in the grid of every team against every schedule. React to a swap in the League Chat, or copy it with a link to paste anywhere.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    version: "1.3.0",
    date: "2026-12-29",
    features: [
      {
        title: "Edit profile",
        text: "Tap your picture at the top right and pick Edit profile. Upload a picture of yourself, which then shows next to your name all over the site, and turn notifications on or off or send a test. You can also pick light or dark mode or another colorway, reset your password with your current one, and log out. Those settings moved there from the menu and the Colors button.",
      },
      {
        title: "NFL team colors",
        text: "Every NFL team now has a light and a dark colorway. In Edit profile, under Colors, tap NFL teams, pick Light or Dark, then your team.",
      },
    ],
    changes: [
      {
        title: "Sounds",
        text: "The switch for the site's sounds is gone from the menu. The soundbites for touchdowns, wins, trades and the rest always play while the site is open.",
      },
      {
        title: "isaiahofalt.com link",
        text: "The link to isaiahofalt.com is gone from the menu, the top of the page and the bottom of the page.",
        only: "League site",
      },
    ],
    fixes: [
      {
        title: "Suggestion Box label",
        text: "Typing in the Suggestion Box no longer pushes the “Your suggestion” label up into the box's border, where the line ran through it. The label now sits above the box.",
      },
    ],
  },
  {
    version: "1.2.6",
    date: "2026-12-29",
    features: [],
    changes: [],
    fixes: [
      {
        title: "Links to the standings",
        text: "The Standings and the Most Points race were missing the copy link button other sections have. Tap it at the top right of either one, and the link opens the app right there.",
      },
    ],
  },
  {
    version: "1.2.5",
    date: "2026-12-28",
    features: [],
    changes: [],
    fixes: [
      {
        title: "Weeks 1 to 5 lineups",
        text: "The Weekly Report and Matchups now have Weeks 1 through 5 too: every team's starters, bench and IR, with each player's points and the stats behind them. Tap a Week 1 to 5 game in Matchups to see both lineups.",
      },
      {
        title: "Week 1 to 5 scores",
        text: "Thirteen Week 1 to 5 scores now match Yahoo's corrected ones, where a missed field goal from 50 yards or more costs 1 point instead of 2. Points for and the Most Points Race went up by 1 to 4 for Daniel, lanny, Raymond, Ethan, Chris and Jonathan. No game's winner changed.",
      },
      {
        title: "Trade and pickup points",
        text: "Track Trades and the Waiver Wire now count Weeks 1 to 5 from those lineups. Two numbers changed: Ray leads his trade with Nicholas 157.9 to 101.7 (Kenyon Sadiq's Week 5 fumble counts), and Will Reichard's points for Zachary are 1 lower.",
      },
      {
        title: "Weekly Report weeks",
        text: "The week buttons on the Weekly Report wrap onto more lines, so every week fits on a phone.",
      },
    ],
  },
  {
    version: "1.2.4",
    date: "2026-12-28",
    features: [],
    changes: [
      {
        title: "Commissioner announcements",
        text: "The commissioner can now message the whole league. An announcement shows at the top of every page until you close it, stays in the bell and League Chat, and sends a push notification if you have them on.",
      },
    ],
    fixes: [
      {
        title: "Updates load by themselves",
        text: "You no longer have to close the app to get the newest version. It updates when you come back to it. If you're in the middle of something, it leaves an “Update ready” note to tap instead.",
      },
    ],
  },
  {
    version: "1.2.3",
    date: "2026-12-28",
    features: [],
    changes: [],
    fixes: [
      {
        title: "Missing notifications",
        text: "You now get a push notification when someone writes on one of your trades, and when a stat correction hits a player in your matchup. Both are in the bell too, and tapping either one takes you to it.",
        only: "Beta",
      },
    ],
  },
  {
    version: "1.2.2",
    date: "2026-12-28",
    features: [],
    changes: [
      {
        title: "Matchups in the playoffs",
        text: "During the playoffs, the Matchups button opens the Playoffs bracket. In each week's list of games, the playoff games come first, then the Toilet Bowl, then the rest.",
      },
    ],
    fixes: [
      {
        title: "Your matchup popping up",
        text: "Your game now opens by itself only when you first open the app, or when you tap a notification about your matchup. It no longer pops up every time you go back to Matchups, or after a notification about something else.",
      },
      {
        title: "Week on Release Notes",
        text: "The Release Notes page no longer shows this week's name at the top.",
      },
    ],
  },
  {
    version: "1.2.1",
    date: "2026-12-28",
    features: [],
    changes: [
      {
        title: "League name goes to My Team",
        text: "Tap “Live Defined = Live Racist” in the top left, from any page, to go straight to My Team.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.2.0",
    date: "2026-12-28",
    features: [
      {
        title: "Everything in the bell",
        text: "The bell at the top now keeps release notes you missed. On the beta it also has stat corrections, commissioner changes and side bets. Tap anything in it, new or old, to go straight to it.",
      },
      {
        title: "Big plays on your matchup",
        text: "A 50+ yard touchdown or a pick-six sets the player's row on fire, and a 50+ yard field goal sails through the uprights to fireworks, each with its own meme sound. If the other team scores while you're watching your matchup, that player's row goes dark. On the league site, a 50+ yard field goal by one of your starters also sends you a notification.",
      },
      {
        title: "Game decided",
        text: "You get a notification as soon as your game is locked up or out of reach, roast included. It plays across your starters on the matchup, when it comes in or when you tap it.",
        only: "League site",
      },
      {
        title: "End of the week",
        text: "Winning the title, losing the Toilet Bowl, and the week's top and lowest scores each get their own notification and meme sound. Tapping a top or lowest score opens that week's matchup and plays across your starters.",
        only: "League site",
      },
      {
        title: "Starter ruled out",
        text: "If one of your starters is ruled out before his game, you get a notification with a meme sound and a breaking-news bar, so you can fix your lineup in time.",
        only: "League site",
      },
      {
        title: "React to release notes",
        text: "Leave a reaction on anything in the release notes, from the same emoji as the chat, and see everyone else's. Tap the smiley under a note, in the pop-up or on the Release Notes page.",
      },
    ],
    changes: [
      {
        title: "Chat mentions",
        text: "When someone mentions you in the chat, the notification has its own sound.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.1.0",
    date: "2026-12-28",
    features: [],
    changes: [
      {
        title: "Release notes pop-up",
        text: "You can now click through every release you missed, one at a time. If you open the app from a notification, the pop-up stays out of your way and leaves a small note to tap.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.0.1",
    date: "2026-12-28",
    features: [],
    changes: [],
    fixes: [
      {
        title: "Action log gaps",
        text: "The action log was missing some things. It now has final scores and stat corrections, kickoff times on lineup changes, league-wide commissioner changes, refused side bets, and logins and password changes on your account.",
        only: "Beta",
      },
      {
        title: "Waiver record line",
        text: "The line in Transactions that proves each waiver run's record now goes at the top. It was being added at the very bottom.",
        only: "Beta",
      },
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-28",
    features: [
      {
        title: "Action log",
        text: "A complete, timestamped record of everything you do: lineup changes, adds and drops, waiver claims and bids, trade offers and answers, FAAB and side bets. It's kept to settle league disputes. Find it on the League tab, under League office.",
        only: "Beta",
      },
      {
        title: "Release notes",
        text: "New features and bug fixes now pop up here when you open the app. Every past release is on the League tab, under Release Notes.",
      },
    ],
    changes: [],
    fixes: [],
  },
];

/** Second Season (SS Beta), newest first. */
export const secondReleases: readonly Release[] = [
  {
    version: "1.4.11",
    date: "2027-01-01",
    features: [
      {
        title: "Matchup of the Week: Zachary vs. Noah",
        text: "One Wild Card game gets the big-game treatment: brother against brother. It has its own poster at the top of the Bracket page, its card stands out in the bracket, and the first time you open it a one-minute movie plays, with a narrator and music. Watch it again with Replay intro in its window, or send it to someone with Copy intro link.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    version: "1.4.10",
    date: "2026-12-31",
    features: [
      {
        title: "Share the finals intros",
        text: "Once the Championship is set, its window has a Copy intro link button next to Replay intro. Paste it anywhere: whoever opens it taps play and the intro starts right away.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    version: "1.4.9",
    date: "2026-12-31",
    features: [
      {
        title: "The final's intro has sound",
        text: "Once the final is set, its intro plays with war drums and a roaring crowd. The speaker button in the corner turns the sound off, and it stays off on that device.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    version: "1.4.8",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "Replay the final's intro",
        text: "Once the final is set, its window has a Replay intro button under the title, so you can watch the intro as often as you like.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.4.7",
    date: "2026-12-31",
    features: [
      {
        title: "Championship Weekend",
        text: "Once both finalists are known, the Playoffs page opens with a poster for the Second Season final and a countdown to kickoff, and the final game stands out in gold. Open it and a short intro plays the first time each visit. After it comes its own look, with trophy odds, a tale of the tape, and a celebration for the champion.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    version: "1.4.6",
    date: "2026-12-31",
    features: [
      {
        title: "Lineup check",
        text: "With notifications on, 2 hours before each game day's first kickoff you'll get one note listing everything wrong with your lineup: an empty spot, or a starter who's Out, on a bye, or whose team is out of the playoffs. Tap it and those rows on My Team light up. If your lineup's fine, you won't hear a thing.",
      },
    ],
    changes: [
      {
        title: "New trade sounds",
        text: "A withdrawn offer, an expired one and a trade waiting on you to make room now have their own meme sounds, and withdrawn and expired offers have new banners. The commissioner's alert that a trade needs his review comes in quietly.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.4.5",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "The worst drops ever, and the best players nobody had",
        text: "History Corner has two new stories: the worst drops since 2022, with who has given away the most points, and the best seasons and weeks by players on nobody's team. Each manager's page now shows his worst drop under By the numbers, Superlatives has two new all-time awards, and every season in Previous Seasons mentions its own.",
      },
    ],
    fixes: [
      {
        title: "Week 16 scores match Yahoo again",
        text: "Two scores changed on Yahoo after Week 16 ended: Matthew's is now 100.06 and Daniel's is 103.68. Both still won. The recaps and records under News and League have the new numbers.",
      },
      {
        title: "This season's drops count every week",
        text: "The Waiver Wire page's drops left out some weeks a player spent on nobody's team. The worst drops of the season and the points given away now count all of them, so most totals went up, and Baker Mayfield, Kirk Cousins and Justin Herbert joined the list.",
      },
    ],
  },
  {
    version: "1.4.4",
    date: "2026-12-31",
    features: [
      {
        title: "Polls in the league chat",
        text: "The commissioner can start a poll from the button beside the chat box: a question with up to 6 choices. Everyone gets a notification, taps a choice to vote, and can change or take back their vote until he closes it. Everyone sees who voted for what.",
      },
    ],
    changes: [
      {
        title: "Trade alerts",
        text: "With notifications on, you'll hear when your trade goes through after the veto window or the commissioner approves it early, when it falls through, and when an offer to you is withdrawn or expires, each with its own sound and animation. The commissioner hears when a trade is waiting for his review, and the bell shows all of it too.",
      },
      {
        title: "A day to make room for a trade",
        text: "If you run out of roster spots before an accepted trade goes through, you now get a day to drop someone instead of the trade falling through. The trade shows a Make room button on the Trades page, and the bell tells you how long you have.",
      },
      {
        title: "Countered, Expired and Cancelled",
        text: "Trade history now says Countered for an offer answered with a counter-offer, and Expired or Cancelled for one that closed on its own. Offers that didn't go through leave the list after 30 days; trades that went through stay.",
      },
      {
        title: "Release notes take one line in the bell",
        text: "The bell keeps only the newest release, with a count of the earlier ones, so release notes don't bury your trades and claims. All of them are still under Release Notes on the League tab.",
      },
    ],
    fixes: [
      {
        title: "Offers that can't go through close right away",
        text: "An offer with a player who has since left his team now closes as soon as he's gone, saying who, instead of staying open until someone tries to accept it.",
      },
      {
        title: "The trade rules",
        text: "The Trades page and the rules on the League tab said a trade goes through as soon as it's accepted. They now say what really happens: the commissioner has 48 hours to veto it first, and there's no trade deadline.",
      },
    ],
  },
  {
    version: "1.4.3",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "Every player's full history",
        text: "Open any player and tap History to see everything that's happened to him this season: who drafted him and with which pick, then every pickup, drop and trade, with what was paid on waivers. It used to list only the notable moves.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.4.2",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "An IR spot",
        text: "My Team now has one IR spot for a player listed as Out or on injured reserve. He doesn't count against your 7 and doesn't score there, and a player on IR at the keep-7 deadline is kept along with your 7. You can also put a waiver claim or an add straight into it.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.4.1",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "The best and worst traders ever",
        text: "Track Trades, under News, has a new story ranking every manager's trades since 2022: the points he gained or lost, his record, and the games his trades won or cost him. The write-ups on all eight of this season's trades are refreshed too, with where each one stands going into Week 17.",
      },
    ],
    fixes: [
      {
        title: "Trade fleeces recounted",
        text: "The biggest trade fleeces story in History Corner missed a week of points in some trades and left out a 2022 deal between Isaiah and Jonathan. The numbers and the order are right now.",
      },
    ],
  },
  {
    version: "1.4.0",
    date: "2026-12-31",
    features: [
      {
        title: "Record watch",
        text: "Record watch at the top of History Corner on the League tab shows who's chasing the league's season records this year, the ones that already fell, and how many points everyone else needs.",
      },
      {
        title: "Every manager by the numbers",
        text: "Each manager's page under Managers on the League tab now has his career luck, how good his lineups are, and the points he's left on the bench, all ranked against the league. It also has his best week and season by a starter, his best pickup, and his worst benching.",
      },
      {
        title: "Rivalries go player by player",
        text: "Pick two managers in Rivalries on the League tab to see the best performances in their games, who got left on the bench, and the games somebody lost with his own lineup. Tap any meeting to see both lineups.",
      },
      {
        title: "All-time awards",
        text: "Superlatives, under News, now has all-time awards below this season's: the luckiest manager, the best lineups, the laziest manager, the worst waiver pickup, and more. There's no voting on these; every season since 2022 picked them.",
      },
    ],
    changes: [
      {
        title: "Past matchups open like the rest of the app",
        text: "In Previous Seasons, tap a game under Weeks and it opens the same matchup window as this season's games, with both lineups side by side. Tap a player's points to see how he got them, using that year's scoring.",
      },
    ],
    fixes: [
      {
        title: "Players on the right teams in Previous Seasons",
        text: "Past seasons showed the NFL team each player is on now. Every player now has the team he was on that week, so Kenneth Walker III is a Seahawk again in 2023.",
      },
    ],
  },
  {
    version: "1.3.10",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "Five new History Corner stories",
        text: "History Corner on the League tab now covers the luckiest and unluckiest managers, who sets the best lineups, the worst benchings ever, the best pickups ever and who let them go, and a record book for players at every position. They use every lineup from 2022 through Week 16 of this season.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.3.9",
    date: "2026-12-31",
    features: [],
    changes: [
      {
        title: "Previous Seasons goes back to 2022",
        text: "Previous Seasons on the League tab now has 2024, 2023, and 2022 along with 2025, each with its own recap, draft, trades, and every lineup from every week. Every season also has new sections: Stats ranks the managers in more than 30 ways, like luck and points left on the bench; Records has the best and worst of everything; Players has every player's game log; and Moves has every pickup and drop. All-time puts 2022 to 2025 together.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.3.8",
    date: "2026-12-31",
    features: [
      {
        title: "Install the app on Android",
        text: "On an Android phone, a Get the league app card with an Install button now comes up at the bottom of the page. One tap puts the league on your home screen like a real app, with its own icon and no browser bars. Dismiss it and it won't come back; you can still install it later from Chrome's menu.",
      },
    ],
    changes: [
      {
        title: "Shorter name on your home screen",
        text: "The league app's name under its icon on your home screen is now Live Racist, short enough that your phone doesn't cut it off. If you already added it, your phone may keep the old name until you add it again.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.3.7",
    date: "2026-12-30",
    features: [],
    changes: [
      {
        title: "NFL team colors and logos",
        text: "Every NFL team in Edit profile's Colors, under NFL teams, now fills the header with the team's main color and a thick stripe of its second color, and tints the page and cards with the team's color. Buttons use the team's brightest color, so the Bears get orange, the Seahawks action green and the Patriots red, and in dark mode reds and blues stay bright instead of fading. The team's logo takes the football's place next to the league's name, and each team in the list shows its logo and header, so they're easy to tell apart.",
      },
    ],
    fixes: [
      {
        title: "The page goes to your player",
        text: "When one of your players joins your team, is ruled out, is cleared to play or comes off IR, the page now scrolls to his row so you see it play, even if he's on your bench. If it happens while the app is in the background, it waits and plays when you come back to it.",
      },
    ],
  },
  {
    version: "1.3.6",
    date: "2026-12-30",
    features: [
      {
        title: "Previous Seasons",
        text: "League has a new Previous Seasons box, starting with 2025. It has a recap, the final standings, the best players and biggest weeks, the draft, and the trades. Pick any week and open a game to see who everyone started and sat, with every player's points and stats.",
      },
      {
        title: "New players arrive on their rows",
        text: "When a player joins your team, his row in your matchup and on My Team plays an arrival with its own sound: a moving truck backs in for a waiver claim or a pickup, and a Schefter alert buzzes for a player you traded for. Tapping a waiver or trade notification now opens your matchup and plays it there, after the trade's IT'S A DEAL! screen.",
      },
    ],
    changes: [
      {
        title: "Trades",
        text: "Trades follow the same rules as the beta's: once everyone accepts, the commissioner has 48 hours to veto it before it goes through, or can approve it right away. Each trade on the Trades tab now shows your side first, set apart: what you get and what you give. An open offer says in one line whose turn it is and who has already accepted, and when it expires if nobody answers.",
      },
      {
        title: "Waivers tab is easier to follow",
        text: "Each of your claims now says when it settles. Players you've claimed are only listed under Your claims, not again under On waivers now. For two days after your claims settle, a Last waivers box at the top shows what you won, who beat you and for how much, and why any failed.",
      },
    ],
    fixes: [
      {
        title: "Tab bar stays at the bottom",
        text: "On a phone, the tab bar at the bottom could float up the screen and move around as you scrolled until you reopened the app. It now stays on the bottom edge, and double-tapping the page no longer zooms in.",
      },
    ],
  },
  {
    version: "1.3.5",
    date: "2026-12-30",
    features: [],
    changes: [
      {
        title: "Add and Claim buttons filled in",
        text: "The Add and Claim buttons in Players are filled in instead of an outline.",
      },
      {
        title: "Players loads faster",
        text: "The season stats in Players now load in the background when you open the app, so they're usually already there when you get to the tab instead of filling in a second later.",
      },
    ],
    fixes: [
      {
        title: "Players you've claimed",
        text: "Once your waiver claim is in on a player, his button in Players and on his player card says Claimed instead of offering another claim. Change your bid on the Waivers tab.",
      },
    ],
  },
  {
    version: "1.3.4",
    date: "2026-12-30",
    features: [
      {
        title: "Injury news on the rows",
        text: "When ESPN rules a player Out, clears a Questionable or Doubtful player to play, or takes one off injured reserve, his row in My Team and on the matchup plays it: an ambulance tearing across for Out, a green CLEARED stamp, or a spotlight entrance coming off IR. It plays as the injury report changes with the app open, and when you open it after a change since your last visit.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    version: "1.3.3",
    date: "2026-12-30",
    features: [],
    changes: [],
    fixes: [
      {
        title: "Notifications fit on your phone",
        text: "Touchdown, mistake, long play and game decided notifications were often too long for a phone to show, so the roast at the end got cut off. They're shorter now and the roast always fits.",
      },
    ],
  },
  {
    version: "1.3.2",
    date: "2026-12-30",
    features: [],
    changes: [
      {
        title: "Edit your chat messages",
        text: "In the League Chat, tap the pencil on one of your own messages to change what it says. Press Enter or Save to keep it, or Escape or Cancel to leave it. An edited message shows “(edited)” after it: tap that to see what it said before each edit. Anyone you newly @-name in an edit gets told.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.3.1",
    date: "2026-12-30",
    features: [],
    changes: [],
    fixes: [
      {
        title: "Release note reactions in the chat",
        text: "Reacting to a note here now posts it in the League Chat too, like every other reaction (“Isaiah loves the Schedule Swap release note”). Changing your reaction updates it there, and taking it back removes it.",
      },
    ],
  },
  {
    version: "1.3.0",
    date: "2026-12-29",
    features: [
      {
        title: "Edit profile",
        text: "Tap your picture at the top right and pick Edit profile. Upload a picture of yourself, which then shows next to your name all over the site, and turn notifications on or off or send a test. You can also pick light or dark mode or another colorway, reset your password with your current one, and log out. Those settings moved there from the menu and the Colors button.",
      },
      {
        title: "NFL team colors",
        text: "Every NFL team now has a light and a dark colorway. In Edit profile, under Colors, tap NFL teams, pick Light or Dark, then your team.",
      },
    ],
    changes: [
      {
        title: "Sounds",
        text: "The switch for the site's sounds is gone from the menu. The soundbites for touchdowns, wins, trades and the rest always play while the site is open.",
      },
    ],
    fixes: [
      {
        title: "Suggestion Box label",
        text: "Typing in the Suggestion Box no longer pushes the “Your suggestion” label up into the box's border, where the line ran through it. The label now sits above the box.",
      },
    ],
  },
  {
    version: "1.2.4",
    date: "2026-12-28",
    features: [],
    changes: [
      {
        title: "Commissioner announcements",
        text: "The commissioner can now message the whole league. An announcement shows at the top of every page until you close it, stays in the bell and League Chat, and sends a push notification if you have them on.",
      },
    ],
    fixes: [
      {
        title: "Updates load by themselves",
        text: "You no longer have to close the app to get the newest version. It updates when you come back to it. If you're in the middle of something, it leaves an “Update ready” note to tap instead.",
      },
    ],
  },
  {
    version: "1.2.3",
    date: "2026-12-28",
    features: [],
    changes: [],
    fixes: [
      {
        title: "Missing notifications",
        text: "You now get a push notification when someone writes on one of your trades, and when a stat correction hits a player in your matchup. Both are in the bell too, and tapping either one takes you to it.",
      },
    ],
  },
  {
    version: "1.2.2",
    date: "2026-12-28",
    features: [],
    changes: [],
    fixes: [
      {
        title: "Your matchup popping up",
        text: "Your game now opens by itself only when you first open the app, or when you tap a notification about your matchup. It no longer pops up every time you go back to Matchups, or after a notification about something else.",
      },
      {
        title: "Week on Release Notes",
        text: "The Release Notes page no longer shows the round's name at the top.",
      },
    ],
  },
  {
    version: "1.2.1",
    date: "2026-12-28",
    features: [],
    changes: [
      {
        title: "League name goes to My Team",
        text: "Tap “Live Defined = Live Racist” in the top left, from any page, to go straight to My Team.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.2.0",
    date: "2026-12-28",
    features: [
      {
        title: "Everything in the bell",
        text: "The bell at the top now also has side bets, stat corrections, commissioner changes and release notes you missed. Tap anything in it, new or old, to go straight to it.",
      },
      {
        title: "Trade accepted",
        text: "When everyone has said yes to your trade, you get a notification with a roast about whoever said yes last. It takes over the screen with a handshake and a meme sound. Tap it, or its spot in the bell, to see the whole trade.",
      },
      {
        title: "Big plays on your matchup",
        text: "A 50+ yard touchdown or a pick-six sets the player's row on fire, and a 50+ yard field goal sails through the uprights to fireworks, each with its own meme sound. If the other team scores while you're watching your matchup, that player's row goes dark. A 50+ yard field goal by one of your starters also sends you a notification.",
      },
      {
        title: "Game decided",
        text: "You get a notification as soon as your game is locked up or out of reach, roast included. It plays across your starters on the matchup, when it comes in or when you tap it.",
      },
      {
        title: "React to release notes",
        text: "Leave a reaction on anything in the release notes, from the same emoji as the chat, and see everyone else's. Tap the smiley under a note, in the pop-up or on the Release Notes page.",
      },
    ],
    changes: [
      {
        title: "Trade and waiver notifications",
        text: "Trade offers, turned-down offers, vetoes and waiver results each have their own meme sound and a breaking-news bar across the top of the page. Tapping one opens that trade or your waiver report. Chat mentions have their own sound too.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.1.0",
    date: "2026-12-28",
    features: [],
    changes: [
      {
        title: "Release notes pop-up",
        text: "You can now click through every release you missed, one at a time. If you open the app from a notification, the pop-up stays out of your way and leaves a small note to tap.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.0.1",
    date: "2026-12-28",
    features: [],
    changes: [],
    fixes: [
      {
        title: "Action log gaps",
        text: "The action log was missing some things. It now has final scores and stat corrections, kickoff times on lineup changes, league-wide commissioner changes, refused side bets, and logins and password changes on your account.",
      },
      {
        title: "Waiver record line",
        text: "The line in Transactions that proves each waiver run's record now goes at the top. It was being added at the very bottom.",
      },
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-28",
    features: [
      {
        title: "Action log",
        text: "A complete, timestamped record of everything you do: lineup changes, adds and drops, waiver claims and bids, trade offers and answers, FAAB and side bets. It's kept to settle league disputes. Find it on the League tab, under League office.",
      },
      {
        title: "Release notes",
        text: "New features and bug fixes for Second Season now pop up here when you open it. Every past release is on the League tab, under Release Notes.",
      },
    ],
    changes: [],
    fixes: [],
  },
];
