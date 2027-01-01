/* A real small act, with a prediction, another person's agency, and a return. No analytics. */
(function(){
"use strict";
const $=s=>document.querySelector(s), stage=$("#experience-stage"), status=$("#experience-status");
const key="mtsite:experience:v1", names=["Soul","Brain","Heart","Muscles","Nerves"];
const paths=[
 {name:"Listen to someone", question:"Ask someone: What would you like me to understand? Give them time to answer, without interrupting.", action:"Listen for two minutes without trying to solve anything. Ask whether you understood them correctly.", alternate:"Offer to listen whenever they are ready. Accept a no."},
 {name:"Make room for someone", question:"Ask someone: What is making it hard for you to take part?",action:"Remove one barrier they actually identified, if they want your help.",alternate:"Offer a choice of ways to take part, including not taking part."},
 {name:"Give something useful", question:"Ask someone: What would be useful to you right now?",action:"Give or do one small thing they requested, with their permission.",alternate:"Offer something specific, with no obligation to accept."}
];
const predictions=["They will welcome it","They may want something different","I am not sure yet"];
const heart=["I heard what they wanted","They said no or wanted space","I have not heard from them yet"];
const responses=["It matched my expectation","Something surprised me","I still need to find out"];
const blank=()=>({step:0,path:null,prediction:null,heart:null,done:null,response:null});
function read(store){try{const x=JSON.parse(store().getItem(key));if(!x||!Number.isInteger(x.step)||x.step<0||x.step>4)return null;
 for(const k of ["path","prediction","heart","response"])if(x[k]!==null&&(!Number.isInteger(x[k])||x[k]<0||x[k]>2))return null;
 if(x.done!==null&&typeof x.done!=="boolean")return null;
 if((x.step>0&&x.path===null)||(x.step>1&&x.prediction===null)||(x.step>2&&x.heart===null)||(x.step>3&&x.done===null)||(x.response!==null&&x.done!==true))return null;
 return x;}catch(e){return null}}
const session=()=>window.sessionStorage, local=()=>window.localStorage;
let voiceConsent=false;
let saved=read(local), data=saved||read(session)||blank(), remember=!!saved, speaking=false, audioMode=false, utterance=null, recognition=null, currentChoices=[], currentSpeech="";
const rememberBox=$("#experience-remember"), hear=$("#experience-hear"), mic=$("#experience-mic"), back=$("#experience-back");
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition, synth=window.speechSynthesis;
function write(store,value){try{if(value)store().setItem(key,JSON.stringify(value));else store().removeItem(key);return true}catch(e){return false}}
function persist(){
 const inTab=write(session,data);
 if(remember && !write(local,data)){
  remember=false;rememberBox.checked=false;
  status.textContent=inTab?"This browser can only keep your choices in this tab.":"Your choices are available only while this page stays open.";
 }else if(!inTab && !remember)status.textContent="Keep this page open. Your browser could not save your place.";
}
// A second open tab must never re-create a journey the visitor cleared.
addEventListener("storage",event=>{
 if(event.key!==key && event.key!==null)return;
 if(event.newValue===null && remember){
  remember=false;data=blank();write(session,null);draw();
  status.textContent="Device saving was turned off in another tab.";
 }else if(remember){
  const latest=read(local);
  if(latest){data=latest;write(session,data);draw();status.textContent="Your journey was updated in another tab."}
 }
});
function node(tag,text,attrs={}){const n=document.createElement(tag);n.textContent=text;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n}
function link(text,href){stage.append(node("a",text,{href,class:"way"}))}
function stopSpeech(){const old=utterance;utterance=null;if(old&&synth)synth.cancel();speaking=false;hear.querySelector("span").textContent="Hear this step"}
function cancelMic(){if(recognition){const r=recognition;recognition=null;try{r.abort()}catch(e){}}mic.querySelector("span").textContent="Speak a choice"}
function speak(){if(!synth||!window.SpeechSynthesisUtterance)return;cancelMic();stopSpeech();const u=new SpeechSynthesisUtterance(currentSpeech);utterance=u;u.lang="en-US";u.rate=.93;u.onend=()=>{if(utterance===u){utterance=null;speaking=false;hear.querySelector("span").textContent="Hear this step"}};
 u.onerror=()=>{if(utterance===u){audioMode=false;u.onend();status.textContent="Your browser could not play this step. Try again or use the buttons."}};speaking=true;hear.querySelector("span").textContent="Stop speaking";try{synth.speak(u)}catch(e){u.onerror()}}
function change(k,v,next){if(data[k]!==v){const keys=["path","prediction","heart","done","response"];for(const n of keys.slice(keys.indexOf(k)+1))data[n]=null;data[k]=v}data.step=next;draw(true)}
function newJourney(){data=blank();draw(true)}
function draw(focus=false){
 stopSpeech();cancelMic();status.textContent="";stage.replaceChildren();currentChoices=[];
 const i=data.step,p=paths[data.path];document.body.dataset.step=i;
 document.querySelectorAll(".experience-steps li").forEach((l,k)=>{l.classList.toggle("passed",k<i);if(k===i)l.setAttribute("aria-current","step");else l.removeAttribute("aria-current")});
 let title, detail, choices, selected=null;
 if(i===0){title="What moves you today?";detail="Think of someone. What could you do for them?";choices=paths.map((p,k)=>[p.name,()=>change("path",k,1)]);selected=data.path}
 else if(i===1){title="What do you expect?";detail="Make a prediction. How might they respond when you offer to "+["listen","make room for them","help"][data.path]+"?";choices=predictions.map((t,k)=>[t,()=>change("prediction",k,2)]);selected=data.prediction}
 else if(i===2){title="Make room for their answer.";detail=p.question;choices=heart.map((t,k)=>[t,()=>change("heart",k,3)]);selected=data.heart}
 else if(i===3){title="Make it real.";detail=data.heart===0?p.action:data.heart===1?"Respect their answer. Give them the space they asked for.":p.alternate;choices=[["I have done this",()=>change("done",true,4)],["I will come back to this",()=>change("done",false,4)]];selected=data.done===null?null:data.done?0:1}
 else if(!data.done){title="Leave the door open.";detail="Keep this tab open or save your place below. Come back when you’ve had a chance to act.";choices=[["I have done it now",()=>change("done",true,4)],["Go back to my act",()=>{data.step=3;draw(true)}]]}
 else if(data.response===null){title="What happened?";detail="Your prediction was: “"+predictions[data.prediction]+".” Notice what actually happened.";choices=responses.map((t,k)=>[t,()=>change("response",k,4)])}
 else{title="What you learned moves you again.";detail=[
  "It went as you expected. Ask them what they would like you to keep doing.",
  "Something surprised you. What did you hear that you couldn’t have predicted?",
  "You’re still waiting. Give them time. You can return here when you know more."
 ][data.response];choices=[["Begin another movement",newJourney],["Revisit my response",()=>{data.response=null;draw(true)}]]}
 const h=node("h1",title,{tabindex:"-1"});stage.append(h,node("p",detail));
 choices.forEach(([text,fn],k)=>{const b=node("button","",{type:"button",class:"experience-choice btn"});b.append(node("span",String(k+1),{class:"choice-number"})," ",node("span",text));if(selected===k)b.setAttribute("aria-current","true");b.onclick=fn;stage.append(b);currentChoices.push(b)});
 if((i===2||i===3)&&data.heart!==1){link("Invite someone through the family shelf","../library/open/");link("Ask for a perspective from the books","../library/#desk")}
 if(i===4){link("Write a fuller reflection","../move/");if(data.done&&data.response!==null)link("Visit the wall of human action","../wall/")}
 currentSpeech=names[i]+". "+title+" "+detail+" "+choices.map(([t],k)=>"Choice "+(k+1)+". "+t+".").join(" ")+((i===2||i===3)&&data.heart!==1?" You can also open the family shelf or the reading desk.":i===4?" You can also write a fuller reflection.":"");
 back.hidden=i===0;rememberBox.checked=remember;if(focus)persist();
 if(focus){h.focus({preventScroll:true});const panel=$(".experience-panel");if(panel.getBoundingClientRect().top<0||currentChoices[0].getBoundingClientRect().bottom>innerHeight)panel.scrollIntoView({block:"start",behavior:"instant"});if(audioMode)speak()}
}
hear.hidden=!synth||!window.SpeechSynthesisUtterance;
mic.hidden=!Speech;
hear.onclick=()=>{if(speaking){audioMode=false;stopSpeech()}else{audioMode=true;speak()}};
back.onclick=()=>{if(data.step>0){data.step--;draw(true)}};
rememberBox.checked=remember;
rememberBox.onchange=()=>{
 status.textContent="";remember=rememberBox.checked;
 if(!remember && !write(local,null)){status.textContent="The browser could not remove the saved copy. Check your site data settings.";return}
 persist();
 if(!status.textContent)status.textContent=remember?"Your journey will be remembered in this browser.":"Your journey is kept only in this tab.";
};
$("#experience-reset").onclick=()=>{if(!confirm("Clear this journey from this tab and device?"))return;remember=false;audioMode=false;
 const removed=write(local,null);write(session,null);newJourney();
 status.textContent=removed?"Journey cleared.":"The page has reset. Check site data settings to clear the saved copy."};
mic.onclick=()=>{
 if(recognition){cancelMic();status.textContent="";return} if(!voiceConsent){if(!confirm("Voice choices may be processed by your browser’s speech service. Speak choice numbers or commands only. Continue?"))return;voiceConsent=true;} stopSpeech();
 let r;
 try{r=new Speech()}catch(e){status.textContent="Voice input is unavailable. Use the buttons instead.";return}
 recognition=r;r.lang="en-US";r.interimResults=false;r.maxAlternatives=1;
 r.onstart=()=>{if(recognition!==r)return;mic.querySelector("span").textContent="Stop listening";status.textContent="Listening. Say one, two, three, back, or hear."};
 r.onresult=e=>{if(recognition!==r)return;const words=e.results[0][0].transcript.toLowerCase().trim().replace(/[.!?]/g,"");cancelMic();const match=words.match(/^(?:choice |option )?(one|two|three|1|2|3)$/);const n=match?({"one":1,"two":2,"three":3,"1":1,"2":2,"3":3}[match[1]]):0;
 if(n&&currentChoices[n-1]){audioMode=true;currentChoices[n-1].click();}else if(words==="back"&&!back.hidden)back.click();else if(words==="hear"||words==="repeat"){audioMode=true;speak()}else status.textContent="Choice not recognised. Try again or use a button."};
 r.onerror=()=>{if(recognition===r){cancelMic();status.textContent="Voice input is unavailable. All choices work by touch or keyboard."}};
 r.onend=()=>{if(recognition===r){recognition=null;mic.querySelector("span").textContent="Speak a choice";status.textContent="No choice heard. Try again or use a button."}};
 try{r.start()}catch(e){cancelMic();status.textContent="Voice input could not start."}
};
addEventListener("pagehide",()=>{stopSpeech();cancelMic()});
document.querySelectorAll("#listen,#eyes,#eyes1,#free,#free1").forEach(b=>b.addEventListener("click",()=>{audioMode=false;stopSpeech();cancelMic()}));
$(".experience-voice").hidden=false;
$("#experience-controls").hidden=false;
draw();
})();
