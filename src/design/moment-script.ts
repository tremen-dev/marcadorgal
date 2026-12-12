import { DAY_FROM, DUSK_FROM, NIGHT_FROM, THEME_STORAGE_KEY } from "./moment";

export const DARK_QUERY = "(prefers-color-scheme: dark)";

// SPEC-115 CA-5: inline and synchronous in <head>, before the first paint
// (pages come cached from the CDN; the server cannot know the hour). The same
// rule as autoMoment, in plain ES5; moment.test.ts runs it against
// autoMoment for every minute of the day. Anything that throws leaves the
// server's `noite`.
export const MOMENT_SCRIPT = `(function(){try{var d=document.documentElement,t="auto",m;try{var s=localStorage.getItem("${THEME_STORAGE_KEY}");if(s==="dia"||s==="noite")t=s}catch(e){}if(t==="auto"){var n=new Date(),a=n.getHours()*60+n.getMinutes();m=a<${DAY_FROM}||a>=${NIGHT_FROM}?"noite":a>=${DUSK_FROM}?"seran":matchMedia("${DARK_QUERY}").matches?"noite":"dia"}else m=t;d.setAttribute("data-tema",t);d.setAttribute("data-momento",m)}catch(e){}})()`;
