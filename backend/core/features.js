// core/features.js — switches for learner features, read from the environment.
//
// FEATURE_SPOKEN_CHALLENGE (Fault 6, Sasi's fix list): the spoken challenge after a
// passed Check (lesson) and on a skill page. OFF unless set to "true". One
// setting controls every place: the Speak box and button, the advice to take
// it, the "next step", the endpoints, and the "How to reach Confirmed" line
// (which says spoken challenges are not on yet only while this is off), so a
// student never sees it offered and called unavailable on the same screen.
// Turn on only after the voice has been tested with Telugu and Hindi speakers.
export const spokenChallengeOn = (env = process.env) => env.FEATURE_SPOKEN_CHALLENGE === 'true';
