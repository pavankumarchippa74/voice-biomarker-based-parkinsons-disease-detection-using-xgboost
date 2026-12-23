// Match the 22.05 kHz, centred 2048-sample librosa frames used in app/utils.py.
const N=2048, sr=22050, pi=Math.PI
const zeros=n=>new Float64Array(n)
const win=Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*pi*i/N))
const hz=m=>m<15?m*200/3:1000*Math.exp((m-15)*Math.log(6.4)/27)
const edges=Array.from({length:130},(_,i)=>hz(i*(15+27*Math.log(sr/2000)/Math.log(6.4))/129))
const filters=Array.from({length:128},(_,i)=>{
 const [a,b,c]=edges.slice(i,i+3), weights=[]
 for(let j=Math.ceil(a*N/sr);j*sr/N<c;j++){
 const f=j*sr/N
 weights.push([j,2*Math.min((f-a)/(b-a),(c-f)/(c-b))/(c-a)])
 }
 return weights
})
function spectrum(x){
 const y=zeros(N)
 for(let i=1,j=0;i<N;i++){
 let bit=N>>1
 while(j&bit){j^=bit;bit>>=1}
 j^=bit
 if(i<j)[x[i],x[j]]=[x[j],x[i]]
 }
 for(let n=2;n<=N;n*=2){
 for(let j=0;j<n/2;j++){
 const re=Math.cos(2*pi*j/n),im=-Math.sin(2*pi*j/n)
 for(let i=j;i<N;i+=n){
 const k=i+n/2,u=x[k]*re-y[k]*im,v=x[k]*im+y[k]*re
 x[k]=x[i]-u;y[k]=y[i]-v;x[i]+=u;y[i]+=v
 }
 }
 }
 return x.slice(0,N/2+1).map((v,i)=>Math.hypot(v,y[i]))
}
export function features(samples){
 const frames=[],result=zeros(18)
 let peak=-100
 for(let pos=0;pos<=samples.length;pos+=512){
 const x=zeros(N)
 let energy=0,last=false
 for(let j=0;j<N;j++){
 const i=pos+j-N/2, v=samples[i]??0
 const sign=(samples[Math.max(0,Math.min(samples.length-1,i))]) < -1e-10
 if(j&&sign!==last)result[13]+=1/N
 last=sign
 energy+=v*v;x[j]=v*win[j]
 }
 result[14]+=Math.sqrt(energy/N)
 const mag=spectrum(x),sum=mag.reduce((a,b)=>a+b,0)
 let center=0,varSum=0,roll=0,total=0
 mag.forEach((v,i)=>{center+=v*i*sr/N})
 center/=sum||1
 mag.forEach((v,i)=>{
 varSum+=v*(i*sr/N-center)**2
 if(total<sum*.85)roll=i*sr/N
 total+=v
 })
 result[15]+=center;result[16]+=Math.sqrt(varSum/(sum||1));result[17]+=roll
 const db=filters.map(row=>10*Math.log10(Math.max(1e-10,row.reduce((s,[i,w])=>s+mag[i]**2*w,0))))
 peak=Math.max(peak,...db);frames.push(db)
 }
 for(let k=0;k<13;k++){
 for(let j=0;j<128;j++){
 const basis=Math.cos(pi*k*(j+.5)/128)*Math.sqrt((k?2:1)/128)
 for(const frame of frames)result[k]+=basis*Math.max(peak-80,frame[j])
 }
 }
 return Array.from(result,x=>x/frames.length)
}
export function score(model,values){
 if(values.length!==model.mean.length||!values.every(Number.isFinite))throw Error('Check each input.')
 const scaled=values.map((v,i)=>Math.fround((v-model.mean[i])/model.scale[i]))
 let margin=Math.fround(Math.log(model.base/(1-model.base)))
 for(let node of model.trees){
 while(Array.isArray(node))node=node[scaled[node[0]]<Math.fround(node[1])?2:3]
 margin=Math.fround(margin+Math.fround(node))
 }
 return 1/(1+Math.exp(-margin))
}
