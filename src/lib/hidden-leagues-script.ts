import {
  ALL_COMPETITION_IDS,
  HIDDEN_ATTRIBUTE,
  HIDDEN_LEAGUES_KEY,
  LEAGUES_PREFERENCES_KEY,
} from "./league-preferences";

// SPEC-116 CA-4 (ADR-045 §5, as MOMENT_SCRIPT): inline and synchronous in
// <head>, so <html> carries the hidden leagues before the first paint and
// the CSS rule of each league hides its section (pages come cached from the
// CDN; the server cannot know). The rule of readHiddenCompetitions in plain
// ES5, run against it in league-preferences.spec116.test.ts. It reads v2, or
// v1 converted, and writes nothing (the store migrates on hydration).
// Anything that throws leaves every league visible.
const s = JSON.stringify;
export const HIDDEN_LEAGUES_SCRIPT = `(function(){try{var k=${s(ALL_COMPETITION_IDS)},r,v=null,h=[],l,i;try{r=localStorage.getItem(${s(HIDDEN_LEAGUES_KEY)});if(r===null)v=localStorage.getItem(${s(LEAGUES_PREFERENCES_KEY)})}catch(e){return}function f(x){var a=[],j;try{x=JSON.parse(x)}catch(e){return a}if(!Array.isArray(x))return a;for(j=0;j<x.length;j++)if(typeof x[j]==="string"&&k.indexOf(x[j])>-1&&a.indexOf(x[j])<0)a.push(x[j]);return a}if(r!==null)h=f(r);else if(v!==null){l=f(v);if(l.length)for(i=0;i<k.length;i++)if(l.indexOf(k[i])<0)h.push(k[i])}if(h.length&&h.length<k.length)document.documentElement.setAttribute(${s(HIDDEN_ATTRIBUTE)},h.join(" "))}catch(e){}})()`;
