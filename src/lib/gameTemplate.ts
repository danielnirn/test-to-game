/**
 * Builds a self-contained HTML mini-game (learning cards, then an interactive quiz).
 * Used for the built-in library and for the local demo mode. AI-generated games are
 * free-form HTML and do not go through this template.
 */
export interface GameContent {
  title: string;
  emoji: string;
  /** BCP-47 language used for read-aloud, e.g. he-IL or en-US. */
  lang?: string;
  /** Optional text shown above every question (reading comprehension). */
  passage?: string;
  learn: { title: string; text: string; emoji?: string; say?: string; sayLang?: string }[];
  questions: {
    q: string;
    emoji?: string;
    options: string[];
    answer: number;
    /** The skill this question tests, for the parent's report. Defaults to the game title. */
    topic?: string;
    say?: string;
    sayLang?: string;
  }[];
}

const STYLE = `
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;font-family:-apple-system,system-ui,'Segoe UI',Arial,sans-serif;background:linear-gradient(160deg,#fef6e4,#e0f2fe);min-height:100vh;color:#1f2937}
#app{max-width:560px;margin:0 auto;padding:16px 16px 32px}
h1{font-size:24px;text-align:center;margin:8px 0 12px}
.card{background:#fff;border-radius:20px;padding:20px;box-shadow:0 6px 20px rgba(0,0,0,.08);margin-bottom:14px}
.big{font-size:64px;text-align:center;line-height:1.2}
.card h2{margin:6px 0;font-size:22px;text-align:center}
.card p{font-size:19px;line-height:1.6;white-space:pre-line;margin:8px 0}
button{font:inherit;border:0;border-radius:16px;padding:14px 18px;font-size:19px;font-weight:700;cursor:pointer}
.primary{background:#2563eb;color:#fff;width:100%}
.ghost{background:#e5e7eb;color:#111827}
.row{display:flex;gap:10px;margin-top:10px}
.row button{flex:1}
.opt{display:block;width:100%;background:#fff;border:3px solid #cbd5e1;margin:10px 0;text-align:center}
.opt.ok{background:#bbf7d0;border-color:#16a34a}
.opt.bad{background:#fecaca;border-color:#dc2626}
.bar{height:10px;background:#e5e7eb;border-radius:8px;overflow:hidden;margin-bottom:12px}
.bar i{display:block;height:100%;background:#22c55e;transition:width .3s}
.passage{background:#fffbeb;border-radius:14px;padding:12px;font-size:17px;line-height:1.6;max-height:30vh;overflow:auto;white-space:pre-line;margin-bottom:12px}
.speak{background:#fde68a;font-size:22px;padding:8px 14px;margin:4px auto;display:block}
.msg{text-align:center;font-size:20px;font-weight:700;min-height:28px}
`;

const SCRIPT = `
var root=document.getElementById('app'),card=0,qi=0,score=0,locked=false;
function say(t,l){if(t&&window.speak)window.speak(t,l||D.lang||'he-IL');}
function beep(ok){try{var C=window.AudioContext||window.webkitAudioContext;var a=beep.c||(beep.c=new C());var o=a.createOscillator(),g=a.createGain();o.connect(g);g.connect(a.destination);o.frequency.value=ok?880:200;g.gain.value=.15;o.start();o.stop(a.currentTime+(ok?.18:.35));}catch(e){}}
// Math reads left-to-right even inside Hebrew text: isolate every expression as LTR.
function ltrMath(t){return String(t).replace(/(?:\\d+(?:\\.\\d+)?|\\?)(?:\\s*[+\\-=×÷<>]\\s*(?:\\d+(?:\\.\\d+)?|\\?))+|\\d{2,}/g,function(m){return '\\u2066'+m+'\\u2069';});}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=ltrMath(text);return e;}
function btn(text,cls,fn){var b=el('button',cls,text);b.onclick=fn;return b;}
function clear(){root.innerHTML='';root.appendChild(el('h1',null,D.emoji+' '+D.title));}
function progress(p){var b=el('div','bar'),i=el('i');i.style.width=Math.round(p*100)+'%';b.appendChild(i);root.appendChild(b);}
function showLearn(){
  clear();progress((card+1)/D.learn.length);
  var c=D.learn[card],box=el('div','card');
  if(c.emoji)box.appendChild(el('div','big',c.emoji));
  box.appendChild(el('h2',null,c.title));
  box.appendChild(el('p',null,c.text));
  box.appendChild(btn('🔊','speak',function(){say(c.say||c.title+'. '+c.text,c.sayLang);}));
  root.appendChild(box);
  var row=el('div','row');
  if(card>0)row.appendChild(btn('הקודם','ghost',function(){card--;showLearn();}));
  var last=card===D.learn.length-1;
  row.appendChild(btn(last?'למבחן! 🚀':'הבא','primary',function(){if(last){qi=0;score=0;showQ();}else{card++;showLearn();}}));
  root.appendChild(row);
}
function showQ(){
  clear();progress(qi/D.questions.length);locked=false;
  var q=D.questions[qi];
  if(D.passage)root.appendChild(el('div','passage',D.passage));
  var box=el('div','card');
  if(q.emoji)box.appendChild(el('div','big',q.emoji));
  box.appendChild(el('h2',null,q.q));
  if(q.say)box.appendChild(btn('🔊','speak',function(){say(q.say,q.sayLang);}));
  var msg=el('div','msg','');
  q.options.forEach(function(o,idx){
    var b=btn(o,'opt',function(){
      if(locked)return;
      if(window.reportAnswer)window.reportAnswer(q.q,idx===q.answer,q.topic||D.title);
      if(idx===q.answer){locked=true;b.className='opt ok';beep(true);if(!q.tried)score++;msg.textContent='כל הכבוד! 🎉';
        setTimeout(function(){qi++;if(qi<D.questions.length)showQ();else showEnd();},900);
      }else{q.tried=true;b.className='opt bad';beep(false);msg.textContent='כמעט... נסו שוב 💪';}
    });
    box.appendChild(b);
  });
  box.appendChild(msg);root.appendChild(box);
  if(q.say)say(q.say,q.sayLang);
}
function showEnd(){
  clear();progress(1);
  if(window.reportScore)window.reportScore(score,D.questions.length);
  var n=D.questions.length,stars=score===n?3:score>=n*0.6?2:1,box=el('div','card');
  box.appendChild(el('div','big',new Array(stars+1).join('⭐')));
  box.appendChild(el('h2',null,'סיימתם!'));
  box.appendChild(el('p',null,'עניתם נכון בניסיון ראשון על '+score+' מתוך '+n+' שאלות.'));
  root.appendChild(box);
  var row=el('div','row');
  row.appendChild(btn('ללמוד שוב','ghost',function(){card=0;D.questions.forEach(function(q){q.tried=false;});showLearn();}));
  row.appendChild(btn('מבחן חוזר','primary',function(){qi=0;score=0;D.questions.forEach(function(q){q.tried=false;});showQ();}));
  root.appendChild(row);
}
showLearn();
`;

export function buildGameHtml(content: GameContent): string {
  const data = JSON.stringify(content).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<title>${content.title.replace(/[<&]/g, '')}</title>
<style>${STYLE}</style>
</head>
<body>
<div id="app"></div>
<script>var D=${data};${SCRIPT}</script>
</body>
</html>`;
}
