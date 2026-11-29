/**
 * Script injected at the top of every game. Gives games one read-aloud function,
 * window.speak(text, lang), that works everywhere: inside the native app it is routed
 * to the device text-to-speech (Android WebView has no speechSynthesis), on the web it
 * uses the browser's speechSynthesis.
 */
const BRIDGE = `<script>
window.speak=function(text,lang){
  lang=lang||'he-IL';
  if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(JSON.stringify({type:'speak',text:String(text),lang:lang}));return;}
  try{var u=new SpeechSynthesisUtterance(String(text));u.lang=lang;speechSynthesis.cancel();speechSynthesis.speak(u);}catch(e){}
};
</script>`;

export function withSpeakBridge(html: string): string {
  return BRIDGE + html;
}
