/**
 * Script injected into every game. It gives games two functions that work everywhere:
 * - window.speak(text, lang): read-aloud. Inside the native app it is routed to the device
 *   text-to-speech (Android WebView has no speechSynthesis); in a browser it uses speechSynthesis.
 * - window.reportScore(correct, total): tells the app the result when the quiz ends, so the
 *   parent sees it on the game's card. In a standalone offline file it does nothing.
 */
const BRIDGE = `<script>
window.speak=function(text,lang){
  lang=lang||'he-IL';
  if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(JSON.stringify({type:'speak',text:String(text),lang:lang}));return;}
  try{var u=new SpeechSynthesisUtterance(String(text));u.lang=lang;speechSynthesis.cancel();speechSynthesis.speak(u);}catch(e){}
};
window.reportScore=function(score,total){
  var msg={type:'score',score:Number(score),total:Number(total)};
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
