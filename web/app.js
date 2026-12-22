
const $=id=>document.getElementById(id),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={link:'M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',date:'M3 6h18v15H3zM7 3v6M17 3v6M3 11h18',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',tag:'M3 3h9l10 10-9 9L3 12zM8 8h.1',clock:'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0'}
const icon=n=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]}"/></svg>`
const zone='America/Chicago',day=86400000
const chicagoClock = new Intl.DateTimeFormat('en-US', {timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
function local(ms){
 const p = Object.fromEntries(chicagoClock.formatToParts(ms).map(({type,value})=>[type,value]))
 return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute
}
const date=n=>new Date(Date.parse(local(Date.now()).slice(0,10))+day*n).toISOString().slice(0,10)
const pretty=d=>new Date(d+'T00:00Z').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
const time=t=>((+t.slice(0,2)%12)||12)+t.slice(2)+(+t.slice(0,2)>=12?' pm':' am')
function instant(d,t){
 const wall=d+'T'+t
 const possible=[5,6].map(h=>Date.parse(wall+'Z')+h*3600000).filter(ms=>isFinite(ms)&&local(ms)===wall)
 return possible.length===1?possible[0]:NaN
}
let page=0,sel=0,mode=0,recent=true
const projects=['AI safety','Writing','Personal','Inbox'],colors=['#14674f','#6754a4','#a25325','#296891','#934268']
const tasks=[['Check the last ten examples',0,'14:00',90],['Send results to Mira',0,'20:00'],['Draft the methods section',1,'23:59',75],['Book a climbing session',2,'23:59']].map(([name,k,t,p])=>({name,k,t,p,d:date(0),tags:[]}))
const qs=[['Will the evaluation report be public?','Public report',0,65,4,[0,1,2],'research'],['Will a reviewer reproduce the result?','Replication',0,40,9,[0,1],'research'],['Will I publish two essays this month?','Two essays',1,80,17,[2],'publishing'],['Will I climb three times this week?','Climbing',2,75,6,[3],'health']].map(([name,label,k,p,d,links,tg],i)=>{
 const t=i?'23:59':'20:00'
 return {name,label,k,p,d:date(d),t,end:instant(date(d),t),links,tags:[tg],history:[{p,at:Date.now()-day}]}
})
tasks.forEach((t,i)=>t.tags=[['research'],['research'],['publishing'],['health']][i])
for(const [name,k,days,t,j] of [['Check the public link',0,3,'17:00',0],['Follow up with the reviewer',0,7,'15:00',1],['Edit the second essay',1,12,'10:00',2],['Plan the weekend climb',2,5,'16:00',3]]){
 qs[j].links.push(tasks.push({name,k,d:date(days),t,tags:[...qs[j].tags]})-1)
}
let seed=123,rand=()=> (seed=seed*16807%2147483647)/2147483647
const past=Array.from({length:185},(_,i)=>{let k=i%3,p=(1+Math.floor(rand()*9))/10,b=Math.max(.05,Math.min(.95,p+(rand()-.5)*.35)),y=+(rand()<b+[-.21,-.07,.07][k]),end=-Math.floor(rand()*330)-1;return {k,tags:[['research','publishing','health'][k],i%2?'weekly':'monthly'],end,parts:[[p,.7],[b,.3]],y}})
let selectedProjects=[],selectedTags=[],sortOrder=0,showTimeline=false,offset=0
const compact=window.matchMedia('(max-width:1120px)')
let showFilters=!compact.matches
compact.onchange=()=>{showFilters=!compact.matches;render()}
function matchesProject(x){return !selectedProjects.length||selectedProjects.includes(projects[x.k])}
function matchesTag(x){return !selectedTags.length||x.tags.some(t=>selectedTags.includes(t))}
const match=x=>!!x&&matchesProject(x)&&matchesTag(x)
const destination=()=>selectedProjects.length===1?selectedProjects[0]:'Inbox'
function clearFilters(){selectedProjects=[];selectedTags=[];filterChange()}
function toggleFacet(isProject,i){
 const set=isProject?selectedProjects:selectedTags,value=(isProject?projects:tags())[i]
 if(i===-1)set.length=0
 else if(set.includes(value))set.splice(set.indexOf(value),1)
 else set.push(value)
 filterChange()
}
function facets(){
 const items=page===2?(taskReport?taskRows():past):page===1?qs:[...tasks,...qs]
 const summary=[...selectedProjects,...selectedTags.map(t=>'@'+t)]
 const group=isProject=>{
 const rows=items.filter(isProject?matchesTag:matchesProject),selected=isProject?selectedProjects:selectedTags
 const values=isProject?projects:tags()
 return [isProject?'All projects':'All tags',...values].map((name,n)=>{
 const i=n-1,active=n?selected.includes(name):!selected.length
 const count=rows.filter(x=>!n||(isProject?x.k===i:x.tags.includes(name))).length
 const sym=n?(isProject?'<i class=dot style="--accent:'+color(i)+'"></i>':icon('tag')):''
 const filter = `<button class="facet ${active?'on':''}" aria-pressed="${active}" onclick="toggleFacet(${isProject},${i})">${sym}<span class=grow>${esc(name)}</span>${active&&n?'✓':''}<small class=count>${count}</small></button>`
 if (!isProject || !n || name === 'Inbox') return filter
 return `<div class=projectRow oncontextmenu="showProjectMenu(event,${i})">${filter}
   <button class="projectActions plain" id="projectActions${i}" aria-label="Actions for ${esc(name)}" title="Project actions"
     aria-haspopup="menu" aria-controls="projectMenu" aria-expanded="false" onclick="showProjectMenu(event,${i})">•••</button></div>`
 }).join('')
 }
 return `<details ${showFilters?'open':''} ontoggle="showFilters=this.open"><summary>${'☷'} Projects & tags${summary.length?' · '+esc(summary.join(', ')):''}</summary>
 <div class=row><span class="kicker grow">Projects</span><button class="link plain mini" onclick="newProject(false)">＋ New</button></div>${group(true)}
 <hr><div class=row><span class=kicker>Tags</span></div>${group(false)}
 ${summary.length?'<button class="plain link" onclick="clearFilters()">Clear filters ×</button>':''}
 <p class=sub>Choose several projects or tags. Matches any selected project and any selected tag.</p></details>`
}
function viewSwitch(){
 return `<div class=segment><button class="${showTimeline?'':'on'}" onclick="showTimeline=false;render()">☰ List</button><button class="${showTimeline?'on':''}" onclick="showTimeline=true;render()">${icon('date')} Timeline</button></div>`
}
function order(a,b){return sortOrder===2?(b.history[0].at-a.history[0].at||qs.indexOf(b)-qs.indexOf(a)):sortOrder===1?b.end-a.end:a.end-b.end}
function sortMenu(){
 return `<select class=sort aria-label="Sort predictions" onchange="sortOrder=this.selectedIndex;render()">${['Due soonest','Due latest','Newest first'].map((s,i)=>`<option ${sortOrder===i?'selected':''}>${s}</option>`).join('')}</select>`
}
const shortDate=d=>new Date(d+'T00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
function drawTimeline(list){
 const dates=Array.from({length:21},(_,i)=>date(i+offset))
 const cells=header=>dates.map(d=>{
 const day=new Date(d).getUTCDay()
 return `<div class="cell ${d===date(0)?'now':day===0||day===6?'weekend':''}" title="${pretty(d)}">${header?'<small>'+'SMTWTFS'[day]+'</small>'+Number(d.slice(8)):''}</div>`
 }).join('')
 function lane(q,ids){
 const j=qs.indexOf(q),accent=q?color(j):'#596b63'
 const left=q?Math.max(0,(Date.parse(local(q.history[0].at).slice(0,10))-Date.parse(dates[0]))/day+.5):0
 const right=q?Math.min(21,(Date.parse(q.d)-Date.parse(dates[0]))/day+.5):0
 const name=q?esc(q.label):'Other tasks'
 return `<div class="lane ${sel===j?'active':''}" style="--accent:${accent}">
 <button class=laneName ${q?'onclick="focusLane('+j+')" title="'+esc(q.name)+' · '+deadline(q)+'"':'onclick="showOther()"'}><i class=dot></i><span class=grow>${name}</span><b>${q?q.p+'%':ids.length}</b></button>
 <div class=days>${cells(false)}
 ${right>left?`<i class=bar style="--left:${100*left/21}%;--w:${100*(right-left)/21}%"></i>`:''}
 ${dates.map((d,i)=>{
 const due=ids.filter(k=>tasks[k].d===d),finish=q?.d===d,xy='--x:'+100*(i+.5)/21+'%',stack=finish&&due.length?' stack':'',done=due.length&&due.every(k=>tasks[k].done)
 const tip=due.map(k=>esc(tasks[k].name)+' · '+time(tasks[k].t)).join(' / ')
 const late=q&&due.some(k=>d+tasks[k].t>q.d+q.t)
 return (due.length?`<button class="mark ${done?'checked':late?'late':''}${stack}" title="${tip}" aria-label="${tip}" style="${xy}" onclick="dayTasks([${due}],${j})">${done?'✓':due.length>1?due.length:''}</button>`:'')+
 (finish?`<button class="mark finish${stack}" title="${esc(q.name)} · ${deadline(q)}" aria-label="Deadline for ${name} · ${deadline(q)}" style="${xy}" onclick="pick(${j})">◆</button>`:'')
 }).join('')}</div></div>`
 }
 const other=tasks.flatMap((t,i)=>match(t)&&!list.some(q=>q.links.includes(i))?[i]:[])
 return `<section class=board id=laneBoard><div class=row><h2 class=grow>${shortDate(dates[0])}${dates[0].slice(0,4)===dates[20].slice(0,4)?'':', '+dates[0].slice(0,4)} – ${shortDate(dates[20])}, ${dates[20].slice(0,4)}</h2>${sortMenu()}
 <div class=row><button class=mini aria-label="Previous week" onclick="offset-=7;render()">←</button><button class=mini onclick="offset=0;render()">Today</button><button class=mini aria-label="Next week" onclick="offset+=7;render()">→</button></div></div>
 <div class=calendar><div class=axis><div class="laneName kicker">Forecast window</div><div class=days>${cells(true)}</div></div>
 ${list.map(q=>lane(q,q.links)).join('')}${!page&&other.length?lane(null,other):''}</div>
 <div class="row legend">${list.some(q=>q.links.some(i=>!tasks[i].done&&tasks[i].d+tasks[i].t>q.d+q.t))?'<span style="color:#b94a28">□ After deadline</span>':''}<span><b>□</b> Task due</span><span><b>✓</b> Done</span><span><b>◆</b> Locked deadline</span><span>Select a square to review or reschedule tasks.</span></div></section>`
}
function focusLane(j){
 const d=qs[j].d
 if(d<date(offset)||d>date(offset+20))offset=Math.max(0,(Date.parse(d)-Date.parse(date(0)))/day-14)
 sel=j;render()
 document.querySelector(".lane.active .finish")?.scrollIntoView({inline:"nearest",block:"nearest"})
 $('detail').scrollIntoView({block:'nearest'})
}
function showOther(){dayTasks(tasks.flatMap((t,i)=>match(t)&&!qs.some(q=>match(q)&&q.links.includes(i))?[i]:[]),-1)}
function dayTasks(ids,j){
 popup(j<0?'Other tasks':esc(qs[j].label),`<p class=muted>${j<0?'Tasks outside the visible predictions.':'Forecast closes '+deadline(qs[j])+'. Moving a task keeps that deadline fixed.'}</p>${ids.map(i=>`<div class="row item"><input type="checkbox" aria-label="Complete ${esc(tasks[i].name)}" ${tasks[i].done?'checked':''} onchange="$('modal').close();complete(${i},this.checked,this)"><div class=grow>${esc(tasks[i].name)}${meta(tasks[i])}</div><button class=mini onclick="scheduleTask(${i})">Reschedule</button></div>`).join('')}`)
}
function scheduleTask(i){
 const t=tasks[i]
 popup('Reschedule task',`<form id=move><p>${esc(t.name)}</p><div class=row><label class=grow>Date<input id=moveDate type=date required value="${t.d}"></label><label class=grow>Chicago time<input id=moveTime type=time required value="${t.t}"></label></div><p class=muted id=warning></p><button class=primary id=moveSave>Save due date</button></form>`)
 function check(){
 const end=instant($('moveDate').value,$('moveTime').value)
 const late=qs.filter(q=>q.links.includes(i)&&end>q.end)
 $('moveSave').disabled=!isFinite(end)
 $('warning').textContent=!isFinite(end)?'Choose an unambiguous Chicago time.':late.length?'After the locked deadline for '+late.map(q=>q.label).join(', ')+'. The prediction will still close as scheduled.':'Prediction deadlines stay locked.'
 if(t.estimate)$('warning').textContent+=' Follow-through uses '+deadline(t.estimate)+' CT.'
 }
 check();$('move').oninput=check
 $('move').onsubmit=e=>{e.preventDefault();t.d=$('moveDate').value;t.t=$('moveTime').value;$('modal').close();render()}
}
function record(q,p,at){
 if(at<q.end&&Number.isInteger(p)&&p>=0&&p<=100&&p!==q.p){q.history.push({p,at});q.p=p}
}
function openLinks(fromQ,i){
 const items=fromQ?tasks:qs,creating=i===-1,current=creating?draftLinks:fromQ?qs[i].links:qs.flatMap((q,j)=>q.links.includes(i)?[j]:[])
 const source=creating?parse():fromQ?qs[i]:tasks[i]
 const heading=fromQ?'Which tasks could change the odds?':'Which predictions could this task affect?'
 const title=source.name||(fromQ?'Your new prediction':'Your new task')
 const note=fromQ?'These tasks will appear on the forecast timeline. Check one off to review your odds.':'This task will show each forecast’s odds. Check it off to review them together.'
 popup(heading,`<div class=offer><b>${esc(title)}</b>${source.p!=null?' · '+source.p+'%':''}<div style="margin-top:5px">${note} You decide when to change or resolve a forecast.</div></div>
 <input style="width:100%" type=search id=searchLinks placeholder="Search across projects" autofocus>
 <div class=linkpick id=choices style="max-height:40vh;overflow:auto;margin:8px 0">${items.map((x,j)=>`<label class=choice><input type=checkbox value=${j} ${current.includes(j)?'checked':''}><span class=grow>${fromQ?'':'<i class=dot style="--accent:'+color(j)+'"></i> '}${esc(x.name)}${meta(x)}<span class=taskhint>${fromQ?(x.done?'Already complete':x.d+x.t>source.d+source.t?'Due after this prediction closes':''):x.end<=Date.now()?'Forecast closed':''}</span></span>${x.p!=null?(fromQ?'<span class="chip odds">Task '+x.p+'%</span>':'<b>'+x.p+'%</b>'):''}</label>`).join('')}</div>
 <p class=muted id=noLinks hidden>No matches. Try a project or a shorter name.</p>
 <div class=row><small class=grow id=linkCount></small><button class=plain onclick="$('modal').close()">Cancel</button><button class=primary id=saveLinks>Save links</button></div>`)
 const ids=()=>[...$('choices').querySelectorAll(':checked')].map(c=>+c.value)
 function count(){
 const n=ids().length
 $('linkCount').textContent=n+' selected'+(creating?' · Saved with draft':'')
 $('saveLinks').textContent=!n&&current.length?'Remove all links':fromQ?'Link tasks':'Link predictions'
 }
 $('searchLinks').oninput=e=>{
 const labels=[...$('choices').children]
 for(const l of labels)l.hidden=!l.querySelector('.grow').textContent.toLowerCase().includes(e.target.value.toLowerCase())
 $('noLinks').hidden=labels.some(l=>!l.hidden)
 }
 $('choices').onchange=count;count()
 $('saveLinks').onclick=()=>{
 const selected=ids()
 if(creating)draftLinks=selected
 else if(fromQ)qs[i].links=selected
 else qs.forEach((q,j)=>{if(selected.includes(j)!==q.links.includes(i))q.links=selected.includes(j)?[...q.links,i]:q.links.filter(n=>n!==i)})
 $('modal').close();preview();render()
 }
}
function chooseTags(){
 const existing=parse().tags
 popup('Choose tags',`<p class=muted>Pick tags for this ${mode?'prediction':'task'} or type @ followed by a new tag in quick capture.</p><div class=row>${tags().map((t,i)=>`<button aria-pressed="${existing.includes(t)}" class="${existing.includes(t)?'on':''}" onclick="addTag(${i})">${icon('tag')} ${esc(t)}${existing.includes(t)?' ✓':''}</button>`).join('')}</div><hr><button class=primary onclick="$('modal').close();$('quick').focus()">Done</button>`)
}
function addTag(i){
 const t=tags()[i],active=parse().tags.includes(t)
 if(selectedTags.length===1&&selectedTags[0]===t)omitTag=active
 if(active)$('quick').value=$('quick').value.replace(new RegExp('(?<!\\S)[@%]'+t+'(?=$|[\\s?!,;.])','gu'),'').trim()
 else if(selectedTags.length!==1||selectedTags[0]!==t)$('quick').value=$('quick').value.trimEnd()+' @'+t+' '
 preview();chooseTags()
}
const options=(arr,v)=>arr.map(a=>'<option '+(a===v?'selected':'')+'>'+esc(a)+'</option>').join('')
const tags=()=>[...new Set([...qs,...tasks,...past].flatMap(x=>x.tags))]
const color=i=>colors[i%colors.length]
const deadline=x=>pretty(x.d)+' · '+time(x.t)
const meta=(x,taskId=null)=>`<div class="row meta">${taskId===null?'<span>':'<button class=timing title="Reschedule task" onclick="scheduleTask('+taskId+')">'}${icon('clock')} ${x.d===date(0)?'Today':x.d===date(1)?'Tomorrow · '+shortDate(x.d):pretty(x.d)} · ${time(x.t)}${taskId===null?'</span>':'</button>'}<span># ${esc(projects[x.k])}</span>${x.tags.map(t=>'<span>'+icon('tag')+' '+esc(t)+'</span>').join('')}</div>`
function render(){
 closeProjectMenu()
 refreshScores()
 const scroll=document.querySelector(".calendar")?.scrollLeft||0
 $('nav').innerHTML=['Today','Predictions','Accuracy'].map((n,i)=>`<button class="${page===i?'on':''}" onclick="navigate(${i})">${n}</button>`).join('')
 $('heading').innerHTML=`<div class=grow><h1>${['Today','Predictions','Accuracy'][page]}</h1><small>${pretty(date(0))} &nbsp; · &nbsp; Chicago time</small></div>${page===2?'':viewSwitch()}`
 $('rail').innerHTML=facets()
 $('capture').hidden=page===2
 $('body').innerHTML=page===2?accuracyPage():work()
 renderReview()
 saveWorkspace()
 if(scroll&&document.querySelector(".calendar"))document.querySelector(".calendar").scrollLeft=scroll
}
function navigate(i){page=i;if(i!==2&&!$('quick').value)setMode(i);render()}
function filterChange(){omitTag=false;if(!$('quick').value)$('dest').value=destination();preview();render()}
function badge(j){
 const q=qs[j]
 return `<button class="badge" style="--accent:${color(j)}" title="${esc(q.name)} · ${deadline(q)}" onclick="pick(${j})"><i class=dot></i><span class=trim>${esc(q.label)}</span><b>${q.p}%</b></button>`
}
function pick(j){
 sel=j
 if(!match(qs[j]))clearFilters()
 render()
 $('detail').scrollIntoView({block:'nearest'})
}
function task(t,i){
 const linked=qs.map((q,j)=>q.links.includes(i)?badge(j):'').join('')
 return `<div class="task item"><input type=checkbox data-task-check=${i} aria-label="Complete ${esc(t.name)}" ${t.done?'checked':''} onchange="complete(${i},this.checked,this)">
 <div style="min-width:0"><div class=row><span class="taskname grow ${t.done?'done':''}">${esc(t.name)}</span>
 <button class="mini ${t.p!=null?'odds':''}" onclick="editOdds(${i})">${t.p!=null?'Task · '+t.p+'%':'+ Task odds'}</button></div>${meta(t,i)}
 <div class="row links">${linked}<button class="plain link mini" onclick="openLinks(false,${i})">${icon('link')} Link prediction</button></div></div></div>`
}
function work(){
 const list=qs.filter(match).sort(order)
 if(!match(qs[sel])&&list.length)sel=qs.indexOf(list[0])
 const q=qs[sel],due=tasks.filter(x=>match(x)&&(x.d===date(0)||x.d<date(0)&&!x.done)).sort((a,b)=>(a.d+a.t).localeCompare(b.d+b.t)),future=tasks.filter(x=>match(x)&&x.d>date(0)).sort((a,b)=>(a.d+a.t).localeCompare(b.d+b.t))
 const group=(title,items)=>`<section><div class=row style="margin-bottom:9px"><h2 class=grow>${title}</h2><small data-task-count>${items.filter(t=>t.done).length} of ${items.length} done</small></div>${items.map(t=>task(t,tasks.indexOf(t))).join('')||'<small>No tasks here yet.</small>'}</section>`
 const forecastList=`<section class=forecasts><div class=row style="margin-bottom:12px"><h2 class=grow>Predictions · ${list.length}</h2>${showTimeline?'':sortMenu()}</div>${list.map(x=>{
 const j=qs.indexOf(x)
 return `<div class="row item" onclick="pick(${j})"><i class=dot style="--accent:${color(j)}"></i><button class="title grow">${esc(x.name)}${meta(x)}${x.result?'<small>Resolved · '+esc(x.result)+'</small>':x.end<=Date.now()?'<small>Ready to resolve</small>':''}</button><button class="${x===q?'on':''}">${x.p}%</button></div>`
 }).join('')||'<small>No matching predictions. Change your filters or add a prediction above.</small>'}</section>`
 if(!tasks.length&&!qs.length)return welcome()
 return `${showTimeline?drawTimeline(list):''}<div class="split ${list.length?'':'single'}"><div>${page?'':group(due.some(t=>t.d<date(0))?'Today & overdue':'Due today',due)+(future.length?group('Upcoming',future):'')}${forecastList}</div>${list.length?detail(q):''}</div>`
}
function detail(q){
 const closed=Date.now()>=q.end
 return `<aside id=detail style="--accent:${color(sel)}"><div class=row><div class="row grow kicker"><i class=dot></i>${esc(q.label)}</div><button class="mini plain" onclick="share()">Share preview</button></div>
 <h2 class=headline>${esc(q.name)}</h2>
 <p class=muted>${icon('lock')} ${deadline(q)} CT</p><div class="row meta"># ${esc(projects[q.k])} ${q.tags.map(t=>' · @'+esc(t)).join('')}</div>
 <hr><div class=kicker>Forecast</div>
 <form class=row style="margin:10px 0" onsubmit="event.preventDefault();updateP()">
 <input aria-label="Forecast percent" type=number min=0 max=100 required id=oddsInput value="${q.p}" oninput="if(this.validity.valid)$('slider').value=this.value" ${closed?'disabled':''}>%
 <input aria-label="Adjust forecast" class=grow type=range min=0 max=100 value=${q.p} id=slider oninput="$('oddsInput').value=this.value" ${closed?'disabled':''}>
 <button class=primary ${closed?'disabled':''}>Update</button></form>
 <small>${q.history.map(h=>h.p+'%').join(' → ')} · ${closed?'Forecast closed':'Weighted until '+time(q.t)+' CT'}</small>
 <hr><div class=row><h2 class=grow>Supporting tasks</h2><button class="link plain" onclick="openLinks(true,sel)">${icon('link')} Choose tasks</button></div>
 <div id=supportProgress>${progress(q)}</div>
 ${q.links.map(i=>`<label class=choice><input type=checkbox data-task-check=${i} ${tasks[i].done?'checked':''} onchange="complete(${i},this.checked,this)"><span class="taskname grow ${tasks[i].done?'done':''}">${esc(tasks[i].name)}</span>${tasks[i].p!=null?'<span class="chip odds">'+tasks[i].p+'%</span>':''}</label>`).join('')}
 <button class="link plain" style="margin:10px 0" onclick="startLinked()">＋ Create a supporting task</button>
 <p class=muted>Task progress and forecast odds are independent.</p><hr><button onclick="resolvePreview()">${q.result?'Result · '+q.result:'Resolve…'}</button></aside>`
}
function updateP(){
 const q=qs[sel],p=$('oddsInput').valueAsNumber,at=Date.now()
 record(q,p,at);edits.delete(q)
 render()
}
function popup(title,html){
 $('modal').innerHTML=`<div class=row><h2 class=grow>${title}</h2><button aria-label="Close" class=plain onclick="$('modal').close()">✕</button></div>`+html
 if(!$('modal').open)$('modal').showModal()
}
function editOdds(i){
 const t=tasks[i]
 popup('Task odds',`<form id=edit><p>${esc(t.name)}</p><label>Chance of finishing by ${deadline(t)} CT (%)<input type=number min=0 max=100 required value="${t.p??''}" id=taskP autofocus></label>
 <p class=muted>${t.estimate?'Follow-through will score your original '+t.estimate.p+'% for '+deadline(t.estimate)+' CT, even if you edit or remove these odds.':t.done||instant(t.d,t.t)<=Date.now()?'Only estimates made before completion and the deadline are scored.':'Your first estimate and this due time will count toward Accuracy → Follow-through. Your prediction score stays separate.'}</p>
 <div class=row><button class=primary>Save odds</button><button type=button class=plain onclick="tasks[${i}].p=null;$('modal').close();render()">Remove odds</button></div></form>`)
 $('edit').onsubmit=e=>{e.preventDefault();t.p=$('taskP').valueAsNumber;startEstimate(t);$('modal').close();render()}
}
let draftLinks=[],omitTag=false
function startLinked(){setMode(0);draftLinks=[...new Set([...draftLinks,sel])];if(!$('quick').value)$('dest').value=projects[qs[sel].k];preview();$('quick').focus();$('quick').scrollIntoView({block:'nearest'})}
// The filter button and its menu button are siblings so project actions never toggle a filter.
const projectMenu = $('projectMenu')
let projectTrigger = null

function closeProjectMenu(restoreFocus = false) {
  if (!projectTrigger) return
  projectMenu.hidden = true
  projectTrigger.setAttribute('aria-expanded','false')
  if (restoreFocus) projectTrigger.focus({preventScroll:true})
  projectTrigger = null
}

function showProjectMenu(event, index) {
  event.preventDefault()
  const trigger = $('projectActions'+index)
  const toggle = event.type === 'click' && trigger === projectTrigger
  closeProjectMenu()
  if (toggle || !trigger) return
  projectTrigger = trigger
  trigger.setAttribute('aria-expanded','true')
  projectMenu.setAttribute('aria-label',projects[index]+' actions')
  $('menuProjectName').textContent = projects[index]
  $('renameAction').onclick = () => { closeProjectMenu(true); renameProject(index) }
  $('deleteAction').onclick = () => { closeProjectMenu(true); deleteProject(index) }
  projectMenu.hidden = false
  const rect = trigger.getBoundingClientRect()
  const pointer = event.type === 'contextmenu' && (event.clientX || event.clientY)
  const x = pointer ? event.clientX : rect.left
  const y = pointer ? event.clientY : rect.bottom + 4
  const above = (pointer ? y : rect.top) - projectMenu.offsetHeight - 4
  projectMenu.style.left = Math.max(8, Math.min(x, innerWidth - projectMenu.offsetWidth - 8))+'px'
  projectMenu.style.top = Math.max(8, y + projectMenu.offsetHeight + 8 > innerHeight ? above : y)+'px'
  $('renameAction').focus({preventScroll:true})
}

projectMenu.onkeydown = event => {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    closeProjectMenu(true)
  } else if (['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
    event.preventDefault()
    const first = event.key === 'Home' || (event.key !== 'End' && document.activeElement === $('deleteAction'))
    $(first ? 'renameAction' : 'deleteAction').focus()
  }
}
document.addEventListener('pointerdown', e => {
  if (!projectMenu.contains(e.target) && !projectTrigger?.contains(e.target)) closeProjectMenu()
})
document.addEventListener('focusin', e => {
  if (!projectMenu.contains(e.target) && e.target !== projectTrigger) closeProjectMenu()
})
window.addEventListener('resize', () => closeProjectMenu())
window.addEventListener('scroll', () => closeProjectMenu())
window.addEventListener('blur', () => closeProjectMenu())

function projectNameFromForm(index = -1) {
  const name = $('projectName').value.trim().replace(/\s+/g,' ')
  const key = value => value.toLowerCase().replaceAll(' ','_')
  const taken = projects.some((p,i) => i !== index && key(p) === key(name))
  if (!/^[\p{L}\d][\p{L}\d _-]*$/u.test(name) || key(name) === 'all_projects' || taken) {
    $('projectError').textContent = 'Choose a unique name using letters, numbers, spaces, dashes or underscores.'
    $('projectName').focus()
    return null
  }
  return name
}

function renameProject(index) {
  const old = projects[index]
  if (!old || old === 'Inbox') return
  popup('Rename project',`<form id=renameForm>
    <label>Project name<input id=projectName autofocus required maxlength=36 value="${esc(old)}"></label>
    <p id=projectError role=alert class=error></p>
    <div class="row projectButtons"><button type=button class=plain onclick="$('modal').close()">Cancel</button><button class=primary>Save</button></div>
    </form>`)
  $('projectName').select()
  $('renameForm').onsubmit = event => {
    event.preventDefault()
    const name = projectNameFromForm(index)
    if (name) changeProject(index,name,false)
  }
}

function deleteProject(index) {
  const old = projects[index]
  if (!old || old === 'Inbox') return
  // Count all records, even completed or filtered-out work.
  const n = tasks.filter(t=>t.k===index).length
  const m = qs.filter(q=>q.k===index).length + past.filter(p=>!p.events && p.k===index).length
  const counts = [n && n+' task'+(n===1?'':'s'),m && m+' prediction'+(m===1?'':'s')].filter(Boolean).join(' and ')
  popup('Delete “'+esc(old)+'”?',`<form id=deleteForm>
    ${counts ? `<label>Move ${counts} to<select id=moveProject>${options(projects.filter(p=>p!==old),'Inbox')}</select></label>
      <p class=muted>Links, tags, deadlines and history stay intact. Scores will count toward the destination project.</p>`
      : '<p>This project is empty.</p>'}
    <div class="row projectButtons"><button type=button autofocus class=plain onclick="$('modal').close()">Cancel</button>
    <button class=danger>Delete project</button></div>
    </form>`)
  $('deleteForm').onsubmit = event => {
    event.preventDefault()
    changeProject(index,$('moveProject')?.value ?? 'Inbox',true)
  }
}

function changeProject(index, replacement, remove) {
  const old = projects[index]
  if (!old || old === 'Inbox') return
  const dest = $('dest').value
  const draft = parse()
  if (draft.project && draft.k === index) {
    const {at,length} = draft.project
    $('quick').setRangeText('#'+replacement.replaceAll(' ','_'),at,at+length,'preserve')
  }
  if (remove) {
    const target = projects.indexOf(replacement)
    if (target < 0 || target === index) return
    // Only project indices move. Task and prediction order also identifies links and Mac reminders.
    for (const item of [...tasks,...qs,...past]) {
      if (item.k === index) item.k = target
      if (item.k > index) item.k--
    }
    projects.splice(index,1)
    selectedProjects = selectedProjects.filter(p=>p!==old)
  } else {
    projects[index] = replacement
    selectedProjects = selectedProjects.map(p=>p===old?replacement:p)
  }
  $('dest').innerHTML = options(projects, dest===old ? replacement : dest)
  $('modal').close()
  preview()
  render()
}

function newProject(inDraft){
 popup('New project',`<form id=newProject><p class=muted>Use a project for work with a shared goal, like publishing an evaluation report. Use tags for patterns across projects, like @writing or @waiting. A tag can last longer than any one project.</p>
 <label>Project name<input id=projectName autofocus required maxlength=36 placeholder="e.g. Research"></label>
 <p class=sub>Current projects · ${projects.filter(p=>p!=='Inbox').map(esc).join(' · ')}</p><p id=projectError class=error></p>
 <div class=row><button class=primary>Create project</button><button type=button class=plain id=asTag>Use as tag instead</button></div></form>`)
 $('newProject').onsubmit=e=>{
 e.preventDefault()
 const name=projectNameFromForm()
 if(!name)return
 projects.push(name);$('modal').close()
 if(!inDraft){selectedProjects=[name];selectedTags=[]}
 $('dest').innerHTML=options(projects,name)
 if(inDraft)replaceLast('#'+name.replaceAll(' ','_'))
 render();preview()
 }
 $('asTag').onclick=()=>{const name=$('projectName').value.trim().replace(/\s+/g,'_');$('modal').close();if(page===2)navigate(0);if(inDraft)replaceLast('@'+name);else{$('quick').value+=' @'+name;preview();$('quick').focus()}}
}
const weekdays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday']
const token=/(?<!\S)(?:([#@%][\p{L}\d_-]+)|([+-]?\d+(?:\.\d+)?%)|((?:(?:by|on)\s+)?(?:today|tonight|tomorrow|tom|tod|(?:next\s+)?(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)|\d{4}-\d\d-\d\d|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,?\s+\d{4})?))|((?:(?:by|at)\s+)?(?:\d{1,2}(?::\d{2})?\s*[ap]m|\d{1,2}:\d{2}|noon|midnight)))(?=$|[\s?!,;.])/giu
function parseDay(s){
 s=s.toLowerCase().replace(/^(by|on)\s+/,'')
 if(/^tom/.test(s))return date(1)
 if(/^to/.test(s))return date(0)
 if(/^\d/.test(s))return s
 const w=weekdays.findIndex(x=>x.startsWith(s.replace('next ','').slice(0,3)))
 if(w>=0)return date((w-new Date(date(0)).getUTCDay()+7)%7||(s.startsWith('next ')?7:0))
 const [n,yr]=s.match(/\d+/g),m='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(s.slice(0,3))+1
 let suffix='-'+String(m).padStart(2,'0')+'-'+n.padStart(2,'0'),y=+date(0).slice(0,4)
 return (yr||y+Number(y+suffix<date(0)))+suffix
}
function parseClock(s){
 s=s.toLowerCase().replace(/^(by|at)\s+/,'')
 if(s==='noon')return '12:00'
 if(s==='midnight')return '00:00'
 let [h,m='00']=s.match(/\d+/g)
 h=Number(h)
 if(s.endsWith('m')){if(h<1||h>12)return '';h=h%12+(s.endsWith('pm')?12:0)}
 return h>23||+m>59?'':String(h).padStart(2,'0')+':'+m
}
function parse(){
 let raw=$('quick').value,markup='',end=0,p=null,d=null,t=null,k=projects.indexOf($('dest').value),labels=[],project=false,error=''
 // Keep a multiword project together without changing the highlight offsets.
 const input=projects.filter(a=>a.includes(' ')).sort((a,b)=>b.length-a.length).reduce((text,a)=>text.replace(new RegExp('#'+a+'(?=$|[\\s?!,;.])','gi'),m=>m.replaceAll(' ','_')),raw)
 const name=input.replace(token,(full,tagToken,prob,dateToken,timeToken,at)=>{
 let kind='label'
 if(prob){kind='odds';if(p!==null)error='Use one probability.';p=Number(prob.slice(0,-1))}
 if(dateToken){kind='when';if(d!==null)error='Use one date.';d=parseDay(dateToken)}
 if(timeToken){
   if(t!==null)return full // Later times are ordinary title text.
   kind='when'
   t=parseClock(timeToken)
 }
 if(tagToken){
 const v=tagToken.slice(1)
 if(tagToken[0]==='#'){
 kind='proj';if(project)error='Choose a single project.';project={at,length:full.length}
 k=projects.findIndex(a=>a.replaceAll(' ','_').toLowerCase()===v.toLowerCase())
 if(k<0)error='Select an existing project or create it first.'
 }else labels.push(v)
 }
 markup+=esc(raw.slice(end,at))+'<mark class="'+kind+'">'+esc(raw.slice(at,at+full.length))+'</mark>';end=at+full.length
 return ''
 }).replace(/\s+([?,.!])/g,'$1').replace(/\s+/g,' ').trim()
 if(selectedTags.length===1&&!omitTag)labels.push(...selectedTags)
 if(p!==null&&(!Number.isInteger(p)||p<0||p>100))error='Use a whole percentage between 0 and 100.'
 if(t===''||d&&(!isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d))error='Check the date and time.'
 return {name,k,d:d||date(0),t:t??'23:59',p,tags:[...new Set(labels)],markup:markup+esc(raw.slice(end)),error,project}
}
function composer(){
 omitTag=false
 draftLinks=[]
 $('capture').innerHTML=`<form class=compose onsubmit="event.preventDefault();add()">
 <div class=row><div class=segment><button type=button id=taskMode onclick="setMode(0)">Task</button><button type=button id=qMode onclick="setMode(1)">Prediction</button></div>
 <div class=editor><div class=mirror aria-hidden=true id=mirror></div><input id=quick aria-label="Quick add" autocomplete=off spellcheck=false oninput="preview()" onscroll="syncScroll()"></div></div>
 <div id=suggest class=row></div>
 <div class="row toolbar"><select id=dest aria-label="Destination project" onchange="preview()">${options(projects,destination())}</select><button class="mini plain" type=button onclick="chooseTags()">${icon('tag')} Tags</button><div id=tokens class="row grow"></div>
 <button type=button class="link plain" id=draftButton onclick="openLinks(!!mode,-1)"></button><button class=primary id=submit></button></div>
 <div role=alert id=err class=error></div></form>`
 setMode(mode)
}
function setMode(val){
 if(val!==mode)draftLinks=[]
 mode=val
 $('taskMode').className=mode?'':'on';$('qMode').className=mode?'on':''
 $('quick').placeholder=window.innerWidth<510?(mode?'Draft ready Friday 8pm? 70%':'Send draft 8pm @review 90%'):mode?'Will the draft be public by Friday 8pm? 70% @research':'Send draft tomorrow 8pm #Writing @review 90%'
 $('submit').textContent=mode?'Review deadline →':'Add task'
 preview()
}
function syncScroll(){$('mirror').style.transform='translateX(-'+$('quick').scrollLeft+'px)'}
function replaceLast(v){$('quick').value=$('quick').value.replace(/[#@%][\p{L}\d_-]*$/u,'')+v+' ';preview();$('quick').focus()}
function preview(){
 const x=parse()
 $('err').textContent=''
 $('mirror').innerHTML=x.markup;syncScroll()
 $('dest').hidden=x.project
 $('tokens').innerHTML=(x.project&&x.k>=0?'<span class="chip proj"># '+esc(projects[x.k])+'</span>':'')+
 (!x.error?`<span class="chip when">${icon('date')} ${x.d===date(0)?'Today':x.d===date(1)?'Tomorrow · '+shortDate(x.d):pretty(x.d)} · ${time(x.t)}</span>`:'')+
 x.tags.map(t=>'<span class="chip label">'+icon('tag')+esc(t)+'</span>').join('')+
 (x.p!==null?'<span class="chip odds">'+(mode?'Forecast ':'Task ')+x.p+'%</span>':'')+
 draftLinks.map(i=>'<span class="chip proj">'+esc(mode?tasks[i].name:qs[i].label)+'</span>').join('')
 $('draftButton').innerHTML=icon('link')+(mode?'Choose tasks':'Link predictions')
 const m=$('quick').value.match(/(?:^|\s)([#@%])([\p{L}\d_-]*)$/u)
 $('suggest').replaceChildren()
 if(!m)return
 const proj=m[1]==='#'
 for(const name of (proj?projects:tags()).filter(n=>n.replaceAll(' ','_').toLowerCase().startsWith(m[2].toLowerCase())).slice(0,6)){
 const b=document.createElement('button');b.type='button';b.className='chip '+(proj?'proj':'label');b.textContent=m[1]+name;b.onclick=()=>replaceLast(m[1]+name.replaceAll(' ','_'));$('suggest').append(b)
 }
 if(proj){const b=document.createElement('button');b.type='button';b.className='plain link';b.textContent='+ New project';b.onclick=()=>{newProject(true);$('projectName').value=m[2].replaceAll('_',' ')};$('suggest').append(b)}
}
function finish(x){
 if(!matchesProject(x))selectedProjects=[projects[x.k]];if(!matchesTag(x))selectedTags=[]
 if(showTimeline&&(x.d<date(offset)||x.d>date(offset+20)))offset=(Date.parse(x.d)-Date.parse(date(0)))/day-7
 page=mode;composer();render();$('quick').focus()
}
function add(){
 let {markup,error,project,...x}=parse()
 if(error||!x.name){$('err').textContent=error||'Add a title.';return}
 if(!mode){
 if(!isFinite(instant(x.d,x.t))){$('err').textContent='Choose an unambiguous Chicago time.';return}
 startEstimate(x)
 const i=tasks.push(x)-1
 draftLinks.forEach(j=>qs[j].links.push(i))
 finish(x);return
 }
 popup('Confirm prediction',`<form id=review onkeydown="if(event.key==='Enter'&&event.target.id!=='commit')event.preventDefault()"><p class=headline>${esc(x.name)}</p>
 <div class=row><label class=grow>Deadline<input id=due type=date required min="${date(0)}" value="${x.d}"></label><label class=grow>Chicago time<input id=clock type=time required value="${x.t}"></label></div>
 <div class=row><label class=grow>Short link name<input id=short required maxlength=32 value="${esc(x.name.replace(/^will (i |the )?/i,'').replace(/\?$/,'').slice(0,32))}"></label>
 <label style="width:110px">Forecast (%)<input id=initial type=number min=0 max=100 required value="${x.p??''}"></label></div>
 <p class=muted>${icon('lock')} Once confirmed, the deadline is permanent. You can update your odds until then.</p>
 <p id=summary></p><div class=row><button type=button class=plain onclick="$('modal').close()">Back</button><button type=submit id=commit class="primary grow">Confirm & lock</button></div></form>`)
 function check(){
 const d=$('due').value,t=$('clock').value,end=instant(d,t),valid=end>Date.now()
 $('summary').className=valid?'':'error'
 $('summary').textContent=valid?deadline({d,t})+' · America/Chicago':isFinite(end)?'Choose a future deadline.':'Choose a valid, unambiguous Chicago time.'
 $('commit').disabled=!valid
 return {d,t,end}
 }
 check();$('review').oninput=check
 $('review').onsubmit=e=>{
 e.preventDefault()
 const confirmed=check(),at=Date.now(),p=$('initial').valueAsNumber,label=$('short').value.trim()
 if(!(confirmed.end>at)||!label)return
 sel=qs.push({...x,...confirmed,p,label,history:[{p,at}],links:[...draftLinks]})-1
 $('modal').close();finish(x)
 }
}
function share(){
 const q=qs[sel]
 popup('Shared page preview',`<p class=headline>${esc(q.name)}</p><p>${deadline(q)} · Chicago time</p><details><summary>Show forecast history</summary>${q.history.map(h=>h.p+'%').join(' → ')}</details><hr><small>View only. Tasks, project and tags stay private. Preview only. No link has been published.</small>`)
}
function weightedParts(q){
 const start=q.history[0].at
 return q.history.filter(h=>h.at<q.end).map(({at,p},i)=>[p/100,(Math.min(q.history[i+1]?.at??q.end,q.end)-at)/(q.end-start)])
}
function resolvePreview(){
 const q=qs[sel]
 if(q.result)return popup('Resolved',`<p>${esc(q.name)} · ${q.result}</p>`)
 if(Date.now()<q.end)return popup('Resolution',`<p>${esc(q.name)}</p><p>Record the outcome after ${deadline(q)} CT.</p><small>The last forecast runs until the confirmed deadline.</small>`)
 popup('What happened?',`<p>${esc(q.name)}</p><p>By ${deadline(q)} CT</p><div class=row>${['Yes','No','Ambiguous'].map(r=>`<button onclick="resolveQ('${r}')">${r}</button>`).join('')}</div>`)
}
function resolveQ(result){
 const q=qs[sel]
 if(q.result||Date.now()<q.end)return
 q.result=result;q.resolvedAt=Date.now()

 $('modal').close();render()
}
function stats(){
const today=new Date(date(0)),month=today.getUTCMonth()-3,year=today.getUTCFullYear()
const cutoff=Date.UTC(year,month,Math.min(today.getUTCDate(),new Date(Date.UTC(year,month+1,0)).getUTCDate()))
const days=(today-cutoff)/day
let all=past.filter(match),last=all.filter(x=>x.end>=-days),rows=recent?last:all
let score=a=>a.length?(a.reduce((s,x)=>s+x.parts.reduce((t,[p,w])=>t+w*(p-x.y)**2,0),0)/a.length).toFixed(3):'—'
let bins=Array.from({length:10},()=>[0,0,0,new Set()]),counts={}
for(let x of rows){for(let [p,w] of x.parts){let b=bins[Math.min(9,Math.floor(p*10))];b[0]+=w*p;b[1]+=w*x.y;b[2]+=w;b[3].add(x)}
}
for(let x of all)if(!x.events)for(let d of [x.end-10,x.end-3,x.end])counts[d]=(counts[d]||0)+1
for(let q of qs.filter(match))for(const ms of [...q.history.map(h=>h.at),...(q.resolvedAt?[q.resolvedAt]:[])]){
 const offset=(Date.parse(local(ms).slice(0,10))-today)/day
 counts[offset]=(counts[offset]||0)+1
}
return `<small>${demo?'Example histories · ':''}Resolved predictions · Task odds excluded · Lower Brier scores are better · Grouped by deadline</small>
<section class=row>${[all,last].map((a,i)=>`<button style="flex-direction:column" class="grow ${recent===!!i?'on':''}" onclick="recent=${!!i};render()">${i?'Last 3 months':'All time'}<div class=num>${score(a)}</div><small>${a.length} outcomes</small></button>`).join('')}</section>
<div class=split><section><h2>Calibration</h2><small>Observed yes rate ↑ &nbsp; · &nbsp; Above the line means you underestimated</small>
<svg viewBox="0 0 330 240" role=img aria-label="Calibration scatterplot">
${[0,.25,.5,.75,1].map(f=>`<path d="M45 ${208-f*190}h255" stroke="#e5ebe4"/><g fill="#63776d" font-size="11"><text x="8" y="${212-f*190}">${f*100}%</text><text text-anchor="middle" x="${45+255*f}" y="228">${f*100}%</text></g>`).join('')}
<path d="M45 208L300 18" stroke="#758e80" stroke-dasharray="4 4"/>
${bins.map(([p,y,w,set])=>w?`<circle cx="${45+255*p/w}" cy="${208-190*y/w}" r="${4+Math.sqrt(w)}" fill="#197451" opacity="${set.size<5?.36:.9}"><title>${Math.round(100*p/w)}% predicted · ${Math.round(100*y/w)}% yes · ${set.size} questions</title></circle>`:'').join('')}</svg><center><small>Forecast probability →</small></center><small>Dot size reflects time weight. Faded dots have fewer than five questions. Hover for counts.</small></section>
<section><h2>Compare projects</h2><p class=muted>Same period and tag across projects</p>${projects.map((k,i)=>{let a=past.filter(x=>x.k===i&&(!recent||x.end>=-days)&&matchesTag(x));return `<button style="width:100%;margin:5px 0" class="row ${selectedProjects.includes(k)?'on':''}" onclick="selectedProjects=[projects[${i}]];filterChange()"><span class=grow style="text-align:left">${esc(k)}</span><small>n = ${a.length}</small><b>${score(a)}</b></button>`}).join('')}<p></p><small>Different projects can have different base rates and difficulty. Use these scores to track changes within each project.</small></section></div>
<section><h2>Activity · ${recent?'Last 3 months':'Past 52 weeks'}</h2><div class=heat>${Array.from({length:recent?days+1:364},(_,i)=>{let d=i-(recent?days:363),n=counts[d]||0;return `<i title="${date(d)} · ${n} events" style="background:${['#ecf0ea','#bce3bd','#79c793','#349966','#146343'][Math.min(n,4)]}"></i>`}).join('')}</div><small>Forecasts, updates and resolutions by event date · Darker green means more activity.</small></section>`
}
function welcome(){
 return `<section class="welcome">
   <span class=kicker>Getting started</span>
   <h2 class=headline>What are you working toward?</h2>
   <p class=muted>Start with an action or an outcome. You can link them as you go.</p>
   <div class=row>
     <button class=primary onclick="setMode(0);$('quick').focus()">＋ Add a task</button>
     <button onclick="setMode(1);$('quick').focus()">Make a prediction</button>
     <a class=workspaceLink href="?demo">Explore the demo →</a>
   </div>
 </section>`
}

loadWorkspace()
for(const t of tasks)startEstimate(t)
composer()
render()
let currentDate = date(0), lastReportTime = Date.now()
setInterval(() => {
 const today = date(0)
 const now = Date.now()
 const scoreChanged = page===2 && taskReport && tasks.some(t=>t.estimate && t.estimate.end>lastReportTime && t.estimate.end<=now)
 lastReportTime = now
 if (scoreChanged || currentDate !== today || ($('slider') && !$('slider').disabled && Date.now() >= qs[sel].end)) {
   currentDate = today
   preview()
   render()
 } else if ([...document.querySelectorAll('#reviewOdds input')].some(el => qs[el.dataset.q].end <= Date.now())) {
   renderReview()
 }
}, 1000)

// Only the installed Mac app calls this after a native notification click.
function openReminder(kind, index, due) {
  if (demo || !desktop) return
  const prediction = kind === 'prediction'
  const item = prediction ? qs[index] : tasks[index]
  if (!item || item.done || item.result) return
  const end = prediction ? item.end : instant(item.d, item.t)
  if (Math.floor(end / 1000) !== due) return
  if ($('modal').open) {
    $('modal').addEventListener('close', () => openReminder(kind,index,due), {once:true})
    return
  }
  if (!match(item)) {
    selectedTags = []
    selectedProjects = []
    filterChange()
  }
  if (prediction) sel = index
  navigate(prediction ? 1 : 0)
  if (prediction) {
    $('detail').scrollIntoView({block:'nearest'})
    if (Date.now() >= end) resolvePreview()
  } else {
    const checkbox = document.querySelector('.task [data-task-check="' + index + '"]')
    checkbox?.scrollIntoView({block:'center'})
    checkbox?.focus({preventScroll:true})
    checkbox?.closest('.task').animate([{background:'#d9f1db'}, {background:'transparent'}],2000)
  }
}
