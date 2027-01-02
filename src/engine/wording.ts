/** Words in a charge that don't fit the kind a person chose. They only ask for another look, and never decide what is damage. */
const NOT_WEAR = /\b(?:beyond|more than|not|above|worse than|exceeds?|in excess of) (?:just |only )?(?:normal |ordinary |usual |reasonable |fair )*(?:use and )?wear(?: and tear| & tear)?\b/gi;
const WEAR = /\b(?:wear|worn|fad(?:ed?|ing)|sun(?:light|[- ]?bleached)|old age|aged|aging|yellow(?:ed|ing))\b/i;
const WORK = /\b(?:re-?paint\w*|paint(?:ed|ing)? (?:the |all )?(?:wall|room|ceiling|door|trim|apartment|unit|house|home|hall|bedroom|kitchen|living)\w*|repair\w*|replac\w*|patch(?:ed|ing)?|refinish\w*|resurfac\w*|re-?carpet\w*|holes?|scratch\w*|dent(?:s|ed)?|crack(?:s|ed)?|brok(?:e|en)|burn(?:s|ed|t)?|torn|damag\w*|gouge\w*|new (?:carpet|floor\w*|door|window|blinds?|counter\w*|appliance|stove|refrigerator|fridge|cabinet|screen))\b/i;
const SWAP = /\b(?:replac(?:e|ed|es|ing|ement)|new (?:carpet|floor\w*|door|window|blinds?|counter\w*|appliance|stove|refrigerator|fridge|cabinet|screen|sink|toilet)|install(?:ed|ing)?)\b/i;
export const saysWear = (t: string) => WEAR.test(t.replace(NOT_WEAR, " "));
export const saysWork = (t: string) => WORK.test(t);
export const saysSwap = (t: string) => SWAP.test(t);
/** The same words with the same sense: case, spaces and marks don't count. */
export const same = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
