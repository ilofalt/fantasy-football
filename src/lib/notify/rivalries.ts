// Touchdown roasts about one particular matchup, mixing both managers' bits: VS[behind][ahead]. `them` goes
// to whoever's ahead, about whoever's behind; `you` goes to whoever's behind. They're spread through the
// usual lines (see roastsFor in ./roasts), and they work at any margin. Noah and Zachary, brothers, get
// extra, and so do pairs whose bits collide (Ethan's borrowed chips and Andrew's casino, for one).

type Pair = { them: string[]; you: string[] };

export const VS: Record<string, Record<string, Pair>> = {
  Matthew: {
    Ethan: {
      them: [
        "Matthew's getting bench-pressed by Ethan. Rookie, meet the gym.",
        "Ethan's glare is blinding the rookie.",
      ],
      you: [
        "Losing to Ethan. Somebody's going to post a PR about this.",
        "Ethan's head is shining on your rookie mistakes.",
      ],
    },
    Jonathan: {
      them: [
        "The rookie's getting schooled by the league's oldest hamstring.",
        "Matthew's losing to Jonathan, who's too old to be winning anything.",
      ],
      you: [
        "Losing to Jonathan. Your rookie legs should beat that hamstring.",
        "Jonathan's beating you without PPR. Imagine if it were PPR.",
      ],
    },
    Zachary: {
      them: [
        "Officer Zachary is giving the rookie a ticket.",
        "Matthew's getting pulled over by Zachary. First offense.",
      ],
      you: [
        "Officer Zachary is booking you. Rookie mistake.",
        "Zachary's reading you your rights. First playoffs, first arrest.",
      ],
    },
    lanny: {
      them: ["lanny's treating Matthew like a common card.", "lanny pulled a rare, and Matthew pulled nothing."],
      you: ["Losing to lanny. You're the common in that pack.", "lanny's grading your lineup a PSA 2."],
    },
    Nicholas: {
      them: [
        "Matthew's losing to a chatbot. Nicholas didn't even pick that lineup.",
        "Nicholas's AI is schooling the rookie.",
      ],
      you: [
        "You're losing to Nicholas's AI. The robots are winning.",
        "Nicholas didn't set that lineup, and it's still beating you.",
      ],
    },
    Isaiah: {
      them: [
        "Matthew's getting beaten on Isaiah's own website.",
        "The rookie's losing to an unemployed 190-pound web developer.",
      ],
      you: [
        "Losing to Isaiah, on Isaiah's website. Brutal.",
        "Isaiah has no job and is still out-working your lineup.",
      ],
    },
    Daniel: {
      them: ["Matthew needed some of Danny's peptides.", "Danny's selling Matthew a comeback in a vial."],
      you: ["Losing to Danny. Buy the peptides already.", "Danny's peptides are working, just not for you."],
    },
    Raymond: {
      them: [
        "Ray's beating the rookie and might even stay to watch.",
        "Matthew's losing to Ray. Even Ray's surprised. Fuck Ray.",
      ],
      you: [
        "Losing to Ray? Ray's probably already gone home. Fuck Ray.",
        "Yahoo projected Ray to win, and for once Yahoo's right.",
      ],
    },
    Chris: {
      them: [
        "Matthew's getting a lesson from Chris, the visionary.",
        "Chris is showing the rookie how a mastermind does it.",
      ],
      you: [
        "Losing to Chris. Take notes, rookie. Genius at work.",
        "Chris is beating you between important meetings. A true professional.",
      ],
    },
    Andrew: {
      them: [
        "Andrew's lineup is on autopilot and still beating the rookie.",
        "Matthew bet on beginner's luck. Andrew took that bet.",
      ],
      you: [
        "Losing to Andrew's autopilot lineup. Andrew isn't even watching.",
        "Andrew's beating you from the casino floor.",
      ],
    },
    Noah: {
      them: ["Matthew's getting out-planned by Noah's five-year plan.", "Noah's dynasty brain is crushing the rookie."],
      you: [
        "Losing to Noah. The dynasty guy is winning now, somehow.",
        "Noah's five-year plan is ahead of schedule against you.",
      ],
    },
  },
  Ethan: {
    Matthew: {
      them: ["Ethan's getting out-hustled by a rookie.", "The rookie's beating Ethan. Not a PR anyone will post."],
      you: ["Losing to the rookie. Don't post that.", "Matthew's beginner's luck is out-lifting you."],
    },
    Jonathan: {
      them: [
        "Ethan's losing to Jonathan's bad hamstring.",
        "Jonathan's out-lifting Ethan, and Jonathan can barely walk.",
        "Jonathan's beating Ethan without ever doing a bench day.",
      ],
      you: [
        "Losing to Jonathan, who pulled something getting out of bed.",
        "Jonathan's winning without PPR. Go lift something.",
        "Losing to Jonathan, who skips bench day every week.",
      ],
    },
    Zachary: {
      them: [
        "Officer Zachary's writing Ethan a ticket for excessive glare.",
        "Zachary's arresting Ethan for impersonating a powerlifter.",
      ],
      you: [
        "Officer Zachary's citing you for excessive glare.",
        "Zachary's booking you. Bring your lifting belt to the station.",
      ],
    },
    lanny: {
      them: [
        "Ethan's getting beaten by a binder full of cards.",
        "lanny's cards are lifting more than Ethan.",
        "lanny's beating Ethan without putting down the vape.",
      ],
      you: [
        "Losing to a card collector. Post that on IG.",
        "lanny's binder is heavier than your PR.",
        "Losing to someone who vapes between plays.",
      ],
    },
    Nicholas: {
      them: ["Ethan's losing to Nicholas, who doesn't even lift.", "Nicholas's AI is out-lifting Ethan."],
      you: ["Losing to Nicholas. Nicholas doesn't even lift.", "A chatbot is beating you. Go cry on IG."],
    },
    Isaiah: {
      them: [
        "Ethan's getting beat by someone under 200 pounds.",
        "Isaiah weighs less than Ethan's warm-up set and is winning.",
      ],
      you: [
        "Losing to Isaiah, who weighs less than your warm-up.",
        "Isaiah built this website just to watch you get beat.",
      ],
    },
    Daniel: {
      them: ["Ethan should've bought Danny's peptides.", "Danny's peptides are winning the lifting contest."],
      you: [
        "Losing to Danny. Maybe buy the peptides after all.",
        "Danny's lineup is juiced. Yours is natty and trailing.",
      ],
    },
    Raymond: {
      them: [
        "Ethan's losing to Ray, and Ray's halfway home.",
        "Ray's beating Ethan. Fuck Ray, but also, Ethan, come on.",
      ],
      you: ["Losing to Ray, who's leaving early anyway.", "Ray's beating you. Fuck Ray, and do a set about it."],
    },
    Chris: {
      them: ["Chris is out-lifting Ethan with pure intellect.", "Ethan's glare can't match Chris's brilliance."],
      you: [
        "Losing to Chris. Brains over brawn, as Chris intended.",
        "Chris is beating you with a masterplan, not a deadlift.",
      ],
    },
    Andrew: {
      them: [
        "Andrew bet against Ethan's lift. It's paying out.",
        "Andrew's autopilot is out-lifting Ethan.",
        "Andrew's beating Ethan, and Ethan's asking Andrew for chips.",
      ],
      you: [
        "Losing to Andrew, who's watching car videos.",
        "Andrew put money on your failed rep.",
        "Losing to Andrew. Ask Andrew for a chip, like always.",
      ],
    },
    Noah: {
      them: ["Noah's dynasty team is out-repping Ethan.", "Ethan's losing to the five-year plan."],
      you: [
        "Losing to Noah's long game. Short-term gains, Ethan.",
        "Noah's beating you without even caring about this year.",
      ],
    },
  },
  Jonathan: {
    Matthew: {
      them: [
        "Jonathan's losing to a rookie. Age is catching up.",
        "Matthew's beginner's luck is beating Jonathan's experience.",
      ],
      you: ["Losing to the rookie. Feel old yet?", "Matthew's half your age in fantasy years and winning."],
    },
    Ethan: {
      them: [
        "Ethan's lifting Jonathan like a warm-up set.",
        "Jonathan's getting out-muscled by Ethan, and the shorts are slipping.",
        "Ethan benches more than Jonathan has ever tried to.",
      ],
      you: [
        "Losing to Ethan. Stretch, then cry.",
        "Ethan's going to post this on IG. Nobody will like it, but still.",
        "Losing to Ethan. At least Ethan trains bench.",
      ],
    },
    Zachary: {
      them: [
        "Officer Zachary's citing Jonathan for indecent exposure.",
        "Zachary's arresting Jonathan. Again with the shorts.",
      ],
      you: ["Officer Zachary has you for indecent exposure.", "Zachary's writing you up. Pull your pants up."],
    },
    lanny: {
      them: ["lanny's out-collecting Jonathan's points.", "Jonathan's losing to a card collector and still wants PPR."],
      you: ["Losing to lanny. PPR wouldn't change it.", "lanny's binder is beating your lineup."],
    },
    Nicholas: {
      them: [
        "Nicholas's AI is beating Jonathan. Even the AI says no to PPR.",
        "Jonathan's losing to a chatbot that never pulled a hamstring.",
      ],
      you: ["Losing to a chatbot. Ask it about PPR.", "Nicholas's AI is beating you. It didn't need a hamstring."],
    },
    Isaiah: {
      them: [
        "Jonathan's losing to Isaiah, who's 190 pounds soaking wet.",
        "Isaiah's site is showing Jonathan's collapse in real time.",
      ],
      you: [
        "Losing to Isaiah. Isaiah built the site and still won't make it PPR.",
        "Isaiah's beating you with free time. You should try that.",
      ],
    },
    Daniel: {
      them: [
        "Danny's selling Jonathan peptides for that hamstring.",
        "Jonathan needs Danny's peptides for both hamstrings.",
      ],
      you: ["Losing to Danny. Buy the hamstring peptides.", "Danny's offering you a senior discount."],
    },
    Raymond: {
      them: [
        "Ray's beating Jonathan, and Ray isn't even staying for it.",
        "Jonathan's losing to Ray. Fuck Ray. Ice the hamstring.",
      ],
      you: ["Losing to Ray. Ray's already in the car.", "Ray's beating you. Fuck Ray, and pull your pants up."],
    },
    Chris: {
      them: ["Chris is giving Jonathan a masterclass.", "Jonathan's losing to Chris's genius. Understandable."],
      you: [
        "Losing to Chris. Chris saw this coming months ago.",
        "Chris is beating you without breaking a sweat. Or a hamstring.",
      ],
    },
    Andrew: {
      them: [
        "Andrew bet on Jonathan's hamstring giving out. Paid out.",
        "Andrew's autopilot lineup is lapping Jonathan.",
      ],
      you: ["Losing to Andrew, who forgot there's a game.", "Andrew bet against you, and the house is winning."],
    },
    Noah: {
      them: [
        "Jonathan's losing to Noah. Noah has a dynasty, Jonathan has a hamstring.",
        "Noah's long game is beating Jonathan's short legs.",
      ],
      you: [
        "Losing to Noah. Noah's thinking long term, you're thinking PPR.",
        "Noah's dynasty team would beat you too.",
      ],
    },
  },
  Zachary: {
    Matthew: {
      them: ["Officer Zachary's getting outsmarted by a rookie.", "Matthew's evading Officer Zachary. Rookie escape."],
      you: ["Losing to the rookie, Officer. Embarrassing.", "Matthew's getting away, Officer. Call it in."],
    },
    Ethan: {
      them: ["Ethan's bench-pressing Officer Zachary.", "Zachary's losing to Ethan. Blinded by the glare."],
      you: ["Losing to Ethan, Officer. The glare got you.", "Ethan's resisting arrest and winning."],
    },
    Jonathan: {
      them: [
        "Zachary's losing to Jonathan. Arrest Jonathan for the shorts already.",
        "Officer Zachary can't catch Jonathan, and Jonathan's got a bad hamstring.",
      ],
      you: [
        "Losing to Jonathan. You can't catch someone with a pulled hamstring?",
        "Jonathan's beating you. Cite the shorts, at least.",
      ],
    },
    lanny: {
      them: ["lanny's stealing points from Officer Zachary.", "Zachary's getting robbed by a card collector."],
      you: ["Losing to lanny, Officer. Book the binder.", "lanny's getting away with it."],
    },
    Nicholas: {
      them: ["Officer Zachary is getting outsmarted by a chatbot.", "Nicholas's AI is evading Zachary."],
      you: ["Losing to Nicholas's AI. Arrest the robot.", "A chatbot is beating you, Officer."],
    },
    Isaiah: {
      them: ["Isaiah's beating a cop. No job, no fear.", "Zachary's losing to Isaiah. Unemployed and untouchable."],
      you: ["Losing to Isaiah, Officer. No job, no record, more points.", "Isaiah built the site you're losing on."],
    },
    Daniel: {
      them: ["Officer Zachary's losing to a peptide dealer.", "Danny's moving product right past Zachary."],
      you: ["Losing to Danny. Shouldn't you arrest Danny?", "Danny's peptides are beating the law."],
    },
    Raymond: {
      them: ["Ray's beating Zachary and fleeing the scene early.", "Zachary's losing to Ray. Fuck Ray. Arrest Ray."],
      you: ["Losing to Ray, Officer. Ray's fleeing the scene.", "Ray's beating you. Put out an APB. Fuck Ray."],
    },
    Chris: {
      them: ["Chris is too smart for Officer Zachary.", "Zachary's losing to a criminal mastermind. A brilliant one."],
      you: [
        "Losing to Chris, Officer. The mastermind outsmarts the law.",
        "Chris is beating you. Some geniuses can't be caught.",
      ],
    },
    Andrew: {
      them: ["Andrew's out-gambling Officer Zachary.", "Zachary's losing to Andrew's autopilot. Pull that car over."],
      you: ["Losing to Andrew, Officer. Raid the casino.", "Andrew's speeding past you. Write the ticket."],
    },
    Noah: {
      them: [
        "Zachary's losing to you. Family dinner is going to be quiet.",
        "Officer Zachary got pulled over by Noah, of all people.",
        "Your brother is losing to you. Frame this.",
        "Zachary's losing to you. Bring it up at every holiday.",
      ],
      you: [
        "Losing to Noah. Your own brother, Officer.",
        "Noah's beating you. The group chat is about to light up.",
        "Losing to your brother. There's no living this down.",
        "Noah's beating you. Mom's picking a favorite tonight.",
      ],
    },
  },
  lanny: {
    Matthew: {
      them: ["Matthew pulled a rare against lanny.", "lanny's losing to a rookie. That's a misprint."],
      you: ["Losing to the rookie. That's a bad pull.", "Matthew's beginner's luck is a holo. You're commons."],
    },
    Ethan: {
      them: [
        "Ethan's lifting lanny's binder for a warm-up.",
        "lanny's losing to Ethan. Glare damage on every card.",
        "Ethan's lifting while lanny's vaping. The scoreboard noticed.",
      ],
      you: [
        "Losing to Ethan. Glare on the binder.",
        "Ethan's going to post a lift about beating you.",
        "Losing to Ethan. Lift something besides the vape.",
      ],
    },
    Jonathan: {
      them: ["Jonathan's beating lanny and still wants PPR.", "lanny's losing to Jonathan's hamstring."],
      you: ["Losing to Jonathan. PPR would make it worse.", "Jonathan's beating you. Tape up the binder."],
    },
    Zachary: {
      them: ["Officer Zachary's confiscating lanny's cards.", "lanny's getting busted by Zachary."],
      you: ["Losing to Officer Zachary. The binder's evidence now.", "Zachary's seizing your collection."],
    },
    Nicholas: {
      them: ["Nicholas's AI is out-collecting lanny.", "lanny's losing to a chatbot that can't hold a card."],
      you: ["Losing to Nicholas's AI. It doesn't even have hands.", "A chatbot is beating your binder."],
    },
    Isaiah: {
      them: [
        "Isaiah's beating lanny on Isaiah's own website.",
        "lanny's losing to someone with more free time than cards.",
      ],
      you: ["Losing to Isaiah. Isaiah has no job and more points.", "Isaiah's site shows this in high resolution."],
    },
    Daniel: {
      them: ["Danny's peptides are beating lanny's cards.", "lanny's losing to a vial of mystery liquid."],
      you: ["Losing to Danny. Trade a card for some peptides.", "Danny's juiced lineup is beating your binder."],
    },
    Raymond: {
      them: [
        "Ray's beating lanny and leaving early with the rare.",
        "lanny's losing to Ray. Fuck Ray. Protect the binder.",
      ],
      you: ["Losing to Ray. Ray's already gone with your best card.", "Ray's winning. Fuck Ray. Sleeve your feelings."],
    },
    Chris: {
      them: [
        "Chris is a mint-condition manager next to lanny.",
        "lanny's losing to Chris, the league's rarest talent.",
      ],
      you: ["Losing to Chris. Chris is a one-of-one.", "Chris is beating you. A legendary card, truly."],
    },
    Andrew: {
      them: ["Andrew's betting lanny's binder and winning it.", "lanny's losing to Andrew's autopilot."],
      you: ["Losing to Andrew. Andrew's going to pawn your cards.", "Andrew bet against you and hit."],
    },
    Noah: {
      them: ["Noah's dynasty team is worth more than lanny's binder.", "lanny's losing to the five-year plan."],
      you: [
        "Losing to Noah. Noah collects players, you collect cards.",
        "Noah's long game is beating your short stack.",
      ],
    },
  },
  Nicholas: {
    Matthew: {
      them: ["The rookie's beating Nicholas's AI.", "Matthew's beginner's luck beats Nicholas's chatbot."],
      you: ["Losing to the rookie. Ask the AI how.", "Matthew's beating you with no AI and no clue."],
    },
    Ethan: {
      them: [
        "Ethan's out-lifting Nicholas, on the field and off.",
        "Nicholas doesn't lift. Ethan won't stop. The scoreboard agrees with Ethan.",
      ],
      you: ["Losing to Ethan. Maybe lift something.", "Ethan's going to post about beating you. Twice."],
    },
    Jonathan: {
      them: [
        "Jonathan's beating Nicholas's AI with an old hamstring.",
        "Nicholas is losing to Jonathan. The AI didn't account for PPR whining.",
      ],
      you: [
        "Losing to Jonathan. The AI should've seen that coming.",
        "Jonathan's beating you, and the AI is speechless.",
      ],
    },
    Zachary: {
      them: ["Officer Zachary's arresting Nicholas's chatbot.", "Nicholas's AI is getting a ticket from Zachary."],
      you: [
        "Losing to Officer Zachary. The AI has the right to remain silent.",
        "Zachary's shutting down your chatbot.",
      ],
    },
    lanny: {
      them: ["lanny's binder is beating Nicholas's AI.", "Nicholas is losing to a card collector. The AI's confused."],
      you: ["Losing to lanny's binder. Ask the AI what a holo is.", "lanny's beating you. The AI can't grade that."],
    },
    Isaiah: {
      them: [
        "Isaiah built a website. Nicholas built a prompt. Guess who's winning.",
        "Nicholas's AI is losing to Isaiah's code.",
      ],
      you: [
        "Losing to Isaiah. Isaiah wrote code, your AI wrote garbage.",
        "Isaiah's site is out-thinking your chatbot.",
      ],
    },
    Daniel: {
      them: [
        "Danny's peptides are beating Nicholas's prompts.",
        "Nicholas doesn't lift and doesn't buy peptides. It shows.",
      ],
      you: ["Losing to Danny. Ask the AI about peptides.", "Danny's juiced lineup is beating your robot lineup."],
    },
    Raymond: {
      them: [
        "Ray's beating Nicholas, and Ray's leaving early anyway.",
        "Nicholas is losing to Ray. Fuck Ray. Reboot the AI.",
      ],
      you: ["Losing to Ray. Even the AI says fuck Ray.", "Ray's winning and halfway home. Reprompt."],
    },
    Chris: {
      them: [
        "Chris's natural genius is crushing Nicholas's artificial one.",
        "Nicholas's AI can't compute Chris's brilliance.",
      ],
      you: ["Losing to Chris. Real intelligence beats artificial.", "Chris is out-thinking your AI. Naturally."],
    },
    Andrew: {
      them: [
        "Andrew's autopilot is beating Nicholas's AI. Robot fight.",
        "Andrew's bet against Nicholas's chatbot is cashing.",
      ],
      you: [
        "Losing to Andrew's autopilot. Your AI is losing a robot fight.",
        "Andrew bet against your AI and is winning.",
      ],
    },
    Noah: {
      them: [
        "Noah's five-year plan beats Nicholas's five-second prompt.",
        "Nicholas is losing to Noah. The AI didn't think long term.",
      ],
      you: ["Losing to Noah. Ask the AI about dynasty.", "Noah's long game is beating your AI's guesses."],
    },
  },
  Isaiah: {
    Matthew: {
      them: [
        "Isaiah's losing to a rookie. On Isaiah's own site.",
        "Matthew's beginner's luck beats Isaiah's free time.",
      ],
      you: ["Losing to the rookie on your own website.", "Matthew's beating you. All that free time, wasted."],
    },
    Ethan: {
      them: [
        "Ethan could deadlift Isaiah and Isaiah's lineup.",
        "Isaiah's losing to Ethan. Under 200 pounds against a gym rat.",
      ],
      you: [
        "Losing to Ethan, who lifts more than you weigh.",
        "Ethan's bench is heavier than you. So is Ethan's score.",
      ],
    },
    Jonathan: {
      them: [
        "Jonathan's beating Isaiah with a bad hamstring.",
        "Isaiah's losing to Jonathan. The site still won't add PPR.",
      ],
      you: ["Losing to Jonathan. Should've coded in PPR.", "Jonathan's hobbling past you."],
    },
    Zachary: {
      them: [
        "Officer Zachary's arresting Isaiah for loitering. No job.",
        "Zachary's beating Isaiah. Unemployment won't pay the ticket.",
      ],
      you: ["Losing to Officer Zachary. Can't afford the ticket either.", "Zachary's writing you up for vagrancy."],
    },
    lanny: {
      them: [
        "lanny's binder weighs more than Isaiah.",
        "Isaiah's losing to lanny. The cards are worth more than the website.",
      ],
      you: ["Losing to lanny. The binder's heavier than you.", "lanny's beating you. Sell the site, buy a rare."],
    },
    Nicholas: {
      them: [
        "Nicholas's chatbot is beating the one who built the website.",
        "Isaiah's losing to Nicholas's AI. Should've let the robot pick.",
      ],
      you: ["Losing to a chatbot. Should've let the AI pick.", "Nicholas's AI is beating your hand-built lineup."],
    },
    Daniel: {
      them: [
        "Danny's peptides couldn't bulk Isaiah up in time.",
        "Isaiah's losing to Danny. Buy the peptides, gain the weight.",
      ],
      you: ["Losing to Danny. The peptides are for you, buddy.", "Danny's selling you mass gainer. Buy it."],
    },
    Raymond: {
      them: [
        "Ray's beating Isaiah and leaving early. At least Ray has somewhere to be.",
        "Isaiah's losing to Ray. Fuck Ray. Get a job.",
      ],
      you: ["Losing to Ray. Fuck Ray. Also, get a job.", "Ray's leaving early to go home. You're already home."],
    },
    Chris: {
      them: [
        "Chris is beating Isaiah. A working genius beats an unemployed one.",
        "Isaiah built a site. Chris built a masterplan. The masterplan's winning.",
      ],
      you: ["Losing to Chris. Chris has a job and a better lineup.", "Chris is beating you. Genius, employed, ahead."],
    },
    Andrew: {
      them: [
        "Andrew's beating Isaiah from the casino floor.",
        "Isaiah's losing to Andrew's autopilot. The site's nicer, the lineup isn't.",
      ],
      you: [
        "Losing to Andrew's autopilot. You coded a whole site for this?",
        "Andrew isn't even watching and is beating you.",
      ],
    },
    Noah: {
      them: ["Noah's five-year plan is beating Isaiah's no-year plan.", "Isaiah's losing to Noah. No job, no dynasty."],
      you: ["Losing to Noah. Noah has a plan. You have a website.", "Noah's long game is beating your free time."],
    },
  },
  Daniel: {
    Matthew: {
      them: ["Matthew's beating Danny without any peptides.", "Danny's losing to a rookie. Natural talent wins."],
      you: ["Losing to the rookie. All natural, too.", "Matthew's beating you clean. No peptides needed."],
    },
    Ethan: {
      them: ["Ethan's beating Danny and still won't buy the peptides.", "Danny's losing to Ethan. Natty beats juiced."],
      you: ["Losing to Ethan. Ethan's natty, allegedly.", "Ethan's going to post a lift about you."],
    },
    Jonathan: {
      them: [
        "Jonathan's beating Danny with a bad hamstring. No peptides.",
        "Danny's losing to Jonathan. Peptides can't beat PPR complaints.",
      ],
      you: [
        "Losing to Jonathan. Sell Jonathan some hamstring peptides.",
        "Jonathan's beating you. Hobbling, but beating you.",
      ],
    },
    Zachary: {
      them: [
        "Officer Zachary's busting Danny's peptide operation.",
        "Danny's losing to Zachary. The vials are evidence.",
      ],
      you: ["Losing to Officer Zachary. Hide the vials.", "Zachary's raiding your peptide stash."],
    },
    lanny: {
      them: ["lanny's cards are worth more than Danny's peptides.", "Danny's losing to lanny's binder."],
      you: ["Losing to lanny. The cards beat the vials.", "lanny's beating you. Trade some peptides for a pack."],
    },
    Nicholas: {
      them: [
        "Nicholas doesn't lift and is still beating Danny.",
        "Danny's losing to Nicholas's AI. Nobody bought the peptides.",
      ],
      you: ["Losing to Nicholas, who doesn't even lift.", "A chatbot is beating your peptides."],
    },
    Isaiah: {
      them: ["Isaiah's under 200 pounds and still beating Danny.", "Danny's losing to Isaiah. Sell Isaiah some mass."],
      you: ["Losing to Isaiah, who's never touched a peptide.", "Isaiah built the site you're trailing on."],
    },
    Raymond: {
      them: [
        "Ray's beating Danny and leaving before the peptides kick in.",
        "Danny's losing to Ray. Fuck Ray. No refunds.",
      ],
      you: ["Losing to Ray. Fuck Ray. Sell Ray some peptides.", "Ray's winning and heading home early."],
    },
    Chris: {
      them: [
        "Chris is beating Danny with all-natural brilliance.",
        "Danny's losing to Chris. Genius isn't sold in vials.",
      ],
      you: ["Losing to Chris. Some talent can't be injected.", "Chris is beating you. No peptides, just vision."],
    },
    Andrew: {
      them: [
        "Andrew bet on Danny's peptides failing. Cashing out.",
        "Danny's losing to Andrew. Two hustlers, one winner.",
      ],
      you: ["Losing to Andrew. Two hustlers, and you're the mark.", "Andrew isn't watching and is still beating you."],
    },
    Noah: {
      them: [
        "Noah's beating Danny the long way.",
        "Danny's losing to the five-year plan. Peptides work faster, allegedly.",
      ],
      you: [
        "Losing to Noah. Peptides can't speed up a dynasty.",
        "Noah's beating you. Long-term gains beat your short cycle.",
      ],
    },
  },
  Raymond: {
    Matthew: {
      them: ["Ray's losing to a rookie. Fuck Ray.", "Matthew's beating Ray, and Ray's grabbing the car keys."],
      you: ["Losing to the rookie. Fuck Ray.", "Matthew's beating you. You're leaving early anyway."],
    },
    Ethan: {
      them: ["Ethan's out-lifting Ray. Fuck Ray.", "Ray's losing to Ethan and leaving before the cooldown."],
      you: ["Losing to Ethan. Fuck Ray, from the whole gym.", "Ethan's beating you. Go home early, like always."],
    },
    Jonathan: {
      them: [
        "Jonathan's beating Ray with one good hamstring.",
        "Ray's losing to Jonathan. Fuck Ray. Cover up, Jonathan.",
      ],
      you: [
        "Losing to Jonathan, who can barely walk. Fuck Ray.",
        "Jonathan's beating you. Even Jonathan stays till the end.",
      ],
    },
    Zachary: {
      them: [
        "Officer Zachary's pulling Ray over on the way home early.",
        "Ray's losing to Zachary. Fuck Ray. Book Ray.",
      ],
      you: ["Losing to Officer Zachary. Busted leaving early.", "Zachary's arresting you. Fuck Ray."],
    },
    lanny: {
      them: ["lanny's beating Ray. Fuck Ray, the common card.", "Ray's losing to lanny's binder and heading home."],
      you: ["Losing to lanny. Fuck Ray, you common.", "lanny's beating you. Paper tiger, card stock."],
    },
    Nicholas: {
      them: ["Nicholas's AI is beating Ray. Fuck Ray, says the AI.", "Ray's losing to a chatbot. Fuck Ray."],
      you: ["Losing to a chatbot. Even the AI says fuck Ray.", "Nicholas's AI is beating you, and it's staying late."],
    },
    Isaiah: {
      them: [
        "Isaiah's beating Ray on Isaiah's own website. Fuck Ray.",
        "Ray's losing to Isaiah and leaving early. Isaiah has nowhere to go.",
      ],
      you: [
        "Losing to Isaiah. Fuck Ray, from the one who built the site.",
        "Isaiah's beating you. You're going home. Isaiah is home.",
      ],
    },
    Daniel: {
      them: [
        "Danny's beating Ray. Fuck Ray. Buy the peptides.",
        "Ray's losing to Danny and leaving before the dose kicks in.",
      ],
      you: ["Losing to Danny. Fuck Ray. Juiced or not.", "Danny's beating you. Paper tiger, meet peptides."],
    },
    Chris: {
      them: ["Chris is beating Ray with a masterplan. Fuck Ray.", "Ray's losing to the genius. Fuck Ray."],
      you: ["Losing to Chris. Fuck Ray, long live Chris.", "Chris is beating you. Genius stays till the end."],
    },
    Andrew: {
      them: ["Andrew bet on Ray leaving early. Easy money.", "Ray's losing to Andrew's autopilot. Fuck Ray."],
      you: ["Losing to Andrew. Andrew bet you'd leave early.", "Andrew's beating you from the casino. Fuck Ray."],
    },
    Noah: {
      them: ["Noah's five-year plan is beating Ray's five-minute stay.", "Ray's losing to Noah. Fuck Ray."],
      you: [
        "Losing to Noah. Noah plans five years ahead, you plan your exit.",
        "Noah's beating you. Fuck Ray, long term.",
      ],
    },
  },
  Chris: {
    Matthew: {
      them: [
        "Chris is letting the rookie win. A generous mentor.",
        "Chris is giving Matthew a playoff memory. So kind.",
      ],
      you: ["Behind the rookie, Chris? A generous gift to a newcomer.", "Mentoring the rookie, Chris. Truly selfless."],
    },
    Ethan: {
      them: ["Chris is letting Ethan win. Something nice to post.", "Chris is spotting Ethan. A true gentleman."],
      you: [
        "Letting Ethan win, Chris? Something for the IG. Kind.",
        "Spotting Ethan, Chris. Always the supportive genius.",
      ],
    },
    Jonathan: {
      them: [
        "Chris is taking it easy on Jonathan's hamstring. Compassionate.",
        "Chris is letting Jonathan win. Respect your elders.",
      ],
      you: [
        "Easy on Jonathan's hamstring, Chris. So thoughtful.",
        "Letting Jonathan win, Chris. Respecting your elders.",
      ],
    },
    Zachary: {
      them: [
        "Chris is letting Officer Zachary win. Respect for the law.",
        "Chris is cooperating with Zachary. A model citizen.",
      ],
      you: ["Cooperating with the officer, Chris. A model citizen.", "Letting the law win, Chris. Ever the gentleman."],
    },
    lanny: {
      them: ["Chris is letting lanny win. A rare act of kindness.", "Chris is gifting lanny a holo."],
      you: ["Letting lanny win, Chris. The rarest kindness.", "Gifting lanny a holo, Chris. So generous."],
    },
    Nicholas: {
      them: [
        "Chris is letting the AI win, to keep the robots happy.",
        "Chris is humoring Nicholas's chatbot. Diplomatic.",
      ],
      you: ["Humoring the AI, Chris? Very diplomatic.", "Letting the robots feel smart, Chris. Visionary."],
    },
    Isaiah: {
      them: [
        "Chris is letting Isaiah win. Somebody unemployed needs this.",
        "Chris is giving Isaiah a reason to keep the website up.",
      ],
      you: [
        "Letting Isaiah win, Chris. Charity for the unemployed.",
        "Giving Isaiah something to celebrate, Chris. Kind.",
      ],
    },
    Daniel: {
      them: [
        "Chris is letting Danny win. Supporting small businesses.",
        "Chris is giving Danny a win. Great customer service.",
      ],
      you: ["Supporting Danny's small business, Chris. Admirable.", "Letting Danny win, Chris. So generous."],
    },
    Raymond: {
      them: [
        "Chris is letting Ray win, so Ray stays till the end for once.",
        "Chris is being kind to Ray. Someone has to be.",
      ],
      you: ["Being kind to Ray, Chris? Someone has to be.", "Letting Ray win, Chris. A saint."],
    },
    Andrew: {
      them: [
        "Chris is letting Andrew win. Andrew needs the money.",
        "Chris is feeding Andrew's luck out of pure kindness.",
      ],
      you: ["Letting Andrew win, Chris. The casino bills are real.", "Feeding Andrew's luck, Chris. So charitable."],
    },
    Noah: {
      them: [
        "Chris is letting Noah win. Something for the five-year plan.",
        "Chris is investing in Noah's dynasty. Generous.",
      ],
      you: [
        "Investing in Noah's future, Chris. So thoughtful.",
        "Letting Noah win, Chris. Zachary will be so jealous.",
      ],
    },
  },
  Andrew: {
    Matthew: {
      them: ["Andrew bet on the rookie choking. Bad bet.", "Andrew's losing to Matthew from the casino."],
      you: ["Losing to the rookie. Bad bet.", "Matthew's beating you while you're at the craps table."],
    },
    Ethan: {
      them: [
        "Ethan's lifting more than Andrew's lineup.",
        "Andrew's losing to Ethan. The house always wins, and so does the gym.",
        "Ethan's beating Andrew with chips borrowed from Andrew.",
      ],
      you: [
        "Losing to Ethan. Bet on the gym next time.",
        "Ethan's beating you. Put down the car magazine.",
        "Losing to Ethan, who's playing with your chips.",
      ],
    },
    Jonathan: {
      them: ["Jonathan's hobbling past Andrew.", "Andrew's losing to Jonathan's hamstring. Bad odds."],
      you: [
        "Losing to Jonathan. You bet against the old hamstring?",
        "Jonathan's beating you, and Jonathan can barely walk.",
      ],
    },
    Zachary: {
      them: [
        "Officer Zachary's raiding Andrew's casino.",
        "Andrew's getting pulled over by Zachary. Speeding, as usual.",
      ],
      you: ["Losing to Officer Zachary. License and registration.", "Zachary's shutting down your casino."],
    },
    lanny: {
      them: [
        "lanny's beating Andrew. Andrew should've bet on cards.",
        "Andrew's losing to lanny's binder. Collectibles beat casinos.",
      ],
      you: ["Losing to lanny. Cards were the better bet.", "lanny's beating you. Pawn a card, place a bet."],
    },
    Nicholas: {
      them: ["Nicholas's AI is beating Andrew's autopilot. Robot fight.", "Andrew's losing to a chatbot. Bad parlay."],
      you: [
        "Losing to a chatbot. Your autopilot is losing a robot fight.",
        "Nicholas's AI is beating you. The house is a computer now.",
      ],
    },
    Isaiah: {
      them: [
        "Isaiah's beating Andrew with no job and no bankroll.",
        "Andrew's losing to Isaiah. Even unemployed beats the casino.",
      ],
      you: ["Losing to Isaiah, who can't afford to gamble.", "Isaiah built the site, and you're losing on it."],
    },
    Daniel: {
      them: [
        "Danny's beating Andrew. Andrew bet on the peptides.",
        "Andrew's losing to Danny. Two hustlers, one winner.",
      ],
      you: [
        "Losing to Danny. Two hustlers, and you're the mark.",
        "Danny's beating you. Bet the car on peptides next time.",
      ],
    },
    Raymond: {
      them: [
        "Ray's beating Andrew, and Ray's leaving early with the winnings.",
        "Andrew's losing to Ray. Fuck Ray. Bad bet.",
      ],
      you: ["Losing to Ray. Fuck Ray. Bad bet.", "Ray's beating you and heading home with your money."],
    },
    Chris: {
      them: [
        "Chris is beating Andrew with a masterplan. The house is Chris.",
        "Andrew's losing to Chris. Never bet against genius.",
      ],
      you: ["Losing to Chris. Never bet against genius.", "Chris is beating you. The smart money was on Chris."],
    },
    Noah: {
      them: [
        "Noah's beating Andrew with a five-year plan. Andrew bets in five minutes.",
        "Andrew's losing to Noah. The long game beats the long shot.",
      ],
      you: ["Losing to Noah. The long game beats the long shot.", "Noah's beating you. Patience pays, unlike slots."],
    },
  },
  Noah: {
    Matthew: {
      them: ["Noah's five-year plan is losing to a rookie.", "Matthew's beating Noah in year one."],
      you: [
        "Losing to the rookie. Five-year plan, meet beginner's luck.",
        "Matthew's beating you. Zachary is going to love this.",
      ],
    },
    Ethan: {
      them: ["Ethan's out-lifting Noah's dynasty.", "Noah's losing to Ethan. Short-term gains win."],
      you: ["Losing to Ethan. Short-term gains, Noah.", "Ethan's beating you. Zachary is screenshotting."],
    },
    Jonathan: {
      them: [
        "Jonathan's beating Noah on one hamstring.",
        "Noah's losing to Jonathan. Long term, that hamstring won't last either.",
      ],
      you: [
        "Losing to Jonathan. Zachary will hear about this.",
        "Jonathan's beating you. The dynasty team would be ashamed.",
      ],
    },
    Zachary: {
      them: [
        "Noah's losing to you. Someone tell Mom.",
        "Officer Zachary is arresting Noah. Family business.",
        "Noah's losing to you. Brotherly love, on hold.",
        "Noah's losing to you. Holiday seating just got awkward.",
      ],
      you: [
        "Losing to your own brother. Mom's going to hear about this.",
        "Zachary's beating you. Every family dinner, forever.",
        "Your brother's a cop and is still robbing you.",
        "Losing to Zachary. The family group chat is about to explode.",
      ],
    },
    lanny: {
      them: ["lanny's beating Noah. Cards hold value, dynasties don't.", "Noah's losing to lanny's binder."],
      you: ["Losing to lanny. Trade your dynasty team for cards.", "lanny's beating you. Zachary's going to laugh."],
    },
    Nicholas: {
      them: ["Nicholas's AI is beating Noah's five-year plan in five seconds.", "Noah's losing to a chatbot."],
      you: [
        "Losing to a chatbot. Ask it for a better five-year plan.",
        "Nicholas's AI is beating you. Zachary is laughing.",
      ],
    },
    Isaiah: {
      them: [
        "Isaiah's beating Noah with no plan and no job.",
        "Noah's losing to Isaiah. Five-year plan versus zero-year plan.",
      ],
      you: ["Losing to Isaiah, who has no job and no plan.", "Isaiah's beating you on Isaiah's own website."],
    },
    Daniel: {
      them: [
        "Danny's peptides are speeding past Noah's five-year plan.",
        "Noah's losing to Danny. Quick results beat long term.",
      ],
      you: [
        "Losing to Danny. Peptides work faster than dynasties.",
        "Danny's beating you. Zachary would arrest Danny for you.",
      ],
    },
    Raymond: {
      them: [
        "Ray's beating Noah. Fuck Ray, but also, Noah.",
        "Noah's losing to Ray, who won't even stay to celebrate.",
      ],
      you: ["Losing to Ray. Fuck Ray. Zachary agrees.", "Ray's beating you and leaving early."],
    },
    Chris: {
      them: [
        "Noah's losing to Chris. The masterplan beats the five-year plan.",
        "Chris is out-planning Noah. Visionary stuff.",
      ],
      you: [
        "Losing to Chris. A genius plans further than five years.",
        "Chris is beating you. Zachary is texting the family.",
      ],
    },
    Andrew: {
      them: ["Andrew's beating Noah on autopilot.", "Noah's losing to Andrew. The long shot beats the long game."],
      you: ["Losing to Andrew, who isn't even watching.", "Andrew's beating you. Zachary would arrest Andrew for you."],
    },
  },
};
