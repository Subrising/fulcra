// Original English vocabulary written for this matcher. Apache-2.0, like the repository.
// Treat frequent words conservatively even when they resemble a project title.
export const commonWords = new Set(
  `
a an the some all many few any each both most more less no every none other another such i me
my mine you your yours he him his she her hers it its they them their theirs we us our ours am
is are was were be being been have has had do does did may can could shall should will would
must might need want know go goes going come came make made makes take took give get got yes
true false on off in out up down under over below above before after since for with without
from about at by into to through of as than so yet and or nor but if when how where which what
why who whom then now here there too also only just even still later first last next today
yesterday tomorrow always sometimes never again well very not this that these those same like
look see saw open close launch start stop check try use using switch run running send say ask
find show tell read write create edit change add put move build fix work working test help let
wait keep update latest updates new old good bad great best right left wrong real small big
large long short little kind heart passive approach strange act exact simple sample normal
words word text code source project workspace session app application file name names title
team lead model provider number time day night light dark morning evening place market car
house home road room water lake world life way part half full whole thing things person people
man woman child family friend gold silver green red blue white black sky star chart moon sun
field tree wood stone hand point line end data page button view list order issue message system
server client phone computer screen video sound voice game music camera fast slow hard easy
free high low think thought mean done call back set together really actually already probably
pretty please thanks hello sure fine okay book board token command centre demo ship content
nova forge pixel nest cloud bridge example
`
    .trim()
    .split(/\s+/),
);

// These less frequent words form unlikely pairs with ordinary nouns. Allow
// them only as part of a configured phrase or a close compound spelling.
export const uncommonWords = new Set("hath kin hearth gild vale opus".split(" "));
