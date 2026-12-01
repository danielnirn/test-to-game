/**
 * Builds a self-contained HTML mini-game (learning cards, then an interactive quiz) from content.
 * Every game goes through this template: the built-in library, the local demo mode, and the games
 * the AI creates (the AI writes only the content; see supabase/functions/generate-game).
 */
export interface GameContent {
  title: string;
  emoji: string;
  /** 'adventure' (default): a path of stages with a character. 'quiz': a calm multiple-choice quiz. */
  style?: string;
  /** Visual theme id, one of GAME_THEMES. Unknown or missing: the default look. */
  theme?: string;
  /** BCP-47 language used for read-aloud, e.g. he-IL or en-US. */
  lang?: string;
  /** Optional text shown above every question (reading comprehension). */
  passage?: string;
  learn: { title: string; text: string; example?: string; emoji?: string; say?: string; sayLang?: string }[];
  questions: {
    q: string;
    emoji?: string;
    options: string[];
    answer: number;
    /** One sentence shown after the right answer: why it is right. */
    explain?: string;
    /** Shown when the child asks for a hint, or after a wrong answer. */
    hint?: string;
    /** The skill this question tests, for the parent's report. Defaults to the game title. */
    topic?: string;
    say?: string;
    sayLang?: string;
  }[];
}

const STYLE = `
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html{--a:#2563eb;--ink:#1f2937}
body{margin:0;font-family:-apple-system,system-ui,'Segoe UI',Arial,sans-serif;background:linear-gradient(160deg,#fef6e4,#e0f2fe);min-height:100vh;color:#1f2937;overflow-x:hidden}
#app{max-width:560px;margin:0 auto;padding:16px 16px 32px}
h1{font-size:22px;text-align:center;margin:6px 0 12px;color:var(--ink)}
.card{background:#fff;border-radius:22px;padding:18px;box-shadow:0 6px 20px rgba(0,0,0,.1);margin-bottom:14px}
.center{text-align:center}
.big{font-size:60px;text-align:center;line-height:1.2}
.bounce{animation:bob 1s ease-in-out infinite}
.card h2{margin:6px 0 10px;font-size:22px;text-align:center}
.card p{font-size:19px;line-height:1.6;white-space:pre-line;margin:8px 0}
.ex{background:#eef2ff;border-radius:14px;padding:10px 14px;font-size:18px;line-height:1.6;white-space:pre-line;margin-top:8px}
.ex b{display:block;font-size:14px;color:var(--a)}
button{font:inherit;border:0;border-radius:16px;padding:14px 18px;font-size:19px;font-weight:700;cursor:pointer}
.primary{background:var(--a);color:#fff;width:100%;box-shadow:0 4px 0 rgba(0,0,0,.18)}
.ghost{background:#e5e7eb;color:#111827}
.row{display:flex;gap:10px;margin-top:10px}
.row button{flex:1}
.hud{margin-bottom:12px}
.top{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-bottom:8px}
.tag{display:inline-block;background:rgba(255,255,255,.92);border-radius:999px;padding:5px 12px;font-size:14px;font-weight:700;color:#1f2937}
.tag.hot{background:#ffedd5;color:#c2410c}
.track{display:flex;align-items:center;background:rgba(255,255,255,.55);border-radius:999px;padding:4px 6px}
.dot{flex:1;height:30px;display:flex;align-items:center;justify-content:center;font-size:17px}
.dot:empty::before{content:'';width:8px;height:8px;border-radius:50%;background:#fff;box-shadow:0 0 0 2px var(--a)}
.dot.here{font-size:27px;animation:bob 1s ease-in-out infinite}
.bar{height:10px;background:rgba(255,255,255,.8);border-radius:8px;overflow:hidden;margin-top:8px}
.bar i{display:block;height:100%;background:var(--a);transition:width .3s}
.opt{display:block;width:100%;background:#fff;border:3px solid #cbd5e1;margin:10px 0;text-align:center;color:#1f2937}
.opt.ok{background:#bbf7d0;border-color:#16a34a;animation:pop .35s}
.opt.bad{background:#fecaca;border-color:#dc2626;animation:shake .35s;opacity:.7}
.v1,.v2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0}
.v1 .opt,.v2 .opt{margin:0;min-height:86px}
.v1 .opt{border-radius:999px;border-color:transparent;animation:float 2.6s ease-in-out infinite}
.v1 .opt:nth-child(4n+1){background:#bfdbfe}.v1 .opt:nth-child(4n+2){background:#fbcfe8}.v1 .opt:nth-child(4n+3){background:#fde68a}.v1 .opt:nth-child(4n){background:#bbf7d0}
.v1 .opt.ok{background:#bbf7d0;border-color:#16a34a;animation:pop .35s}
.v1 .opt.bad{background:#fecaca;border-color:#dc2626;animation:shake .35s}
.v2 .opt{border-radius:18px;border-bottom-width:7px}
.passage{background:#fffbeb;border-radius:14px;padding:12px;font-size:17px;line-height:1.6;max-height:30vh;overflow:auto;white-space:pre-line;margin-bottom:12px}
.speak{background:#fde68a;font-size:22px;padding:8px 14px;margin:4px auto;display:block}
.hintb{background:#fef9c3;color:#854d0e;font-size:16px;padding:8px 14px;display:block;margin:6px auto 0}
.hint{background:#fef9c3;border-radius:14px;padding:10px 14px;font-size:17px;line-height:1.5;margin-top:8px}
.msg{text-align:center;font-size:19px;font-weight:700;min-height:26px;margin-top:6px}
.fb{display:none;background:#f0fdf4;border:2px solid #86efac;border-radius:16px;padding:12px;margin-top:10px;text-align:center}
.fb.show{display:block;animation:pop .35s}
.fb b{font-size:21px;color:#15803d}
.fb p{font-size:17px;margin:6px 0 10px}
.again{background:#fff7ed;border-radius:14px;padding:10px;font-size:17px !important}
.cf{position:fixed;top:-34px;font-size:24px;pointer-events:none;z-index:9;animation:fall 1.4s linear forwards}
@keyframes bob{50%{transform:translateY(-6px)}}
@keyframes float{50%{transform:translateY(-7px)}}
@keyframes pop{0%{transform:scale(.92)}60%{transform:scale(1.05)}100%{transform:scale(1)}}
@keyframes shake{25%{transform:translateX(6px)}75%{transform:translateX(-6px)}}
@keyframes fall{to{transform:translateY(112vh) rotate(360deg)}}
`;

const SCRIPT = `
var TH={
surprise:{bg:'#fef6e4,#e0f2fe',ink:'#1f2937',a:'#2563eb',hero:'🦊',item:'⭐',goal:'🏆',intro:'יוצאים להרפתקה!',stages:['היער','הנהר','ההר','הפסגה']},
space:{bg:'#1e1b4b,#4338ca',ink:'#ffffff',a:'#6366f1',hero:'🚀',item:'🌟',goal:'🪐',intro:'ממריאים לחלל!',stages:['כדור הארץ','הירח','מאדים','שבתאי']},
football:{bg:'#dcfce7,#4ade80',ink:'#14532d',a:'#15803d',hero:'⚽',item:'👟',goal:'🏆',intro:'עולים למגרש!',stages:['חימום','מחצית ראשונה','מחצית שנייה','הגמר']},
kingdom:{bg:'#fdf2f8,#d8b4fe',ink:'#581c87',a:'#9333ea',hero:'👑',item:'💎',goal:'🏰',intro:'יוצאים אל הארמון!',stages:['הכפר','היער הקסום','הגשר','הארמון']},
unicorns:{bg:'#fce7f3,#bfdbfe',ink:'#9d174d',a:'#db2777',hero:'🦄',item:'💖',goal:'🌈',intro:'דוהרים אל הקשת!',stages:['עמק הפרחים','שביל הקשת','ענן הכוכבים','ארץ חדי הקרן']},
dinosaurs:{bg:'#ecfccb,#6ee7b7',ink:'#14532d',a:'#15803d',hero:'🦖',item:'🥚',goal:'🌋',intro:'יוצאים לג׳ונגל!',stages:['הג׳ונגל','הביצה','המערה','הר הגעש']},
animals:{bg:'#fef3c7,#fcd34d',ink:'#78350f',a:'#b45309',hero:'🐶',item:'🦴',goal:'🏡',intro:'יוצאים לטיול!',stages:['הגינה','הפארק','היער','הביתה']}
};
var T=TH[D.theme]||TH.surprise,ADV=D.style!=='quiz',Q=D.questions,N=Q.length,S=N<=5?N:Math.ceil(N/Math.ceil(N/4));
var LET=['א','ב','ג','ד','ה','ו'],CHEER=['כל הכבוד! 🎉','מעולה! 🌟','בדיוק! 👏','יופי של תשובה! 💪'];
var root=document.getElementById('app'),card=0,list=[],pos=0,isBonus=false,score=0,stars=0,streak=0,missed=[],locked=false;
document.body.style.background='linear-gradient(160deg,'+T.bg+')';
document.documentElement.style.setProperty('--a',T.a);document.documentElement.style.setProperty('--ink',T.ink);
function say(t,l){if(t&&window.speak)window.speak(t,l||D.lang||'he-IL');}
function tone(f,t,d){try{var C=window.AudioContext||window.webkitAudioContext,a=tone.c||(tone.c=new C()),o=a.createOscillator(),g=a.createGain();o.connect(g);g.connect(a.destination);o.frequency.value=f;g.gain.value=.15;o.start(a.currentTime+t);o.stop(a.currentTime+t+d);}catch(e){}}
function beep(ok){if(ok){tone(660,0,.1);tone(990,.1,.16);}else tone(200,0,.3);}
function fanfare(){tone(523,0,.12);tone(659,.12,.12);tone(784,.24,.12);tone(1047,.36,.3);}
function confetti(){var c=['🎉','⭐','✨',T.item];for(var k=0;k<14;k++){(function(s){s.style.left=Math.random()*96+'%';s.style.animationDelay=Math.random()*.3+'s';document.body.appendChild(s);setTimeout(function(){s.remove();},1800);})(el('span','cf',c[k%c.length]));}}
// Math reads left-to-right even inside Hebrew text: isolate every expression as LTR.
function ltrMath(t){return String(t).replace(/(?:\\d+(?:\\.\\d+)?|\\?)(?:\\s*[+\\-=×÷<>]\\s*(?:\\d+(?:\\.\\d+)?|\\?))+|\\d{2,}/g,function(m){return '\\u2066'+m+'\\u2069';});}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=ltrMath(text);return e;}
function btn(text,cls,fn){var b=el('button',cls,text);b.onclick=fn;return b;}
function clear(){root.innerHTML='';root.appendChild(el('h1',null,D.emoji+' '+D.title));window.scrollTo(0,0);}
function hud(p){
  var h=el('div','hud'),top=el('div','top');h.appendChild(top);
  if(isBonus){top.appendChild(el('span','tag','🎁 סיבוב בונוס · '+(Math.min(p,list.length-1)+1)+' מתוך '+list.length));return h;}
  if(!ADV){
    top.appendChild(el('span','tag','שאלה '+(Math.min(p,N-1)+1)+' מתוך '+N));
    var b=el('div','bar'),i=el('i');i.style.width=Math.round(p/N*100)+'%';b.appendChild(i);h.appendChild(b);return h;
  }
  var st=Math.min(Math.floor(p/S),Math.ceil(N/S)-1);
  top.appendChild(el('span','tag','⭐ '+stars));
  top.appendChild(el('span','tag','שלב '+(st+1)+': '+T.stages[Math.min(st,T.stages.length-1)]));
  if(streak>1)top.appendChild(el('span','tag hot','🔥 '+streak+' ברצף'));
  var tr=el('div','track');
  for(var k=0;k<=N;k++)tr.appendChild(el('span','dot'+(k===p?' here':''),k===p?T.hero:k===N?T.goal:k<p?T.item:''));
  h.appendChild(tr);return h;
}
function showIntro(){
  clear();var box=el('div','card center');
  box.appendChild(el('div','big bounce',ADV?T.hero:D.emoji));
  box.appendChild(el('h2',null,ADV?T.intro:'מוכנים?'));
  box.appendChild(el('p',null,ADV?'עונים על '+N+' שאלות, אוספים כוכבים ומגיעים עד '+T.goal:N+' שאלות, אחת אחרי השנייה. בהצלחה!'));
  root.appendChild(box);
  if(D.learn.length)root.appendChild(btn('קודם לומדים 📖','primary',function(){card=0;showLearn();}));
  var row=el('div','row');row.appendChild(btn(D.learn.length?'ישר למשחק':'מתחילים! 🚀',D.learn.length?'ghost':'primary',start));root.appendChild(row);
}
function showLearn(){
  clear();
  var c=D.learn[card],box=el('div','card'),h=el('div','hud'),top=el('div','top');
  top.appendChild(el('span','tag','📖 לומדים · '+(card+1)+' מתוך '+D.learn.length));h.appendChild(top);root.appendChild(h);
  if(c.emoji)box.appendChild(el('div','big',c.emoji));
  box.appendChild(el('h2',null,c.title));
  box.appendChild(el('p',null,c.text));
  if(c.example){var ex=el('div','ex');ex.appendChild(el('b',null,'דוגמה'));ex.appendChild(el('span',null,c.example));box.appendChild(ex);}
  box.appendChild(btn('🔊','speak',function(){say(c.say||c.title+'. '+c.text,c.sayLang);}));
  root.appendChild(box);
  var row=el('div','row');
  if(card>0)row.appendChild(btn('הקודם','ghost',function(){card--;showLearn();}));
  var last=card===D.learn.length-1;
  row.appendChild(btn(last?'למשחק! 🚀':'הבא','primary',function(){if(last)start();else{card++;showLearn();}}));
  root.appendChild(row);
}
function start(){list=Q.map(function(_,k){return k;});pos=0;isBonus=false;score=0;stars=0;streak=0;missed=[];showQ();}
function showQ(){
  clear();locked=false;
  var i=list[pos],q=Q[i],tried=false,H=hud(pos),long=0;
  root.appendChild(H);
  if(D.passage)root.appendChild(el('div','passage',D.passage));
  q.options.forEach(function(o){long=Math.max(long,String(o).length);});
  var v=ADV&&!isBonus&&long<=14?Math.floor(pos/S)%3:0;
  var box=el('div','card');
  if(q.emoji)box.appendChild(el('div','big',q.emoji));
  box.appendChild(el('h2',null,q.q));
  if(q.say)box.appendChild(btn('🔊','speak',function(){say(q.say,q.sayLang);}));
  var opts=el('div','v'+v),msg=el('div','msg',''),hint=el('div','hint',q.hint?'💡 '+q.hint:''),fb=el('div','fb');
  hint.style.display='none';
  var hb=q.hint?btn('💡 רמז','hintb',function(){hint.style.display='block';hb.style.display='none';}):null;
  q.options.forEach(function(o,idx){
    var b=btn((ADV?'':LET[idx]+'. ')+o,'opt',function(){
      if(locked)return;
      var ok=idx===q.answer;
      if(!isBonus&&window.reportAnswer)window.reportAnswer(q.q,ok,q.topic||D.title);
      if(ok){
        locked=true;b.className='opt ok';beep(true);
        if(!isBonus){if(tried)streak=0;else{score++;stars++;streak++;}}
        if(ADV)confetti();
        var nh=hud(pos+1);root.replaceChild(nh,H);H=nh;
        msg.textContent='';if(hb)hb.style.display='none';
        fb.appendChild(el('b',null,CHEER[(pos+score)%CHEER.length]));
        if(q.explain)fb.appendChild(el('p',null,q.explain));
        fb.appendChild(btn('הלאה ←','primary',next));
        fb.className='fb show';
        if(fb.scrollIntoView)fb.scrollIntoView({behavior:'smooth',block:'nearest'});
      }else{
        b.className='opt bad';b.disabled=true;beep(false);
        if(!isBonus){tried=true;streak=0;if(missed.indexOf(i)<0)missed.push(i);}
        msg.textContent='כמעט... נסו שוב 💪';
        if(hb){hint.style.display='block';hb.style.display='none';}
      }
    });
    b.style.animationDelay=(idx*.3)+'s';
    opts.appendChild(b);
  });
  box.appendChild(opts);box.appendChild(msg);if(hb)box.appendChild(hb);box.appendChild(hint);box.appendChild(fb);root.appendChild(box);
  if(q.say)say(q.say,q.sayLang);
}
function next(){
  pos++;
  if(pos<list.length){if(ADV&&!isBonus&&pos%S===0)showStage();else showQ();return;}
  if(isBonus){showEnd();return;}
  if(window.reportScore)window.reportScore(score,N);
  if(missed.length)showBonus();else showEnd();
}
function showStage(){
  clear();var n=pos/S,box=el('div','card center');
  box.appendChild(el('div','big bounce',T.hero));
  box.appendChild(el('h2',null,'שלב '+n+' הושלם! 🎉'));
  box.appendChild(el('p',null,'אספתם '+stars+' כוכבים.\\nממשיכים אל: '+T.stages[Math.min(n,T.stages.length-1)]));
  root.appendChild(box);root.appendChild(btn('לשלב הבא ←','primary',showQ));
  fanfare();confetti();
}
function showBonus(){
  clear();var box=el('div','card center');
  box.appendChild(el('div','big bounce','🎁'));
  box.appendChild(el('h2',null,'סיבוב בונוס!'));
  box.appendChild(el('p',null,missed.length===1?'עוד ניסיון לשאלה אחת שהייתה קשה.':'עוד ניסיון ל-'+missed.length+' שאלות שהיו קשות.'));
  root.appendChild(box);
  root.appendChild(btn('יאללה! 💪','primary',function(){list=missed.slice();pos=0;isBonus=true;showQ();}));
  var row=el('div','row');row.appendChild(btn('לדלג','ghost',showEnd));root.appendChild(row);
}
function showEnd(){
  clear();var st=score===N?3:score>=N*.6?2:1,box=el('div','card center'),tp=[];
  box.appendChild(el('div','big',new Array(st+1).join('⭐')));
  box.appendChild(el('h2',null,ADV?'הגעתם! '+T.goal:'סיימתם!'));
  box.appendChild(el('p',null,'עניתם נכון בניסיון ראשון על '+score+' מתוך '+N+' שאלות.'));
  missed.forEach(function(i){var t=Q[i].topic;if(t&&tp.indexOf(t)<0)tp.push(t);});
  if(tp.length)box.appendChild(el('p','again','כדאי לתרגל שוב: '+tp.join(', ')));
  root.appendChild(box);
  var row=el('div','row');
  if(D.learn.length)row.appendChild(btn('ללמוד שוב','ghost',function(){card=0;showLearn();}));
  row.appendChild(btn('לשחק שוב','primary',start));
  root.appendChild(row);
  fanfare();if(st===3)confetti();
}
showIntro();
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

/**
 * A game as the server stores it: either a full HTML document (games created before the
 * templates), or the game's content as JSON, which is rendered here through the template.
 */
export function storedGameHtml(stored: string | undefined): string | undefined {
  if (!stored || !stored.trimStart().startsWith('{')) return stored;
  try {
    const content = JSON.parse(stored) as GameContent;
    if (!Array.isArray(content.questions) || !Array.isArray(content.learn)) return undefined;
    return buildGameHtml(content);
  } catch {
    return undefined;
  }
}
