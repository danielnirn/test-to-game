import { gameArt } from './gameArt';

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
  /** The private tutor's lesson ("מורה פרטי"), one card per step, before the quiz. */
  learn: {
    title: string;
    text: string;
    example?: string;
    emoji?: string;
    say?: string;
    sayLang?: string;
    /** A very easy practice question on this card; the child answers it before moving on. */
    check?: { q: string; options: string[]; answer: number; explain?: string };
  }[];
  /** What the tutor says when the lesson opens. */
  tutorIntro?: string;
  /** Short tips for the parent on how to teach the material at home. */
  parentTips?: string[];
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

/** The night-time sky of each world, top to bottom. Every game is drawn over one. */
export const WORLD_SKY: Record<string, [top: string, bottom: string]> = {
  surprise: ['#301365', '#6233a2'],
  space: ['#100b43', '#372674'],
  football: ['#063a39', '#146347'],
  kingdom: ['#5c154d', '#872f5a'],
  unicorns: ['#452264', '#883477'],
  dinosaurs: ['#123e34', '#276047'],
  animals: ['#542531', '#884524'],
  sea: ['#063056', '#066487'],
};

/** The world a game is drawn in; the surprise world when it names none. */
export function gameWorld(theme?: string | null): string {
  return theme && Object.hasOwn(WORLD_SKY, theme) ? theme : 'surprise';
}

const WORLD_STYLE = `
body[data-world]{background-color:#110e3b;color:#faf6ff}
body[data-world]::before{content:"";position:fixed;inset:0;pointer-events:none;z-index:-1;background:radial-gradient(1.6px 1.6px at 18px 32px,#ffdfa7,transparent),radial-gradient(1.3px 1.3px at 72px 48px,#d8c8ff,transparent),radial-gradient(1px 1px at 52px 15px,#a7b5ff,transparent);background-size:143px 159px,93px 117px,81px 87px}
[data-world] #app{padding-top:clamp(14px,4vh,42px)}
[data-world] h1{font-size:17px;color:#ddd5fc;margin:0 0 18px}
[data-world] .launch img{border-radius:0;mask-image:radial-gradient(ellipse 68% 70%,black 66%,transparent 100%)}
[data-world] .launch h2{font-size:34px;color:#ffdb78}
[data-world] .launch p{max-width:22ch}
[data-world] .card{color:#191842;background:#fffcf2;box-shadow:0 6px #a7a0ce;padding:22px 16px;margin:18px 0 24px}
[data-world] .owl{justify-content:center;gap:6px}
[data-world] .owl img{width:86px}
[data-world] .say{background:transparent;color:#fff7db;padding:8px;line-height:1.55}
[data-world] .top{justify-content:space-between;align-items:center}
[data-world] .tag{background:none;color:#efeaff;padding:3px;font-size:16px}
[data-world] .tag:first-child{color:#ffd066}
[data-world] .track{background:none;position:relative;padding:0;margin:20px 0 28px}
[data-world] .track:before{content:"";position:absolute;left:6%;right:6%;border-top:2px dashed #8276b0;z-index:-1}
[data-world] .dot{color:#ffcc44;min-width:0;font-size:16px}
[data-world] .dot:empty:before{width:7px;height:7px;background:#dacdfd;box-shadow:0 0 0 4px var(--deep)}
.dot img{width:clamp(22px,9vw,42px);transform:scaleX(-1)}
[data-world] .ask h2{font-size:clamp(24px,6vw,32px);margin:18px 0 24px;overflow-wrap:anywhere;line-height:1.5}
[data-world] .ask h2.math{font-size:clamp(34px,10vw,48px);direction:ltr;line-height:1.4}
[data-world] .ask .opt{border-radius:17px;background:#ece6ff;color:#211748;font-weight:700;border:2px solid #c5b5fa;box-shadow:0 5px #aa97ec;line-height:1.5}
[data-world] .ask .opt:active{transform:translateY(4px);box-shadow:none}
[data-world] .msg:empty{display:none}
[data-world] .hintb:not(.tipsb){margin-top:24px;border:none;color:#5233b6}
[data-world] .fb{background:#fff8e8;color:#241e45;max-height:65vh;overflow:auto}
[data-world] .fb b{color:#126244}
[data-world] .map .node i{background:none;box-shadow:none;border:none;position:relative}
[data-world] .map .node img{height:84px;width:84px}
[data-world] .map .goal img{width:105px;height:105px}
[data-world] .map .now i{outline:2px dashed #ffcd56;outline-offset:3px}
[data-world] .map .lock i{filter:saturate(.42);opacity:.8}
[data-world] .node small{color:#fff;background:var(--deep);padding:4px 10px;font-size:15px}
[data-world] .node.now small,[data-world] .node.done small{color:#231745;background:#ffcf58}
[data-world] .map{margin-bottom:0}
[data-world] .dock{padding-top:24px}
[data-world] .ribbon{background:none;box-shadow:none;color:#ffda81;transform:none;padding:0;max-width:100%;text-align:center}
[data-world] .endowl{width:150px;margin:0 auto}
[data-world] .endowl img{width:100%}
[data-world] .stars svg{width:53px;height:53px}
[data-world] .stars svg:nth-child(2){width:72px;height:72px;margin-bottom:7px}
[data-world] .stat{background:#eee9ff}
[data-world] .cf{color:#ffcf55}
[data-world] .passage{color:#201847}
[data-world] .opt.ok{background:#096844!important}
[data-world] .opt.bad{opacity:1}
[data-world] .launch img.hero{width:min(62%,27vh);margin:auto;mask-image:none}
[data-world=space] .dock{background:linear-gradient(transparent,#191046 32%)}
[data-world=space] .map .now i:after{content:"";position:absolute;left:-34px;top:-9px;background:var(--ship) center/contain no-repeat;width:54px;height:54px;transform:scaleX(-1)}
@media(max-height:700px){[data-world] #app{padding-top:10px}[data-world] .launch img{max-height:29vh;object-fit:contain}}
body[data-world=space]:after{content:"";position:fixed;pointer-events:none;bottom:0;left:0;right:0;height:min(67vw,42vh);background:var(--ground) center bottom/100% 100% no-repeat;z-index:-1} [data-world] .made{background:var(--deep);color:white;padding:6px 14px}[data-world] .made b{color:#ffda81} [data-world] .tipsb{background:var(--deep)} [data-world] .ask .opt.ok{color:#fff} [data-world] .ghost{background:#fff}
[data-world] .speak{font-size:16px;color:#44278b;background:#ede7ff;min-height:44px}[data-world] .card .owl{justify-content:center}[data-world] .fb .primary{background:#126244;box-shadow:0 4px #064830;color:white}[data-world] .dock{padding-bottom:max(22px,env(safe-area-inset-bottom))}
`;

const STYLE = `
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html{--a:#5B3DF5;--ink:#fff}
body{margin:0;font-family:'Rubik',-apple-system,system-ui,'Segoe UI',Arial,sans-serif;background:linear-gradient(170deg,#7E64FF,#5B3DF5);min-height:100vh;color:#1E1B4B;overflow-x:hidden}
#app{max-width:560px;margin:0 auto;padding:16px 18px 32px}
body.sheet #app{padding-bottom:230px}
body.docked #app{padding-bottom:120px}
.dock{position:fixed;left:0;right:0;bottom:0;z-index:4;padding:12px 18px 22px}
.dock>*{display:block;max-width:524px;margin:0 auto}
h1{font-size:20px;font-weight:900;text-align:center;margin:4px 0 12px;color:var(--ink)}
.card{background:#fff;border-radius:28px;padding:18px 20px 20px;box-shadow:0 8px 0 rgba(18,12,56,.28);margin-bottom:16px}
.center{text-align:center}
.big{font-size:60px;text-align:center;line-height:1.2}
.bounce{animation:bob 1s ease-in-out infinite}
.card h2{margin:6px 0 10px;font-size:24px;font-weight:900;text-align:center;line-height:1.3}
.card p{font-size:19px;line-height:1.6;white-space:pre-line;margin:8px 0;color:#4B4869}
.label{text-align:center;font-size:14px;font-weight:700;color:#4B4869}
.ex{background:#EEF2FF;border-radius:16px;padding:10px 14px;font-size:18px;line-height:1.6;white-space:pre-line;margin-top:8px}
.ex b{display:block;font-size:14px;color:var(--a)}
button{font:inherit;border:0;border-radius:20px;padding:14px 18px;font-size:20px;font-weight:800;cursor:pointer}
button:active{transform:translateY(3px)}
.primary{background:#FFC531;color:#3A2300;width:100%;min-height:60px;box-shadow:0 6px 0 #D98E00;margin-bottom:6px}
.go{background:#107443;color:#fff;width:100%;min-height:62px;font-size:22px;font-weight:900;box-shadow:0 7px 0 #15994A;text-shadow:none;margin-bottom:6px}
.ghost{background:rgba(255,255,255,.95);color:#1E1B4B;border:2px solid #D4D2F0;min-height:56px}
.row{display:flex;gap:10px;margin-top:12px}
.row button{flex:1}
.hud{margin-bottom:12px}
.top{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-bottom:8px}
.tag{display:inline-flex;align-items:center;gap:4px;background:rgba(255,255,255,.95);border-radius:999px;padding:6px 12px;font-size:14px;font-weight:800;color:#1E1B4B}
.tag.hot{background:#FFE7D1;color:#C2410C}
.track{display:flex;align-items:center;background:rgba(255,255,255,.3);border-radius:999px;padding:4px 6px}
.dot{flex:1;height:30px;display:flex;align-items:center;justify-content:center;font-size:17px}
.dot:empty::before{content:'';width:9px;height:9px;border-radius:50%;background:#fff;box-shadow:0 0 0 2px var(--a)}
.dot.here{font-size:27px;animation:bob 1s ease-in-out infinite}
.bar{height:14px;background:rgba(255,255,255,.35);border-radius:999px;overflow:hidden;margin-top:8px}
.bar i{display:block;height:100%;background:#FFC531;border-radius:999px}
.owl{display:flex;align-items:center;gap:10px;margin-bottom:12px}
.owl svg{width:64px;height:64px;flex-shrink:0}
.say{background:#fff;color:#1E1B4B;border-radius:18px 18px 4px 18px;padding:10px 14px;font-size:17px;font-weight:800}
.opt{display:block;width:100%;background:#fff;border:2px solid #D4D2F0;margin:10px 0;text-align:center;color:#1E1B4B;font-size:19px;box-shadow:0 4px 0 #D4D2F0}
.opt.ok{background:#15994A !important;border-color:#15994A !important;color:#fff !important;box-shadow:0 6px 0 #0E6B33 !important;animation:pop .35s}
.opt.bad{background:#C2302A !important;border-color:#C2302A !important;color:#fff !important;box-shadow:0 6px 0 #7F1D1D !important;animation:shake .35s;opacity:.75}
.v1,.v2{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:14px 0 8px}
.v1 .opt,.v2 .opt{margin:0;min-height:96px;border:0;color:#fff;font-size:32px;font-weight:900}
.v1 .opt{border-radius:999px}
.v2 .opt{border-radius:24px}\n.sm .opt{font-size:21px}
.passage{background:#FFFBEB;border-radius:16px;padding:12px;font-size:17px;line-height:1.6;max-height:30vh;overflow:auto;white-space:pre-line;margin-bottom:12px}
.speak{background:#FFF1D0;font-size:22px;padding:8px 14px;margin:4px auto;display:block;border-radius:14px}
.hintb{background:transparent;color:#5B3DF5;border:2px solid #D4D2F0;font-size:16px;font-weight:700;padding:10px 20px;border-radius:999px;display:block;min-height:44px;margin:8px auto 0}
.hint{background:#FFF1D0;color:#3A2300;border-radius:16px;padding:10px 14px;font-size:17px;line-height:1.5;margin-top:8px}
.tcheck{border:3px dashed #D4D2F0}
.tcheck h2{font-size:21px}
.tipsb{background:rgba(255,255,255,.95);margin-top:14px}
.card p.tip{background:#EEF2FF;border-radius:16px;padding:10px 14px;font-size:17px;color:#1E1B4B}
.msg{text-align:center;font-size:19px;font-weight:800;min-height:26px;margin-top:6px;color:#B91C1C}
.fb{display:none;position:fixed;left:0;right:0;bottom:0;z-index:5;background:#DCFCE7;border-radius:28px 28px 0 0;padding:20px 20px 24px;box-shadow:0 -6px 24px rgba(18,12,56,.2)}
.fb.show{display:block;animation:up .3s cubic-bezier(.32,.72,0,1)}
.fb>*{max-width:520px;margin-left:auto;margin-right:auto}
.fb b{display:block;font-size:22px;font-weight:900;color:#15803D}
.fb p{font-size:17px;margin:8px auto 14px;color:#1E1B4B;line-height:1.5}
.fb .primary{background:#15994A;color:#fff;box-shadow:0 6px 0 #0E6B33}
.again{background:#FFF4EC;border-radius:16px;padding:10px;font-size:17px !important;color:#1E1B4B !important}
.ribbon{display:block;width:max-content;margin:8px auto 4px;background:#FFC531;color:#3A2300;font-size:26px;font-weight:900;padding:12px 34px;border-radius:16px;box-shadow:0 6px 0 #D98E00;transform:rotate(-2deg)}
.stars{display:flex;justify-content:center;align-items:flex-end;gap:6px;margin:14px 0 4px}
.stars svg{width:78px;height:78px}.stars svg:nth-child(2){width:104px;height:104px;margin-bottom:18px}
.endowl{display:flex;justify-content:center}.endowl svg{width:120px;height:120px}
.made{display:block;width:max-content;max-width:100%;text-align:center;margin:18px auto 4px;padding:7px 14px;border-radius:999px;background:rgba(255,255,255,.92);font-size:14px;color:#4B4869;text-decoration:none}.made b{color:#5B3DF5}
.stats{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}
.stat{background:#EEF2FF;border-radius:18px;padding:12px 6px;text-align:center}
.stat b{display:block;font-size:26px;font-weight:900}.stat span{font-size:14px;color:#4B4869}
.map{position:relative;margin:4px 0 18px}
.map svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.node{position:absolute;display:flex;flex-direction:column;align-items:center;gap:6px;transform:translate(-50%,-50%)}
.node i{width:68px;height:68px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:28px;font-weight:900}
.node.done i{background:#FFC531;color:#3A2300;box-shadow:0 6px 0 #D98E00}
.node.now i{width:84px;height:84px;background:#107443;color:#fff;border:5px solid #fff;box-shadow:0 7px 0 #15994A,0 0 0 10px rgba(43,196,107,.25);font-size:32px}
.node.lock i{background:rgba(255,255,255,.35);color:#fff;box-shadow:0 6px 0 rgba(0,0,0,.15)}
.node.goal i{background:#FF5A4E;box-shadow:0 6px 0 #B8322A;font-size:34px}
.node small{background:rgba(255,255,255,.95);color:#1E1B4B;font-size:13px;font-weight:800;padding:3px 10px;border-radius:999px;white-space:nowrap}
.node.now small{background:#fff;font-size:15px}
.node.lock small{background:rgba(255,255,255,.35);color:#fff}
.cf{position:fixed;top:-34px;font-size:24px;pointer-events:none;z-index:9;animation:fall 1.4s linear forwards}
@keyframes bob{50%{transform:translateY(-6px)}}
@keyframes pop{0%{transform:scale(.92)}60%{transform:scale(1.05)}100%{transform:scale(1)}}
@keyframes shake{25%{transform:translateX(6px)}75%{transform:translateX(-6px)}}
@keyframes up{from{transform:translateY(100%)}}
@keyframes fall{to{transform:translateY(112vh) rotate(360deg)}}
/* Keep every choice equally sized, even with an odd number of options. */
.v1,.v2{grid-template-columns:repeat(2,minmax(0,1fr))}
.opt{min-width:0;overflow-wrap:anywhere}
.trio{grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
.trio .opt{padding:10px 2px;font-size:clamp(22px,6.8vw,32px);min-height:82px}
.stack{grid-template-columns:1fr;gap:12px}
.stack .opt{min-height:58px;padding:10px}
.launch{color:#fff8e7;text-align:center;padding-bottom:10px}
.launch img{display:block;width:100%;border-radius:24px}
.launch h2{font-size:clamp(30px,8vw,40px);line-height:1.3;margin:20px 0 6px}
.launch p{font-size:18px;line-height:1.55;margin:0 auto 15px;max-width:28ch;color:#e8e2ff}
.launch~.tipsb{color:#eeeaff;background:transparent;border:none;text-decoration:underline;text-underline-offset:5px}
.launch~.ghost{display:block;width:100%;margin-top:14px}
body[data-world] h1{color:#fff6de;margin:10px auto 20px}
body[data-world] .go{background:#ffc531;color:#281a42;box-shadow:0 6px #cd8000}
body[data-world] .card{background:#fffaf0}
body[data-world] .node.now i{background:#6141d6;box-shadow:0 6px #392493,0 0 0 10px #9982ff55}
button:focus-visible{outline:3px solid #111;outline-offset:2px;box-shadow:0 0 0 7px #fff}
@media (prefers-reduced-motion:reduce){.bounce,.dot.here,.opt.ok,.opt.bad,.fb.show{animation:none}.cf{display:none}}
`;

const SCRIPT = `
var TH={
surprise:{a:'#5B3DF5',intro:'יוצאים להרפתקה!',stages:['היער','הנהר','ההר','הפסגה']},
space:{a:'#7E64FF',intro:'ממריאים לחלל!',stages:['כדור הארץ','הירח','מאדים','שבתאי']},
football:{a:'#15994A',intro:'עולים למגרש!',stages:['חימום','מחצית ראשונה','מחצית שנייה','הגמר']},
kingdom:{a:'#9333EA',intro:'יוצאים אל הארמון!',stages:['הכפר','היער הקסום','הגשר','הארמון']},
unicorns:{a:'#DB2777',intro:'דוהרים אל הקשת!',stages:['עמק הפרחים','שביל הקשת','ענן הכוכבים','ארץ חדי הקרן']},
dinosaurs:{a:'#15803D',intro:'יוצאים לג׳ונגל!',stages:['הג׳ונגל','הביצה','המערה','הר הגעש']},
animals:{a:'#D4731A',intro:'יוצאים לטיול!',stages:['הגינה','הפארק','היער','הביתה']},
sea:{a:'#0284C7',intro:'צוללים למעמקים!',stages:['החוף','שונית האלמוגים','המערה','מעמקי הים']}
};
function star(on){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z" fill="'+(on?'#FFC531':'rgba(255,255,255,.35)')+'" stroke="'+(on?'#D98E00':'rgba(0,0,0,.1)')+'" stroke-width="1"/></svg>';}
function svg(cls,html){var e=document.createElement('div');e.className=cls;e.innerHTML=html;return e;}
var T=TH[W],ADV=D.style!=='quiz',Q=D.questions,N=Q.length,S=N<=5?N:Math.ceil(N/Math.ceil(N/4));
var NAME=String(window.playerName||'').slice(0,40),LET=['א','ב','ג','ד','ה','ו'],CHEER=['כל הכבוד!','מעולה!','בדיוק!','יופי של תשובה!'];
var root=document.getElementById('app'),card=0,list=[],pos=0,isBonus=false,score=0,stars=0,streak=0,missed=[],locked=false;
// The pictures along the way: planets in space, Chachmon's things in the other worlds.
var space=W==='space',HERO=W,GOAL=space?'saturn':'win',STOPS=space?['earth','moon','mars','saturn']:['books','tickets','send','wave'],END=T.stages[3];
function art(key){var img=el('img');img.src=ART[key];img.alt='';return img;}
// Chachmon the owl, the app's mascot, who talks to the child during the game.
function guide(key){var a=el('div','owl');a.appendChild(art(key));return a;}
document.body.dataset.world=W;
if(space){document.body.style.setProperty('--ground','url('+ART.ground+')');document.body.style.setProperty('--ship','url('+ART.space+')');}
document.body.style.background='linear-gradient(165deg,'+(space?SKY[0]+',#281966 65%,'+SKY[1]:SKY.join(','))+')';
document.documentElement.style.setProperty('--a',T.a);document.documentElement.style.setProperty('--deep',space?'#2d2261':SKY[0]);
function say(t,l){if(t&&window.speak)window.speak(t,l||D.lang||'he-IL');}
function tone(f,t,d){try{var C=window.AudioContext||window.webkitAudioContext,a=tone.c||(tone.c=new C()),o=a.createOscillator(),g=a.createGain();o.connect(g);g.connect(a.destination);o.frequency.value=f;g.gain.value=.15;o.start(a.currentTime+t);o.stop(a.currentTime+t+d);}catch(e){}}
function beep(ok){if(ok){tone(660,0,.1);tone(990,.1,.16);}else tone(200,0,.3);}
function fanfare(){tone(523,0,.12);tone(659,.12,.12);tone(784,.24,.12);tone(1047,.36,.3);}
function confetti(){for(var k=0;k<14;k++){(function(s){s.style.left=Math.random()*96+'%';s.style.animationDelay=Math.random()*.3+'s';document.body.appendChild(s);setTimeout(function(){s.remove();},1800);})(el('span','cf','✦'));}}
// Math reads left-to-right even inside Hebrew text: isolate every expression as LTR.
function ltrMath(t){return String(t).replace(/(?:[-−]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|\\?(?:,\\d{3})*|_{2,}|□)(?:(?:\\s*[+\\-−–=×÷·*/<>]\\s*|:|\\s+:\\s+)(?:[-−]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|\\?(?:,\\d{3})*|_{2,}|□))*(?:,\\s+(?:[-−]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|\\?(?:,\\d{3})*|_{2,}|□)(?:(?:\\s*[+\\-−–=×÷·*/<>]\\s*|:|\\s+:\\s+)(?:[-−]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|\\?(?:,\\d{3})*|_{2,}|□))*){2,}|(?:[-−]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|\\?(?:,\\d{3})*|_{2,}|□)(?:(?:\\s*[+\\-−–=×÷·*/<>]\\s*|:|\\s+:\\s+)(?:[-−]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|\\?(?:,\\d{3})*|_{2,}|□))+|(?:[-−](?:\\d{1,3}(?:,\\d{3})+|\\d+)|\\d{1,3}(?:,\\d{3})+|\\d{2,})(?:\\.\\d+)?/g,function(m,at,all){var p=/^[-−]/.test(m)&&/[A-Za-z\\u0590-\\u05FF]/.test(all.charAt(at-1))?m.charAt(0):'';return p+'\\u2066'+m.slice(p.length).replace(/\\s+/g,'\\u00A0')+'\\u2069';});}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=ltrMath(text);return e;}
function btn(text,cls,fn){var b=el('button',cls,text);b.onclick=fn;return b;}
function clear(){root.innerHTML='';document.body.className='';root.appendChild(el('h1',null,D.title));window.scrollTo(0,0);}
function hud(p){
  var h=el('div','hud'),top=el('div','top');h.appendChild(top);
  if(isBonus){top.appendChild(el('span','tag','סיבוב בונוס · '+(Math.min(p,list.length-1)+1)+' מתוך '+list.length));return h;}
  if(!ADV){
    top.appendChild(el('span','tag','שאלה '+(Math.min(p,N-1)+1)+' מתוך '+N));
    var b=el('div','bar'),i=el('i');i.style.width=Math.round(p/N*100)+'%';b.appendChild(i);h.appendChild(b);return h;
  }
  var st=Math.min(Math.floor(p/S),Math.ceil(N/S)-1);
  top.appendChild(el('span','tag','★ '+stars));
  top.appendChild(el('span','tag','שלב '+(st+1)+': '+T.stages[Math.min(st,T.stages.length-1)]));
  if(streak>1)top.appendChild(el('span','tag hot','✦ '+streak+' ברצף'));
  var tr=el('div','track');
  for(var j=0;j<=N;j++){
    var d=el('span','dot'+(j===p?' here':''),j<p?'★':'');
    if(j===p||j===N)d.appendChild(art(j===p?HERO:GOAL));
    tr.appendChild(d);
  }
  h.appendChild(tr);return h;
}
function showIntro(){
  clear();var box=el('div','launch'),cover=art(space?'cover':HERO);
  if(space){cover.alt='חכמון ממריא בחללית';cover.width=960;cover.style.height='auto';}else cover.className='hero';
  box.appendChild(cover);
  box.appendChild(el('h2',null,(NAME?NAME+', ':'')+(ADV?T.intro:'מוכנים?')));
  box.appendChild(el('p',null,ADV?'עונים על '+N+' שאלות, אוספים כוכבים ומגיעים עד '+END+'.':N+' שאלות, אחת אחרי השנייה. בהצלחה!'));
  root.appendChild(box);
  root.appendChild(btn(D.learn.length?'ישר למשחק':'מתחילים!','primary',start));
  if(D.learn.length)root.appendChild(btn('שיעור קצר עם חכמון','ghost',function(){card=0;showLearn();}));
  if(TIPS.length)root.appendChild(btn('טיפים להורים','hintb tipsb',showTips));
}
// The private tutor: Chachmon walks the child through the lesson, card by card.
var TIPS=D.parentTips||[],TUTOR=['בואו נמשיך!','שימו לב, זה חשוב!','עכשיו תורכם לנסות','עוד צעד קטן','אתם לומדים מהר!'];
function showLearn(){
  clear();
  var c=D.learn[card],box=el('div','card'),h=el('div','hud'),top=el('div','top'),last=card===D.learn.length-1,done=!c.check;
  top.appendChild(el('span','tag','שיעור עם חכמון · '+(card+1)+' מתוך '+D.learn.length));h.appendChild(top);
  var b=el('div','bar'),bi=el('i');bi.style.width=Math.round((card+1)/D.learn.length*100)+'%';b.appendChild(bi);h.appendChild(b);root.appendChild(h);
  var owl=guide('write');owl.appendChild(el('div','say',card===0?(D.tutorIntro||'שלום! אני חכמון, המורה הפרטי שלכם. בואו נלמד ביחד!'):last?'כמעט סיימנו את השיעור!':TUTOR[(card-1)%TUTOR.length]));root.appendChild(owl);
  // In a language lesson the emoji is the picture of the word being taught.
  if(c.emoji&&c.sayLang)box.appendChild(el('div','big',c.emoji));
  box.appendChild(el('h2',null,c.title));
  box.appendChild(el('p',null,c.text));
  if(c.example){var ex=el('div','ex');ex.appendChild(el('b',null,'ככה עושים את זה'));ex.appendChild(el('span',null,c.example));box.appendChild(ex);}
  box.appendChild(btn('הקראה','speak',function(){say(c.say||c.title+'. '+c.text+(c.example?'. '+c.example:''),c.sayLang);}));
  root.appendChild(box);
  var nb=btn(last?'למשחק!':'הבא','primary',function(){if(!done)return;if(last)start();else{card++;showLearn();}});
  if(c.check){
    var k=c.check,cb=el('div','card tcheck'),msg=el('div','msg',''),ok=el('div','hint',''),opts=el('div','');ok.style.display='none';
    cb.appendChild(el('div','label','נסו בעצמכם'));cb.appendChild(el('h2',null,k.q));
    k.options.forEach(function(o,idx){
      var ob=btn(o,'opt',function(){
        if(done)return;
        if(idx===k.answer){done=true;ob.className='opt ok';beep(true);msg.textContent='';ok.textContent='✓ '+(k.explain||'נכון מאוד!');ok.style.display='block';nb.disabled=false;nb.style.opacity='';}
        else{ob.className='opt bad';ob.disabled=true;beep(false);msg.textContent='כמעט... נסו שוב, אפשר לקרוא שוב למעלה';}
      });
      opts.appendChild(ob);
    });
    cb.appendChild(opts);cb.appendChild(msg);cb.appendChild(ok);root.appendChild(cb);
    nb.disabled=true;nb.style.opacity='.5';
  }
  var row=el('div','row');
  if(card>0)row.appendChild(btn('הקודם','ghost',function(){card--;showLearn();}));
  row.appendChild(nb);
  root.appendChild(row);
}
function showTips(){
  clear();var box=el('div','card');
  box.appendChild(guide('write'));
  box.appendChild(el('h2',null,'להורים: איך להסביר את החומר'));
  TIPS.forEach(function(t){box.appendChild(el('p','tip',t));});
  root.appendChild(box);
  root.appendChild(btn('חזרה','primary',showIntro));
}
function start(){list=Q.map(function(_,k){return k;});pos=0;isBonus=false;score=0;stars=0;streak=0;missed=[];if(ADV&&N>S)showStage();else showQ();}
function showQ(){
  clear();locked=false;
  var i=list[pos],q=Q[i],tried=false,H=hud(pos),long=0;
  root.appendChild(H);
  var owl=guide('wave'),line=el('div','say','מה התשובה?');owl.appendChild(line);root.appendChild(owl);
  if(D.passage)root.appendChild(el('div','passage',D.passage));
  q.options.forEach(function(o){long=Math.max(long,String(o).length);});
  var v=long<=14?(ADV&&!isBonus&&Math.floor(pos/S)%2?1:2):0;
  var box=el('div','card');
  if(ADV)box.appendChild(el('div','label','שאלה '+(pos+1)+' מתוך '+list.length));
  box.classList.add('ask');
  // An equation stands alone; elsewhere the emoji can be what the question asks about ("which colour is this?").
  var math=q.q.length<12&&/^[0-9 ?=+×÷−-]+$/.test(q.q);
  if(q.emoji&&!math)box.appendChild(el('div','big',q.emoji));
  box.appendChild(el('h2',math?'math':null,q.q));
  if(q.say)box.appendChild(btn('הקראה','speak',function(){say(q.say,q.sayLang);}));
  var opts=el('div','v'+v+(v&&long>4?' sm':'')),msg=el('div','msg',''),hint=el('div','hint',q.hint?'רמז · '+q.hint:''),fb=el('div','fb');
  if(v&&q.options.length%2)opts.classList.add(q.options.length===3&&long<=3&&ADV?'trio':'stack');
  hint.style.display='none';
  var hb=q.hint?btn('אפשר רמז?','hintb',function(){hint.style.display='block';hb.style.display='none';}):null;
  q.options.forEach(function(o,idx){
    var b=btn((ADV?'':LET[idx]+'. ')+o,'opt',function(){
      if(locked)return;
      var ok=idx===q.answer;
      if(!isBonus&&window.reportAnswer)window.reportAnswer(q.q,ok,q.topic||D.title,o,q.options[q.answer]);
      if(ok){
        locked=true;b.className='opt ok';beep(true);
        if(!isBonus){if(tried)streak=0;else{score++;stars++;streak++;}}
        if(ADV)confetti();
        var nh=hud(pos+1);root.replaceChild(nh,H);H=nh;
        msg.textContent='';if(hb)hb.style.display='none';line.textContent=tried?'ככה עושים את זה!':'אלוף!';
        fb.appendChild(el('b',null,CHEER[(pos+score)%CHEER.length]));
        if(q.explain)fb.appendChild(el('p',null,q.explain));
        fb.appendChild(btn('ממשיכים','primary',function(){document.body.className='';next();}));
        fb.className='fb show';document.body.className='sheet';
      }else{
        b.className='opt bad';b.disabled=true;beep(false);
        if(!isBonus){tried=true;streak=0;if(missed.indexOf(i)<0)missed.push(i);}
        msg.textContent='כמעט, נסו שוב';line.textContent='ננסה ביחד';
        if(hb){hint.style.display='block';hb.style.display='none';}
      }
    });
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
  // A winding path from the first stage (bottom) up to the goal (top).
  clear();var n=pos/S,all=Math.ceil(N/S),GAP=141,H=all*GAP+138,map=el('div','map'),pts=[];
  map.style.height=H+'px';
  for(var k=0;k<=all;k++)pts.push([k===all?50:k%2?70:30,H-68-k*GAP]);
  function line(a,b,color){return '<polyline points="'+pts.slice(a,b+1).map(function(p){return p[0]+','+p[1];}).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2 16" vector-effect="non-scaling-stroke"/>';}
  map.appendChild(svg('',''));
  map.firstChild.outerHTML='<svg viewBox="0 0 100 '+H+'" preserveAspectRatio="none" aria-hidden="true">'+line(0,all,'rgba(255,255,255,.45)')+line(0,n,'#FFC531')+'</svg>';
  for(var k2=0;k2<=all;k2++){
    var goal=k2===all,cls=goal?'goal':k2<n?'done':k2===n?'now':'lock',node=el('div','node '+cls);
    node.style.left=pts[k2][0]+'%';node.style.top=pts[k2][1]+'px';
    var stop=el('i');
    stop.appendChild(art(goal?(all===4?'win':GOAL):!space&&k2===n?HERO:STOPS[k2]));
    node.appendChild(stop);
    node.appendChild(el('small',null,goal?(all===4?'קו הסיום':'היעד · '+END):(k2<n?'✓ ':'')+T.stages[k2]));
    map.appendChild(node);
  }
  var owl=guide('wave');owl.appendChild(el('div','say',n?'שלב '+n+' הושלם! אספתם '+stars+' כוכבים':'יוצאים לדרך! '+all+' שלבים עד '+END));
  root.appendChild(owl);
  root.appendChild(map);
  var dock=el('div','dock');dock.appendChild(btn('יאללה, לשלב '+(n+1)+'!','go',showQ));root.appendChild(dock);
  document.body.className='docked';
  // On a short screen the map starts below the button: bring the current stop into view.
  var now=map.querySelector('.now').getBoundingClientRect(),room=window.innerHeight-120;
  if(now.bottom>room)window.scrollTo(0,now.bottom+window.scrollY-room+12);
  if(n){fanfare();confetti();}
}
function showBonus(){
  clear();var box=el('div','card center');
  box.appendChild(guide('win'));
  box.appendChild(el('h2',null,'סיבוב בונוס!'));
  box.appendChild(el('p',null,missed.length===1?'עוד ניסיון לשאלה אחת שהייתה קשה.':'עוד ניסיון ל-'+missed.length+' שאלות שהיו קשות.'));
  root.appendChild(box);
  root.appendChild(btn('ננסה שוב','primary',function(){list=missed.slice();pos=0;isBonus=true;showQ();}));
  var row=el('div','row');row.appendChild(btn('לדלג','ghost',showEnd));root.appendChild(row);
}
function showEnd(){
  clear();var st=score===N?3:score>=N*.6?2:1,tp=[];
  root.appendChild(el('div','ribbon',!ADV?'סיימתם!':space?'נחתנו בשבתאי!':'השלמתם את המסע!'));
  root.appendChild(svg('stars',star(st>=1)+star(st>=2)+star(st>=3)));
  var award=el('div','endowl');award.appendChild(art('win'));root.appendChild(award);
  var box=el('div','card center');
  box.appendChild(el('h2',null,NAME?(st>1?'כל הכבוד, '+NAME+'!':NAME+', ממשיכים לתרגל!'):st===3?'עשיתם את זה בגדול!':st===2?'כל הכבוד!':'יפה מאוד, ממשיכים לתרגל!'));
  var g=el('div','stats'),a=el('div','stat'),b=el('div','stat');
  a.appendChild(el('b',null,score+'/'+N));a.appendChild(el('span',null,'נכון בניסיון ראשון'));
  b.appendChild(el('b',null,'★ '+stars));b.appendChild(el('span',null,'כוכבים'));
  g.appendChild(a);g.appendChild(b);box.appendChild(g);
  missed.forEach(function(i){var t=Q[i].topic;if(t&&tp.indexOf(t)<0)tp.push(t);});
  if(tp.length)box.appendChild(el('p','again','כדאי לתרגל שוב: '+tp.join(', ')));
  root.appendChild(box);
  root.appendChild(btn('לשחק שוב','go',start));
  if(D.learn.length){var row=el('div','row');row.appendChild(btn('חזרה לשיעור','ghost',function(){card=0;showLearn();}));root.appendChild(row);}
  // Every finished game tells the grown-ups nearby where it came from.
  var made=el('a','made','נוצר ב-');made.href='https://hatzilu.app';made.target='_blank';made.rel='noopener';
  made.appendChild(el('b',null,'hatzilu.app'));made.appendChild(document.createTextNode(' · הכינו משחק משלכם'));root.appendChild(made);
  fanfare();if(st===3)confetti();
}
showIntro();
`;

/** Only the drawings this game shows, since they travel inside its page. */
function artFor(world: string, quiz: boolean): Partial<typeof gameArt> {
  const keys: (keyof typeof gameArt)[] = ['wave', 'write', 'win', world as keyof typeof gameArt];
  if (world === 'space') keys.push('cover', 'ground');
  if (!quiz) keys.push(...(world === 'space' ? (['earth', 'moon', 'mars', 'saturn'] as const) : (['books', 'tickets', 'send'] as const)));
  return Object.fromEntries(keys.map((k) => [k, gameArt[k]]));
}

export function buildGameHtml(content: GameContent): string {
  const world = gameWorld(content.theme);
  const data = JSON.stringify(content).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<title>${content.title.replace(/[<&]/g, '')}</title>
<style>${STYLE}${WORLD_STYLE}</style>
</head>
<body>
<div id="app"></div>
<script>var ART=${JSON.stringify(artFor(world, content.style === 'quiz'))};var W=${JSON.stringify(world)},SKY=${JSON.stringify(WORLD_SKY[world])};var D=${data};${SCRIPT}</script>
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
