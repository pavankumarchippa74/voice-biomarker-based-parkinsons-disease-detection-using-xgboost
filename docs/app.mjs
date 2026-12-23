import {features,score} from './model.mjs'
const $=s=>document.querySelector(s)
const audio=$('audio'),status=$('#status'),run=$('#run'),record=$('#record')
let samples,recorder,timer,mode='audio',busy=false,models
const labels=Array.from({length:13},(_,i)=>'MFCC '+i).concat(['Zero crossing rate','RMS energy','Centroid (Hz)','Bandwidth (Hz)','Rolloff (Hz)'])
function wave(data){
 const c=$('canvas').getContext('2d')
 c.clearRect(0,0,1080,250)
 for(let x=0;x<180;x++){
 let amp=0
 if(data){
 for(let i=Math.floor(x*data.length/180);i<(x+1)*data.length/180;i++)amp=Math.max(amp,Math.abs(data[i]))
 }else amp=.07+.55*Math.sin(Math.PI*x/180)**2*Math.abs(Math.sin(x*.085)*Math.cos(x*.81))
 const h=Math.min(114,2+amp*155)
 c.fillStyle=data?'#87efcc':'#72baad'
 c.fillRect(x*6,125-h,3,h*2)
 }
}
function clear(){
 $('#meter').hidden=$('details').hidden=true
 $('#score').textContent='Ready to explore'
 $('#description').textContent='Analyze a sample to view the raw XGBoost score and the measurements used.'
 status.textContent=''
}
function update(){
 run.disabled=busy||!models||(mode==='audio'&&!samples)
 for(const id of ['voice','numbers','upload','sample'])$('#'+id).disabled=busy
 record.disabled=busy&&recorder?.state!=='recording'
}
function change(next){
 mode=next;clear()
 $('#clip').hidden=mode!=='audio';$('#fields').hidden=mode==='audio'
 $('#voice').setAttribute('aria-pressed',mode==='audio')
 $('#numbers').setAttribute('aria-pressed',mode==='values')
 run.textContent=mode==='audio'?'Analyze sample →':'Analyze measurements →'
 update()
}
$('#voice').onclick=()=>change('audio')
$('#numbers').onclick=()=>change('values')
$('#reset').onclick=()=>location.reload()
$('#fields').oninput=clear
$('#fields').onsubmit=e=>e.preventDefault()
function resetClip(){
 clear();samples=null;wave()
 audio.pause();URL.revokeObjectURL(audio.src);audio.removeAttribute('src');audio.hidden=true
 $('#name').textContent='Choose a file or record up to 30 seconds.'
}
async function decode(file){
 resetClip();busy=true;update()
 try{
 if(file.size>10485760)throw Error('Choose a file under 10 MB.')
 const ctx=new OfflineAudioContext(1,1,22050)
 const buf=await ctx.decodeAudioData(await file.arrayBuffer())
 if(buf.duration<.5)throw Error('Record at least half a second of audio.')
 if(buf.duration>30.5)throw Error('Choose a clip of 30 seconds or less.')
 const x=new Float32Array(Math.min(buf.length,22050*30))
 for(let i=0;i<buf.numberOfChannels;i++){
 const y=buf.getChannelData(i)
 for(let j=0;j<x.length;j++)x[j]+=y[j]/buf.numberOfChannels
 }
 if(!x.some(v=>Math.abs(v)>.0001))throw Error('The clip is silent. Try another sample.')
 samples=x;wave(x);audio.src=URL.createObjectURL(file);audio.hidden=false
 $('#name').textContent=(file.name||'Microphone recording')+' · '+(x.length/22050).toFixed(1)+' s'
 }catch(e){status.textContent=e.message||'Cannot read audio. Try WAV.'}
 finally{busy=false;update()}
}
$('#upload').onclick=()=>$('#file').click()
$('#file').onchange=e=>{if(e.target.files.length)decode(e.target.files[0]);e.target.value=''}
$('#sample').onclick=()=>{
 resetClip()
 samples=Float32Array.from({length:22050*3},(_,i)=>.24*Math.sin(2*Math.PI*230*i/22050)*Math.sin(Math.PI*i/66150)**2)
 $('#name').textContent='Synthetic tone · 3.0 s · For testing only'
 wave(samples);update()
}
record.onclick=async()=>{
 if(recorder?.state==='recording'){recorder.stop();update();return}
 resetClip();busy=true;update()
 let stream
 try{
 stream=await navigator.mediaDevices.getUserMedia({audio:true})
 recorder=new MediaRecorder(stream)
 const chunks=[]
 recorder.ondataavailable=e=>chunks.push(e.data)
 recorder.onstop=()=>{
 clearInterval(timer);stream.getTracks().forEach(t=>t.stop())
 record.textContent='● Record'
 decode(new Blob(chunks,{type:recorder.mimeType}))
 }
 recorder.start();update()
 let count=30
 record.textContent='■ Stop · 30 s'
 timer=setInterval(()=>{
 record.textContent='■ Stop · '+(--count)+' s'
 if(count<=0&&recorder.state==='recording')recorder.stop()
 },1000)
 }catch{
 stream?.getTracks().forEach(t=>t.stop())
 status.textContent='Microphone unavailable. Allow access or choose a file.'
 busy=false;update()
 }
}
run.onclick=()=>{
 clear()
 if(mode==='values'&&!$('#fields').reportValidity())return
 try{
 const model=models[mode]
 const x=mode==='audio'?features(samples):Array.from($('#inputs').children,l=>l.querySelector('input').valueAsNumber)
 const value=score(model,x)
 $('#score').textContent='Score '+value.toFixed(4)
 $('progress').value=value
 $('#description').textContent='Class 1 represents the Parkinson’s label in the training data. Scores closer to 1 favor that label. Audio quality and recording conditions can change the result.'
 $('#meter').hidden=$('details').hidden=false
 $('dl').replaceChildren()
 x.forEach((v,i)=>{
 const dt=document.createElement('dt'),dd=document.createElement('dd')
 dt.textContent=(model.fields||labels)[i];dd.textContent=Number(v.toPrecision(5))
 $('dl').append(dt,dd)
 })
 if(innerWidth<=720)$('aside').scrollIntoView()
 }catch(e){status.textContent=e.message}
}
wave()
try{
 const [audioModel,values]=await Promise.all(['audio','values'].map(async k=>(await fetch(k+'.json')).json()))
 models={audio:audioModel,values}
 for(const field of values.fields){
 const label=document.createElement('label'),input=document.createElement('input')
 label.textContent=field;input.type='number';input.step='any';input.required=true
 label.append(input);$('#inputs').append(label)
 }
 update()
}catch{status.textContent='Model files unavailable. Reload to try again.'}
