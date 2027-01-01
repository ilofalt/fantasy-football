import { hashOf, pickFitting } from "./roasts";

// The roast at the end of the notifications that aren't touchdowns, mistakes or results (moments.ts): trades,
// waivers, a starter ruled Out or cleared to play, a player off IR, a game decided early, the title game, the
// Toilet Bowl, the week's best and worst scores, a bye, and the lineup check. Each line is about one manager,
// named below; "_" is for anyone else. Same material as the other roasts, rotated (see the roast-material
// notes): no line about anyone's race or ethnicity.

export type Moment =
  /** A trade offer came in: about the manager who sent it. */
  | "tradeOffer"
  /** A trade was accepted: about the manager who said yes. */
  | "tradeAccepted"
  /** His offer was turned down: about him. */
  | "declined"
  /** The commissioner vetoed his trade: about him. */
  | "veto"
  /** His trade went through after its review: about him. */
  | "tradeDone"
  /** His trade fell through: about him. */
  | "tradeFailed"
  /** An offer to him was withdrawn: about the manager who withdrew it. */
  | "tradeWithdrawn"
  /** An offer ran out of time or hit the deadline: about the manager who never answered. */
  | "tradeExpired"
  /** A trade needs the commissioner's review: about the manager who offered it. */
  | "tradeReview"
  /** He has to drop someone for his trade to go through: about him. */
  | "tradeRoom"
  | "waiverWon"
  | "waiverLost"
  /** One of his starters was ruled Out. */
  | "out"
  /** One of his starters was Questionable or Doubtful and is cleared to play. */
  | "cleared"
  /** One of his players came off injured reserve. */
  | "activated"
  /** His game is decided and he won it: about the manager he beat. */
  | "clinched"
  /** His game is decided and he lost it. */
  | "dead"
  | "champ"
  | "toilet"
  /** The week's top score. */
  | "high"
  /** The week's lowest score. */
  | "low"
  | "bye"
  /** His lineup has something wrong before a game day (lineup-check.ts): about him. */
  | "lineupCheck";

type Lines = Record<string, string[]>;

const LINES: Record<Moment, Lines> = {
  tradeOffer: {
    Matthew: [
      "Matthew's offering. He's never committed to anything this fast.",
      "Matthew wants to make a deal. Check what's thick about it.",
    ],
    Ethan: [
      "Ethan sent an offer. Probably wants your chips too.",
      "Ethan's offering. Underwhelming, like his last PR.",
    ],
    Andrew: [
      "Andrew's offer. He's gambling, so you're the house.",
      "Andrew's pushing chips across the table. Count them.",
    ],
    Nicholas: [
      "It's from Nick, so it's probably atrocious.",
      "Nick's offer. The chatbot wrote it and nobody proofread it.",
      "Nick made an offer. Brace yourself.",
    ],
    Isaiah: [
      "The commissioner's offering. He had time, he doesn't work.",
      "Isaiah wants to deal. He built a whole site for this moment.",
    ],
    Raymond: ["Ray made an offer. Answer fast, he's leaving early.", "An offer from Ray. Paper tiger, paper deal."],
    Noah: ["Noah's offering. Says it's for the dynasty.", "Noah wants to trade. Ask Zachary first, he knows."],
    Zachary: [
      "Officer Zachary's offering. Anything you say can be used against you.",
      "Zachary wants to deal. Noah already said no.",
    ],
    Daniel: ["Danny's offering. Comes with a peptide, no extra charge.", "Danny's selling. Read the label."],
    Chris: [
      "The visionary GM has an offer. Brace for the complaining if you say no.",
      "Chris is offering. Allegedly he's at work right now.",
    ],
    Jonathan: ["Jon's offering. All PPR, nothing else.", "Jon wants a deal. Hopefully he's dressed for it."],
    lanny: ["lanny's offering. Check it's not a binder of Pokémon cards.", "lanny made an offer between vape hits."],
    _: ["Read the fine print.", "Somebody wants a deal."],
  },
  tradeAccepted: {
    Matthew: [
      "Matthew said yes faster than he's said yes to anything. Except a thick one.",
      "Matthew committed. To a trade. That's a first.",
    ],
    Ethan: ["Ethan accepted. He'll post it on IG like a 135 bench.", "Ethan took the deal. He'll want chips next."],
    Andrew: ["Andrew accepted. He'd bet on anything, so this proves nothing.", "Andrew hit accept like a slot pull."],
    Nicholas: [
      "Nick accepted one for once. Usually he's the one sending the atrocious ones.",
      "Nick said yes. The chatbot must have signed off.",
    ],
    Isaiah: ["Isaiah accepted. He's got all day to read trades: no job.", "Isaiah said yes between site updates."],
    Raymond: ["Ray accepted and left early, as usual.", "Ray signed it and ran off. He runs now."],
    Noah: ["Noah accepted. A dynasty move, he says.", "Noah said yes. Check he cleared it with Zach."],
    Zachary: [
      "Officer Zachary approved it. No ticket this time.",
      "Zach accepted. Noah's hearing about this at dinner.",
    ],
    Daniel: ["Danny accepted. Hope you didn't pay in peptides.", "Daniel said yes. Peptide-fueled decision making."],
    lanny: ["lanny accepted between vape hits.", "lanny took it. Beats another Pokémon card."],
    Chris: ["Chris accepted. He'll complain about it by Tuesday.", "The visionary GM has spoken: deal."],
    Jonathan: [
      "Jon accepted. Hopefully he's fully dressed for the handshake.",
      "Jon said yes. Now go work on that bench.",
    ],
    _: ["Deal done.", "Shake on it."],
  },
  declined: {
    Matthew: [
      "Rejected again, Matthew. You know the feeling.",
      "Turned down. Get used to it, Matt.",
      "No deal. Matthew strikes out again.",
    ],
    Ethan: [
      "Turned down. Like the bar you failed to lock out.",
      "Rejected, Ethan. Post it on IG, nobody will care there either.",
      "No deal. Go ask someone for chips instead.",
    ],
    Andrew: ["The house said no, Andrew.", "Bad beat, Andrew.", "Rejected. Andrew's used to losing money and offers."],
    Nicholas: [
      "Shocking: nobody wanted Nick's offer.",
      "Rejected. The chatbot is reconsidering its life.",
      "No deal, Nick. Try making a good one some time.",
    ],
    Isaiah: [
      "Rejected. The commissioner can't build his way out of that.",
      "Turned down. More time to code, Isaiah, you've got plenty.",
      "No deal. Unemployed and unwanted.",
    ],
    Raymond: [
      "Rejected, Ray. Go for a run about it.",
      "No deal. Fuck Ray.",
      "Turned down. You were leaving early anyway.",
    ],
    Noah: [
      "Rejected. The dynasty takes another hit.",
      "No deal, Noah. Zachary's laughing.",
      "Turned down. Rebuild continues.",
    ],
    Zachary: [
      "Request denied, officer.",
      "Rejected, Zachary. Noah heard about it already.",
      "No deal. Go write somebody a ticket.",
    ],
    Daniel: [
      "No sale, Danny.",
      "Rejected. Nobody's buying today, Danny.",
      "Turned down. Should've thrown in a free vial.",
    ],
    Chris: [
      "Turned down. The complaining starts now.",
      "Rejected, Chris. Too visionary for them.",
      "No deal. Chris is drafting a strongly worded message.",
    ],
    Jonathan: [
      "Rejected, Jon. Cover yourself.",
      "No deal. Your bench stays as weak as your bench press.",
      "Turned down. Too old for this, Jon.",
    ],
    lanny: [
      "Rejected. Worth less than a common card.",
      "No deal, lanny. Take a hit and move on.",
      "Turned down. Go reorganize your binder.",
    ],
    _: ["Rejected.", "No deal."],
  },
  veto: {
    Matthew: [
      "The commissioner stepped in, Matthew. Not the first time someone's stopped you.",
      "Vetoed. Matthew can't close anything.",
    ],
    Ethan: ["Vetoed. Spotter took the bar away, Ethan.", "Blocked. Your trade got as far as your squat."],
    Andrew: ["The house cancelled your bet, Andrew.", "Vetoed. Andrew's been cut off."],
    Nicholas: ["Vetoed. Even the commissioner can't watch Nick do this.", "Blocked. The chatbot needs a supervisor."],
    Isaiah: [
      "The commissioner vetoed the commissioner. Who's running this thing?",
      "Vetoed. Isaiah has the time to appeal.",
    ],
    Raymond: ["Vetoed. Ray's already gone home anyway.", "Blocked. Fuck Ray, officially."],
    Noah: ["Vetoed. The dynasty's under investigation.", "Blocked, Noah. Zachary's a cop, ask him how that works."],
    Zachary: ["Vetoed. The cop just got arrested.", "Blocked, officer. Internal affairs is on it."],
    Daniel: ["Vetoed. The FDA got involved, Danny.", "Blocked. Not approved for sale."],
    Chris: [
      "Vetoed. Go ahead, Chris, complain. You were going to anyway.",
      "Blocked. A visionary, ahead of what the league allows.",
    ],
    Jonathan: ["Vetoed. That trade was indecent, Jon.", "Blocked. Too exposed, even for you."],
    lanny: ["Vetoed. That card's a fake, lanny.", "Blocked. The trade got graded a 1."],
    _: ["Vetoed.", "The commissioner said no."],
  },
  tradeDone: {
    Matthew: ["It's official, Matthew. Longest you've committed to anything.", "Matthew finally closed one."],
    Ethan: ["Post it on IG, Ethan, the lifts aren't getting likes.", "Celebrate with someone else's chips, Ethan."],
    Andrew: ["Bet's settled, Andrew. For once the house paid you.", "Andrew's already eyeing the next table."],
    Nicholas: ["Somebody actually took a Nick trade.", "Screenshot it, Nick, it won't happen again."],
    Isaiah: ["Back to the code, Isaiah, the day's wide open.", "Unemployed, but productive."],
    Raymond: ["Ray had already left, so we signed for him.", "Ray's running a victory lap. Unfortunately."],
    Noah: ["The dynasty grows.", "Tell Zach, Noah, before he hears it at dinner."],
    Zachary: ["Case closed, officer.", "Noah's going to want a cut, Zach."],
    Daniel: ["Danny's celebrating with a peptide.", "No refunds, Danny, that's your line."],
    Chris: ["Nothing left to complain about, Chris. You'll find something.", "The visionary GM strikes again."],
    Jonathan: ["Now go bench something, Jon.", "Keep your clothes on for the celebration, Jon."],
    lanny: ["Add it to the binder, lanny.", "lanny's celebrating with a vape hit."],
    _: ["Done deal.", "It's official."],
  },
  tradeFailed: {
    Matthew: ["Fell through. Another one that didn't work out, Matthew.", "It fell apart, Matt. You know the pattern."],
    Ethan: ["Fell through, Ethan. Failed the lift at the top.", "No deal. Rack it and try again, Ethan."],
    Andrew: ["Fell through. Andrew's bet didn't cash.", "Busted, Andrew. The house wins again."],
    Nicholas: ["Fell through. Even the trades Nick gets don't work.", "It fell apart. The chatbot blames the user."],
    Isaiah: [
      "Fell through. Isaiah built the thing that stopped it.",
      "It fell apart. File a bug, Isaiah, you've got time.",
    ],
    Raymond: ["Fell through. Ray left before it could finish.", "It fell apart. Fuck Ray, as the rules say."],
    Noah: ["Fell through. The dynasty stalls.", "It fell apart, Noah. Blame Zach, everyone does."],
    Zachary: ["Fell through, officer. Evidence went missing.", "It fell apart. Zach couldn't make it stick."],
    Daniel: ["Fell through. Bad batch, Danny.", "It fell apart. The peptides didn't take."],
    Chris: [
      "Fell through. Go ahead, Chris, file the complaint.",
      "It fell apart. Even visionaries have off days, allegedly.",
    ],
    Jonathan: ["Fell through, Jon. Pulled up lame, like flag football.", "It fell apart. Wardrobe malfunction, Jon?"],
    lanny: ["Fell through. That card didn't pass grading, lanny.", "It fell apart. Back to the binder."],
    _: ["It fell through.", "No deal after all."],
  },
  tradeWithdrawn: {
    Matthew: ["Matthew backed out. Commitment issues, as usual.", "Matthew pulled it. He does that."],
    Ethan: ["Ethan pulled it. Couldn't lock it out.", "Ethan withdrew. Ran out of borrowed chips."],
    Andrew: ["Andrew pulled his chips off the table.", "Andrew withdrew. Must've found a better table."],
    Nicholas: ["Nick withdrew it. He did you a favor, honestly.", "Nick pulled it. The chatbot had second thoughts."],
    Isaiah: [
      "Isaiah pulled it. He'll rewrite it six times today.",
      "The commissioner withdrew. Busy shipping a release.",
    ],
    Raymond: ["Ray withdrew. He leaves everything early.", "Ray pulled it and went for a run."],
    Noah: ["Noah pulled it. Dynasty plans changed.", "Noah withdrew. Zach talked him out of it."],
    Zachary: ["Zach pulled it. Insufficient evidence.", "Officer Zachary dropped the charges."],
    Daniel: ["Danny pulled the product off the shelf.", "Danny withdrew. Recall notice."],
    Chris: ["Chris withdrew. He'll complain you didn't answer fast enough.", "The visionary GM reconsidered."],
    Jonathan: ["Jon pulled it. Covered up just in time.", "Jon withdrew. Back to deadlifts."],
    lanny: ["lanny pulled the card back.", "lanny withdrew between vape hits."],
    _: ["Offer's off the table.", "Never mind, apparently."],
  },
  tradeExpired: {
    Matthew: ["Matthew never answered. Ghosting is his thing.", "Matthew left it on read."],
    Ethan: ["Ethan never answered. Too busy posting his squat.", "Ethan left it on read, mid-set."],
    Andrew: ["Andrew never answered. He was at the casino.", "Andrew let it sit. Probably on a heater."],
    Nicholas: ["Nick never answered. The chatbot was down.", "Nick let it sit. Nobody's surprised."],
    Isaiah: [
      "Isaiah never answered. Too busy building the app.",
      "The commissioner let it sit. Unemployed, yet somehow busy.",
    ],
    Raymond: ["Ray never answered. He'd gone home early.", "Ray let it sit. Out on a run, probably."],
    Noah: ["Noah never answered. Dynasty guys think long term.", "Noah let it sit, waiting on Zach's opinion."],
    Zachary: ["Zach never answered. On patrol.", "Officer Zachary let it sit. Paperwork backlog."],
    Daniel: ["Danny never answered. Out of stock.", "Danny let it sit. Busy with customers."],
    Chris: ["Chris never answered. Allegedly he was at work.", "Chris let it sit. He'll complain it expired."],
    Jonathan: ["Jon never answered. Probably at flag football again.", "Jon let it sit. Deadlifting, as usual."],
    lanny: ["lanny never answered. Sorting the binder.", "lanny let it sit between vape hits."],
    _: ["Nobody answered.", "Time ran out."],
  },
  tradeReview: {
    Matthew: ["Matthew's deal. Check it's not all thick on one side.", "Matthew made a deal. Look it over."],
    Ethan: ["Ethan's deal. Spot it before it gets dropped.", "Check Ethan's numbers. He inflates his lifts."],
    Andrew: ["Andrew's bet. Make sure the house isn't getting robbed.", "Andrew's deal. Check for loaded dice."],
    Nicholas: ["Somebody said yes to a Nick trade. Check for collusion.", "Nick's deal got a yes. Investigate."],
    Isaiah: [
      "Your own trade, commissioner. Try to look impartial.",
      "It's yours. Approving your own deal looks great.",
    ],
    Raymond: ["Ray's deal. Review it before he leaves early.", "Ray's trade. Paper tiger, check the paper."],
    Noah: ["Noah's deal. Check Zach's not on the other side.", "Noah's trade. Brothers' deals get a closer look."],
    Zachary: ["Officer Zachary's deal. Who polices the police?", "Zach's trade. Check Noah isn't in on it."],
    Daniel: ["Danny's deal. Read the ingredients.", "Danny's trade. Check it's FDA approved."],
    Chris: ["Chris's deal. Approve it or hear about it.", "The visionary GM made a move. Review accordingly."],
    Jonathan: ["Jon's deal. Make sure it's decent.", "Jon's trade. Check it's fully covered."],
    lanny: ["lanny's deal. Check the card's not a fake.", "lanny's trade. Grade it before it goes through."],
    _: ["Check it over.", "Your call, commissioner."],
  },
  tradeRoom: {
    Matthew: ["Your roster's too thick, Matthew. Cut someone.", "Make room, Matt. Someone's got to go."],
    Ethan: ["Too much on the bar, Ethan. Strip a plate.", "Make room, Ethan. Cut weight."],
    Andrew: ["Cash out a chip, Andrew.", "Make room, Andrew. Fold a hand."],
    Nicholas: ["Make room, Nick. Ask the chatbot who to cut.", "Cut someone, Nick. Not the one the chatbot picks."],
    Isaiah: ["Make room, Isaiah. You've got all day to decide.", "Cut someone, commissioner. You wrote the rule."],
    Raymond: ["Make room, Ray, before you leave early.", "Cut someone, Ray. Run it off."],
    Noah: ["Make room, Noah. Dynasties trim the fat.", "Cut someone, Noah. Ask Zach for help."],
    Zachary: ["Make room, officer. Somebody's getting booked.", "Cut someone, Zach. Read him his rights."],
    Daniel: ["Make room, Danny. Clear the shelf.", "Cut someone, Danny. Discontinue a product."],
    Chris: ["Make room, Chris. Complain about it after.", "Cut someone, visionary. Allegedly you can."],
    Jonathan: ["Make room, Jon. Lose a layer.", "Cut someone, Jon. Like your bench, nobody'll notice."],
    lanny: ["Make room, lanny. Trade in a card.", "Cut someone, lanny. The binder's full."],
    _: ["Make room.", "Someone's got to go."],
  },
  waiverWon: {
    Matthew: [
      "Matthew finally landed one.",
      "Got him. Now commit, Matthew.",
      "Matthew's going home with someone for once.",
    ],
    Ethan: [
      "Paid with your own money for once, Ethan.",
      "Got him. Post it on IG.",
      "Ethan added weight. To the roster, not the bar.",
    ],
    Andrew: [
      "Andrew hit. Don't put it all back on the table.",
      "Got him. The house lost one.",
      "Andrew won a bet. Mark the calendar.",
    ],
    Nicholas: [
      "Got him, Nick. Didn't even have to trade for him.",
      "The chatbot got one right.",
      "Nick added a player. Still doesn't lift.",
    ],
    Isaiah: [
      "Got him. Isaiah had all day to put in that claim.",
      "The commissioner wins one. Suspicious.",
      "Isaiah added a player. Still under 200 pounds.",
    ],
    Raymond: [
      "Got him, Ray. Don't leave early with him.",
      "Ray got one. Run a victory lap, you run now.",
      "Ray added a player. He'll be gone by halftime.",
    ],
    Noah: ["Got him. Another long-term asset.", "Noah adds to the dynasty.", "Got him. Zachary wanted him, probably."],
    Zachary: ["Got him. Taken into custody.", "Officer Zachary made an arrest.", "Got him, Zachary. Noah's jealous."],
    Daniel: ["Got him. Results may vary.", "Danny closed a sale.", "Got him. Feed him the peptides."],
    Chris: [
      "Got him. Truly visionary, Chris.",
      "Chris added a player. He'll complain about him by Sunday.",
      "A masterstroke. Allegedly.",
    ],
    Jonathan: [
      "Got him, Jon. Hopefully he catches passes.",
      "Jon added depth. Unlike his bench press.",
      "Got him. Now put some clothes on.",
    ],
    lanny: ["Pulled a rare one, lanny.", "Got him. Into the binder.", "lanny caught one."],
    _: ["Got him.", "Claim won."],
  },
  waiverLost: {
    Matthew: [
      "Somebody else got him. Story of Matthew's life.",
      "Didn't get him. Matthew stays single.",
      "Outbid, Matthew. Again.",
    ],
    Ethan: [
      "Didn't get him. Should've borrowed someone else's money.",
      "Missed, Ethan. Failed the lift.",
      "Outbid. Ethan's going to ask for a loan.",
    ],
    Andrew: ["Bad beat, Andrew.", "Didn't hit. The house always wins.", "Outbid. Andrew's used to losing."],
    Nicholas: [
      "Didn't get him. The chatbot bid wrong.",
      "Outbid, Nick. Try a trade offer, those go great.",
      "Missed. Nick's arms are too weak to reach.",
    ],
    Isaiah: [
      "Didn't get him. All that free time, wasted.",
      "Outbid, Isaiah. Go add a feature about it.",
      "Missed. The commissioner can't fix this one.",
    ],
    Raymond: ["Didn't get him, Ray. Left early, probably.", "Outbid. Fuck Ray.", "Missed. Go for a run, Ray."],
    Noah: ["Didn't get him. The dynasty waits.", "Outbid, Noah. Zachary noticed.", "Missed. Another rebuild year."],
    Zachary: [
      "The suspect got away, officer.",
      "Didn't get him. Noah's laughing.",
      "Outbid, Zachary. No warrant for that.",
    ],
    Daniel: ["No sale, Danny.", "Didn't get him. Nobody's buying.", "Outbid. Try a stronger peptide."],
    Chris: [
      "Didn't get him. Chris has a complaint ready.",
      "Outbid, Chris. Too visionary for the waiver wire.",
      "Missed. Allegedly you bid.",
    ],
    Jonathan: [
      "Didn't get him, Jon. Too slow, too old.",
      "Outbid. Like your bench, nothing there.",
      "Missed. Pull your pants up and try again.",
    ],
    lanny: ["Didn't pull him, lanny.", "Outbid. Back to the vape.", "Missed. Bulk bin."],
    _: ["Didn't get him.", "Claim lost."],
  },
  out: {
    Matthew: [
      "Matthew's guy can't go. Matthew's used to people leaving.",
      "Out. Matthew needs a new one, he always does.",
      "Out. Commitment issues all the way down.",
    ],
    Ethan: [
      "Out. Pulled something trying Ethan's program.",
      "He's out, Ethan. Probably tried to max out.",
      "Out. Go find a sub, with your own money.",
    ],
    Andrew: [
      "Out. Andrew had money on him, too.",
      "He's out. Bad beat, Andrew.",
      "Out. Autopilot didn't see that coming.",
    ],
    Nicholas: [
      "He's out, Nick. The chatbot needs a new answer.",
      "Out. Don't trade for his replacement, nobody will accept.",
      "Out. Like Nick at the gym.",
    ],
    Isaiah: [
      "He's out. Isaiah has all day to find a replacement.",
      "Out. Go fix it, commissioner, you're not busy.",
      "Out. Should've been setting lineups instead of building this.",
    ],
    Raymond: ["He's out. Even he left early, Ray.", "Out. Ray's guy took up running too.", "Out. Fuck Ray's luck."],
    Noah: [
      "He's out. Long-term thinking, Noah.",
      "Out. The dynasty's in the trainer's room.",
      "Out. Zachary is thrilled.",
    ],
    Zachary: ["He's out, officer. Call it in.", "Out. Noah's not sending flowers.", "Out. Man down, Zachary."],
    Daniel: [
      "He's out. Should've sold him the healing peptide, Danny.",
      "Out. No supplement for that.",
      "Out. Side effects include missing games.",
    ],
    Chris: [
      "He's out. Chris will have plenty to complain about now.",
      "Out. A visionary plan with one fewer player.",
      "Out. Work through it, Chris. Allegedly you do that.",
    ],
    Jonathan: [
      "He's out. Too old for flag football too, Jon?",
      "Out. Ice it, Jon knows how.",
      "Out. He'll be fine, he's not as old as Jon.",
    ],
    lanny: ["He's out. Card's damaged, lanny.", "Out. Pull another pack.", "Out. Vape through it, lanny."],
    _: ["Find a replacement.", "Next man up."],
  },
  cleared: {
    Matthew: ["He's playing. Finally, someone who shows up for Matthew.", "Good to go. Matthew's still single."],
    Ethan: ["Cleared. He lifts more than Ethan posts.", "Good to go. Ethan's chip stack can't say the same."],
    Andrew: ["Cleared. Let it ride, Andrew.", "He's playing. Andrew's already doubling down."],
    Nicholas: ["Good to go. The chatbot will take credit.", "Cleared. Don't throw him into one of your offers, Nick."],
    Isaiah: ["Cleared. The commissioner finally catches a break.", "He's playing. Now go find a job, Isaiah."],
    Raymond: ["He's playing. He'll stay longer than Ray does.", "Cleared. He's not leaving early, Ray."],
    Noah: ["Good to go. The dynasty lives.", "Cleared. Zachary's furious."],
    Zachary: ["Cleared by the officer himself.", "Good to go. Noah's annoyed."],
    Daniel: ["Cleared. Danny says it was the peptides.", "Good to go. Another peptide testimonial."],
    Chris: ["Cleared. Chris will find something else to complain about.", "Good to go. Visionary, Chris."],
    Jonathan: ["Good to go. Healed faster than Jon after flag football.", "Cleared. Jon's still icing."],
    lanny: ["Good to go. Mint condition, lanny.", "Cleared. Celebrate with a vape hit."],
    _: ["Good news for once.", "Start him."],
  },
  activated: {
    Matthew: ["Off IR. Matthew takes back exes too.", "He's back. Matthew never lets go."],
    Ethan: ["Off IR. Faster than Ethan's deload week.", "He's back. Spot him, Ethan."],
    Andrew: ["Off IR. Andrew's putting him in a parlay.", "He's back. Like Andrew at the casino."],
    Nicholas: ["Off IR. Still lifts more than Nick.", "He's back. Nobody's taking him in your trades either, Nick."],
    Isaiah: [
      "Off IR. Make room, commissioner, you've got time.",
      "He's back. Isaiah's busy, so this could take a while.",
    ],
    Raymond: ["Off IR. He came back, Ray. Try it sometime.", "He's back. Unlike Ray after ten."],
    Noah: ["Off IR. Long-term thinking pays, Noah.", "He's back. Dynasty move."],
    Zachary: ["Off IR. Released on good behavior, officer.", "He's back. Case closed, Zachary."],
    Daniel: ["Off IR. Danny's calling it a peptide miracle.", "He's back. Ask him what he's taking, Danny."],
    Chris: ["Off IR. One less thing for Chris to complain about.", "He's back. Allegedly, like Chris at work."],
    Jonathan: ["Off IR. More than Jon managed after flag football.", "He's back. Jon's still on the couch."],
    lanny: ["Off IR. Pulled him back out of the binder.", "He's back, lanny. Better than a holo."],
    _: ["Welcome back.", "Back off IR."],
  },
  clinched: {
    Matthew: ["Matthew's done. Couldn't finish, as usual.", "Matthew's out of players and out of chances."],
    Ethan: ["Ethan's out of players. Rack the weights.", "Ethan failed the lift. Re-rack."],
    Andrew: ["Andrew's out of chips.", "The house wins. Andrew lost."],
    Nicholas: ["Nick's done. The chatbot's still calculating.", "Nick's out of players. Not out of bad offers."],
    Isaiah: ["Isaiah's done. Back to coding.", "The commissioner's out of players."],
    Raymond: ["Ray already left. His players did too.", "Fuck Ray. Game over."],
    Noah: ["Noah's done. Wait till next year, dynasty guy.", "Noah's out of players. Zachary's laughing."],
    Zachary: ["Case closed on Zachary.", "Zachary's done. Noah's thrilled."],
    Daniel: ["Danny's out of players and out of product.", "Danny's done. No refunds."],
    Chris: ["Chris is done. Here comes the complaining.", "Visionary. Finished."],
    Jonathan: ["Jon's done. Get some ice.", "Jon's out of players. Hopefully not out of pants."],
    lanny: ["lanny's done. Gotta lose 'em all.", "lanny's out of players. Card's worthless."],
    _: ["They're out of players.", "They're done."],
  },
  dead: {
    Matthew: [
      "It's over, Matthew. Like every relationship.",
      "Done. Matthew went home alone again.",
      "Mathematically dead. Matthew's dating life too.",
    ],
    Ethan: [
      "It's over, Ethan. Failed the rep.",
      "Dead. Ask a friend for some points.",
      "Over. Post it on IG, nobody will see.",
    ],
    Andrew: ["Busted, Andrew.", "It's over. Andrew's tapped out.", "Dead. The house wins."],
    Nicholas: [
      "It's over, Nick. Ask the chatbot why.",
      "Dead. Send a trade offer to the scoreboard.",
      "Over. Nobody's helping you, nobody even lifts with you.",
    ],
    Isaiah: [
      "It's over. Go build something, Isaiah.",
      "Dead. The commissioner's out of options and a job.",
      "Over. Should've set a lineup.",
    ],
    Raymond: ["It's over. Ray was gone by halftime anyway.", "Dead. Go for a run.", "Over. Fuck Ray."],
    Noah: [
      "It's over. There's always next year, dynasty guy.",
      "Dead. Zachary's going to bring it up at dinner.",
      "Over. Rebuild starts now.",
    ],
    Zachary: ["It's over, officer. Hands where we can see them.", "Dead. Noah heard.", "Over. Case closed."],
    Daniel: [
      "It's over, Danny. No peptide for that.",
      "Dead. Out of points, out of product.",
      "Over. Results did vary.",
    ],
    Chris: ["It's over. Start writing the complaint, Chris.", "Dead. Truly visionary.", "Over. Allegedly you tried."],
    Jonathan: ["It's over, Jon. Too old.", "Dead. Cover yourself.", "Over. Go deadlift about it."],
    lanny: ["It's over, lanny. Team Rocket's blasting off again.", "Dead. Take a long hit.", "Over. Bulk bin."],
    _: ["It's over.", "Nothing left to play for."],
  },
  champ: {
    Matthew: [
      "Matthew finally committed to something.",
      "Matthew's champion. Maybe now someone settles down with him.",
    ],
    Ethan: [
      "Ethan's champion. Biggest thing he's ever lifted.",
      "Champion. Ethan's paying for chips with his own money tonight. Probably not.",
    ],
    Andrew: ["Andrew finally hit. Don't take it to the casino.", "Champion. The house finally lost."],
    Nicholas: ["Nick's champion. Somebody check the chatbot's math.", "Champion, and he never made a good trade."],
    Isaiah: ["The commissioner is champion. Totally fair.", "Champion. No job, but a trophy."],
    Raymond: [
      "Ray's champion. Stayed till the end for once.",
      "Champion. Ray didn't leave early. Somebody write it down.",
    ],
    Noah: ["Noah's champion. The dynasty begins.", "Champion. Zachary's never hearing the end of it."],
    Zachary: ["Zachary's champion. Officer of the year.", "Champion. Noah has to watch."],
    Daniel: ["Danny's champion. Test him.", "Champion. The peptides worked."],
    Chris: [
      "Chris is champion. Truly visionary. Nothing to complain about.",
      "Champion. He'll still find something to complain about.",
    ],
    Jonathan: ["Jon's champion. Still can't bench.", "Champion. Don't flash anyone at the parade."],
    lanny: ["lanny's champion. Rarest card in the binder.", "Champion. Celebrate responsibly with the vape."],
    _: ["Champion.", "Nobody did it better."],
  },
  toilet: {
    Matthew: [
      "Matthew's last. Like his place in line for a girlfriend.",
      "Flushed. Matthew's the toilet bowl champion.",
      "Last place. Matthew can't find a woman or a win.",
    ],
    Ethan: [
      "Last place. Nobody's giving Ethan chips now.",
      "Flushed. Ethan's weakest lift yet.",
      "Ethan's last. Post that on IG.",
    ],
    Andrew: [
      "Andrew's last. Bet it all and lost it all.",
      "Flushed. The house took everything.",
      "Last place. Andrew's broke.",
    ],
    Nicholas: [
      "Nick's last. Not even the chatbot wanted this.",
      "Flushed. Make a trade offer to get out of it.",
      "Last place. Nick doesn't lift or win.",
    ],
    Isaiah: [
      "The commissioner's last. Built a site, lost a league.",
      "Flushed. Isaiah has plenty of time to think about it.",
      "Last place. Under 200 pounds, under everyone.",
    ],
    Raymond: ["Ray's last. Left early all season.", "Flushed. Run home, Ray.", "Last place. Fuck Ray."],
    Noah: [
      "Noah's last. Some dynasty.",
      "Flushed. Zachary's never letting it go.",
      "Last place. Rebuild starts in the toilet.",
    ],
    Zachary: ["Zachary's last. Arrest yourself.", "Flushed. Noah's printing shirts.", "Last place, officer."],
    Daniel: ["Danny's last. Product recall.", "Flushed. No peptide fixes this.", "Last place. Results varied."],
    Chris: [
      "Chris is last. Now he has a real reason to complain.",
      "Flushed. Visionary, from the bottom.",
      "Last place. Allegedly.",
    ],
    Jonathan: [
      "Jon's last. Too old for this.",
      "Flushed. Jon exposed, one more time.",
      "Last place. All deadlift, no bench, no wins.",
    ],
    lanny: ["lanny's last. Worthless card.", "Flushed. Into the bulk bin.", "Last place. Vape it away, lanny."],
    _: ["Flushed.", "Last place."],
  },
  high: {
    Matthew: ["Top score of the week. Matthew went big.", "Nobody scored more. Matthew likes it big."],
    Ethan: ["Top score. Heaviest thing Ethan's ever put up.", "Best of the week. Finally a PR worth posting."],
    Andrew: ["Top score. Andrew hit the jackpot.", "Best of the week. Cash out, Andrew."],
    Nicholas: ["Top score. The chatbot's taking credit.", "Best of the week. Don't trade anyone now, Nick."],
    Isaiah: ["Top score. The commissioner's suspicious.", "Best of the week. Isaiah has time to check the math."],
    Raymond: ["Top score. Ray stayed for the whole thing.", "Best of the week. Ray's taking a victory run."],
    Noah: ["Top score. Dynasty mode.", "Best of the week. Zachary didn't."],
    Zachary: ["Top score. Officer of the week.", "Best of the week. Noah didn't."],
    Daniel: ["Top score. Test him, he's on something.", "Best of the week. Danny's selling whatever did that."],
    Chris: ["Top score. Visionary, for real this time.", "Best of the week. Nothing to complain about, Chris. Try."],
    Jonathan: ["Top score. PPR merchant strikes again.", "Best of the week. Jon showed everything."],
    lanny: ["Top score. Holo rare, lanny.", "Best of the week. lanny pulled a chase card."],
    // Each line says it was the top score: the note doesn't say it again (alerts.ts).
    _: ["Top score of the week.", "Best score of the week. Nobody did better."],
  },
  low: {
    Matthew: [
      "Lowest score of the week, Matthew. Nobody wanted that either.",
      "Worst of the week. Matthew went home alone.",
      "Bottom of the week. Matthew's specialty.",
    ],
    Ethan: [
      "Lowest score of the week. Lighter than Ethan's bench.",
      "Worst of the week. Don't post that, Ethan.",
      "Bottom. Ethan's begging for points now.",
    ],
    Andrew: [
      "Lowest score. Andrew lost it all at the table.",
      "Worst of the week. Bad beat.",
      "Bottom. Autopilot crashed.",
    ],
    Nicholas: [
      "Lowest score. The chatbot's resigning.",
      "Worst of the week. Even Nick's trade offers score more.",
      "Bottom. Nick didn't lift a finger.",
    ],
    Isaiah: [
      "Lowest score. Isaiah was busy coding.",
      "Worst of the week. The commissioner's under 200, and under 100.",
      "Bottom. Get a job, or a lineup.",
    ],
    Raymond: ["Lowest score. Ray left early.", "Worst of the week. Fuck Ray.", "Bottom. Ray's lineup went for a run."],
    Noah: ["Lowest score. Some dynasty.", "Worst of the week. Zachary's screenshotting it.", "Bottom. Rebuild, Noah."],
    Zachary: [
      "Lowest score. Officer down.",
      "Worst of the week. Noah's screenshotting it.",
      "Bottom. Write yourself a ticket.",
    ],
    Daniel: ["Lowest score. Product failed, Danny.", "Worst of the week. No refunds.", "Bottom. Side effects."],
    Chris: [
      "Lowest score. Chris has complaints, for once with cause.",
      "Worst of the week. Visionary.",
      "Bottom. Allegedly, a lineup.",
    ],
    Jonathan: ["Lowest score. Too old, Jon.", "Worst of the week. Indecent.", "Bottom. Skipped bench and lineup day."],
    lanny: ["Lowest score. Bulk bin, lanny.", "Worst of the week. Card's creased.", "Bottom. Take a hit."],
    // Each line says it was the lowest: the note doesn't say it again (alerts.ts).
    _: ["Lowest score of the week.", "Worst score of the week. Nobody did worse."],
  },
  bye: {
    Matthew: ["A week off. Matthew still went home alone.", "No game, Matthew. Nobody to lose to."],
    Ethan: ["A rest week. Ethan's posting it anyway.", "Deload week, Ethan."],
    Andrew: ["Off week. Andrew went to the casino.", "No game. No bet, Andrew."],
    Nicholas: ["Off week. The chatbot set the lineup anyway.", "No game, Nick. No offers either, please."],
    Isaiah: ["Off week. Like every week for Isaiah.", "No game. Isaiah's used to days off."],
    Raymond: ["Off week. Ray left before it started.", "No game. Ray went for a run."],
    Noah: ["Off week. Dynasty building.", "No game, Noah. Zachary's jealous."],
    Zachary: ["Off duty, officer.", "No game, Zachary. Noah's jealous."],
    Daniel: ["Off week. Danny's restocking.", "No game. Danny's selling."],
    Chris: ["Off week. Chris will complain about it.", "No game. Allegedly at work."],
    Jonathan: ["Off week. Rest the knee, Jon.", "No game. Keep your clothes on."],
    lanny: ["Off week. Sort the binder, lanny.", "No game. Vape break."],
    _: ["Enjoy the week off.", "No game this week."],
  },
  lineupCheck: {
    Matthew: ["Commit to a lineup, Matthew. Just this once.", "Open spots everywhere, Matt. You'd take anyone."],
    Ethan: ["Ethan's lineup is lighter than his warm-up set.", "Fix it, Ethan. Then post it on IG."],
    Andrew: ["Andrew's lineup is on autopilot again. Grab the wheel.", "Don't bet on a guy who isn't playing, Andrew."],
    Nicholas: [
      "The chatbot set this lineup, Nick. Check its work.",
      "Fix it, Nick. It's worse than your trade offers.",
    ],
    Isaiah: [
      "Isaiah built the site and still can't set a lineup.",
      "You've got all day, commissioner. Use ten seconds.",
    ],
    Raymond: ["Fix it before you leave early, Ray.", "Set it before your run, Ray."],
    Noah: ["Dynasties aren't built on empty spots, Noah.", "Fix it, Noah, before Zach sees it."],
    Zachary: ["Officer, your lineup's in violation.", "Fix it, Zach, before Noah sees it."],
    Daniel: ["Your lineup needs more than peptides, Danny.", "Restock the lineup, Danny."],
    Chris: ["Fix it now, Chris, so there's nothing to complain about.", "A visionary lineup, Chris. Allegedly."],
    Jonathan: [
      "Jon's lineup has a wardrobe malfunction. Cover it up.",
      "Fix it, Jon. Skip the deadlift for one minute.",
    ],
    lanny: ["More gaps than lanny's binder.", "Fix it, lanny. Put the vape down first."],
    _: ["Fix it before kickoff.", "Set your lineup."],
  },
};

/** One line about `manager` for `moment`, picked by `seed`, so the same moment always gets the same one. */
export function momentRoast(moment: Moment, manager: string, seed: string, room?: number): string {
  return pickFitting(LINES[moment][manager] ?? LINES[moment]._, hashOf(`${moment}|${seed}`), room);
}

/** For the tests: every moment's lines. */
export const MOMENT_ROASTS = { moments: LINES };
