/**
 * Script injected into every game. It gives games two functions that work everywhere:
 * - window.speak(text, lang): read-aloud. Inside the native app it is routed to the device
 *   text-to-speech (Android WebView has no speechSynthesis); in a browser it uses speechSynthesis.
 * - window.reportAnswer(question, correct, topic): called on every answer; collected per question
 *   (right on the first try or not, and how many tries) for the parent's report.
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
window.reportAnswer=function(q,ok,topic){
  q=String(q).slice(0,200);
  for(var i=0;i<__answers.length;i++)if(__answers[i].q===q){__answers[i].tries++;return;}
  if(__answers.length<100)__answers.push({q:q,topic:String(topic||'').slice(0,60),correct:!!ok,tries:1});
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

export function withSpeakBridge(html: string): string {
  // Inside <head> so the document still starts with its doctype (standards mode).
  const head = html.match(/<head[^>]*>/i);
  if (!head) return BRIDGE + html;
  const at = head.index! + head[0].length;
  return html.slice(0, at) + BRIDGE + html.slice(at);
}
