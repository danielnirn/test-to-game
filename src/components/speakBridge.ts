import { RUBIK_WOFF2 } from '../lib/gameFontData';

/**
 * The app's font, carried inside every game: a game runs in its own page, which cannot see the fonts the
 * app loaded, and may be played offline.
 */
const FONT = `<style>${RUBIK_WOFF2.map(
  ([weight, data]) => `@font-face{font-family:'Rubik';font-weight:${weight};src:url(data:font/woff2;base64,${data}) format('woff2')}`,
).join('')}</style>`;

/**
 * Script injected into every game. It gives games two functions that work everywhere:
 * - window.speak(text, lang): read-aloud. Inside the native app it is routed to the device
 *   text-to-speech (Android WebView has no speechSynthesis); in a browser it uses speechSynthesis.
 * - window.reportAnswer(question, correct, topic, given, right): called on every answer; collected
 *   per question (right on the first try or not, how many tries, and the first answer chosen next
 *   to the right one) for the parent's report.
 * - window.playerName: the child's name when the app knows it (a child who opened a play link).
 * - window.reportScore(correct, total): tells the app the result when the quiz ends, together with
 *   the collected answers. In a standalone offline file it does nothing.
 */
const BRIDGE = `<script>
window.speak=function(text,lang){
  lang=lang||'he-IL';
  if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(JSON.stringify({type:'speak',text:String(text),lang:lang}));return;}
  try{var u=new SpeechSynthesisUtterance(String(text));u.lang=lang;speechSynthesis.cancel();speechSynthesis.speak(u);}catch(e){}
};
var __answers=[];
window.reportAnswer=function(q,ok,topic,given,right){
  q=String(q).slice(0,200);
  for(var i=0;i<__answers.length;i++)if(__answers[i].q===q){__answers[i].tries++;return;}
  var a={q:q,topic:String(topic||'').slice(0,60),correct:!!ok,tries:1};
  if(given!=null)a.given=String(given).slice(0,120);
  if(right!=null)a.right=String(right).slice(0,120);
  if(__answers.length<100)__answers.push(a);
};
window.reportScore=function(score,total){
  var msg={type:'score',score:Number(score),total:Number(total),answers:__answers};
  __answers=[];
  try{
    if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(msg));
    else if(window.parent!==window)window.parent.postMessage(msg,'*');
  }catch(e){}
};
</script>`;

export function withSpeakBridge(html: string, playerName?: string): string {
  const name = playerName?.trim()
    ? `<script>window.playerName=${JSON.stringify(playerName.trim().slice(0, 40)).replace(/</g, '\\u003c')};</script>`
    : '';
  // Inside <head> so the document still starts with its doctype (standards mode).
  const head = html.match(/<head[^>]*>/i);
  if (!head) return FONT + BRIDGE + name + html;
  const at = head.index! + head[0].length;
  return html.slice(0, at) + FONT + BRIDGE + name + html.slice(at);
}
